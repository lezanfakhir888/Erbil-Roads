import { GROUPS, GROUP_COLORS, pointInGeometry } from './engine.js';
import { latticePath, mapTransform, polygonPath, linePath, strokeModeledBoundary, resizeCanvas, RoadLayer, scaleDistance, zoomAround } from './map_layers.js';
import { mapPointers } from './map_input.js';

export const HEAT_STOPS = ['#172e55', '#206e91', '#299c92', '#9bc978', '#f1df75'];
const HEAT_RGB = HEAT_STOPS.map(color => color.slice(1).match(/../g).map(value => parseInt(value, 16)));

export function heatColor(value, max) {
  const z = Math.min(1, Math.max(0, max ? value / max : 0)) * (HEAT_RGB.length - 1);
  const i = Math.min(HEAT_RGB.length - 2, Math.floor(z));
  const f = z - i;
  return '#' + HEAT_RGB[i].map((v, j) =>
    Math.round(v + (HEAT_RGB[i + 1][j] - v) * f).toString(16).padStart(2, '0')).join('');
}

export function geometryBounds(geometry) {
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  for (const poly of polys) for (const ring of poly) for (const [x, y] of ring) {
    bounds[0] = Math.min(x, bounds[0]);
    bounds[1] = Math.min(y, bounds[1]);
    bounds[2] = Math.max(x, bounds[2]);
    bounds[3] = Math.max(y, bounds[3]);
  }
  return bounds;
}

export function areaOf(g) {
  let sum = 0;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  for (const poly of polys) poly.forEach((ring, j) => {
    let a = 0;
    const [ox, oy] = ring[0];
    for (let i = 0; i < ring.length; i++) {
      const b = ring[(i + 1) % ring.length];
      a += (ring[i][0] - ox) * (b[1] - oy) - (b[0] - ox) * (ring[i][1] - oy);
    }
    sum += (j ? -1 : 1) * Math.abs(a / 2);
  });
  return sum;
}

export function shapeGeometry(s, atlas) {
  if (!s) return null;
  if (s.kind === 'polygon') return s.geometry;
  if (s.kind === 'cell') return atlas?.areas[s.area]?.grids[String(s.grid)]?.find(c => c.id === s.id)?.geometry || null;
  if (s.kind === 'study') return atlas?.areas[s.area]?.geometry || null;
  if (s.kind === 'circle') {
    const points = [];
    for (let i = 0; i <= 512; i++) {
      const a = i / 512 * Math.PI * 2;
      points.push([s.center[0] + Math.cos(a) * s.radius_m, s.center[1] + Math.sin(a) * s.radius_m]);
    }
    return { type: 'Polygon', coordinates: [points] };
  }
  if (['rectangle', 'square'].includes(s.kind)) {
    let [[x1, y1], [x2, y2]] = s.corners;
    if (s.kind === 'square') {
      const side = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
      x2 = x1 + Math.sign(x2 - x1 || 1) * side;
      y2 = y1 + Math.sign(y2 - y1 || 1) * side;
    }
    return { type: 'Polygon', coordinates: [[[x1, y1], [x2, y1], [x2, y2], [x1, y2], [x1, y1]]] };
  }
  return null;
}

export function roadDisplayName(r, lang, unnamed = '') {
  return lang === 'ckb' ? (r.names?.ckb || r.names?.ku || r.names?.native || r.name || unnamed)
    : (r.names?.en || r.name || r.names?.native || unnamed);
}

const REPORT_LAYERS = new WeakMap();
function reportLayers(report) {
  if (REPORT_LAYERS.has(report)) return REPORT_LAYERS.get(report);
  const ways = Object.fromEntries(GROUPS.map(g => [g, new Path2D()]));
  for (const r of report.ways) for (const line of r.parts) {
    if (!line.length || !ways[r.group]) continue;
    ways[r.group].moveTo(...line[0]);
    for (let i = 1; i < line.length; i++) ways[r.group].lineTo(...line[i]);
  }
  const layers = {
    ways,
    cells: report.cells.map(cell => ({ cell, path: polygonPath(cell.geometry), bounds: geometryBounds(cell.geometry) })),
    shape: polygonPath(report.geometry),
    modeledBoundary: linePath(report.boundary_provenance?.modeled_boundary_geometry),
    labels: report.ways.filter(r => r.name || r.names?.native)
      .sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || b.length_km - a.length_km)
  };
  REPORT_LAYERS.set(report, layers);
  return layers;
}

export class DetailMap {
  constructor(canvas, { atlas = null, interactive = false, lang = 'en',
    onShape = () => {}, onDraft = () => {}, onCell = () => {}, getText = k => k } = {}) {
    Object.assign(this, { canvas, atlas, interactive, lang, onShape, onDraft, onCell, t: getText });
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.groups = [...GROUPS];
    this.labels = false;
    this.showRoads = true;
    this.tool = 'pan';
    this.draft = [];
    this.mode = 'network';
    this.maxDensity = 40;
    this.view = { cx: 410000, cy: 4000000, scale: .04 };
    if (atlas) {
      this.roads = new RoadLayer(atlas, () => this.invalidate());
      const coverage = atlas.areas[atlas.meta.coverage_area_id ?? 'erbil'];
      this.coverageAreas = [coverage, atlas.areas.erbil].filter((zone, i, all) => all.indexOf(zone) === i);
      this.coveragePaths = this.coverageAreas.map(zone => polygonPath(zone.geometry));
      this.coverageOutlines = this.coverageAreas.map((zone, index) =>
        linePath(zone.boundary_info?.observed_geometry) ?? this.coveragePaths[index]);
      this.modeledCoverage = linePath(coverage.boundary_info?.modeled_geometry);
    }
    this.tip = document.createElement('div');
    this.tip.className = 'map-tooltip-detail hidden';
    document.body.append(this.tip);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.listen();
    this.resize();
  }

  destroy() {
    this.resizeObserver.disconnect();
    this.tip.remove();
    if (this.animation) cancelAnimationFrame(this.animation);
  }

  invalidate() {
    if (this.animation) return;
    this.animation = requestAnimationFrame(() => { this.animation = null; this.draw(); });
  }

  resize() {
    const { width: w, height: h } = this.canvas.getBoundingClientRect();
    if (!w || !h || (this.size?.w === w && this.size?.h === h)) return;
    const old = this.size;
    this.size = { w, h };
    this.ratio = resizeCanvas(this.canvas, w, h);
    if (this.report) this.fitBounds(this.report.bounds);
    else if (this.fittedBounds && (!old || Math.abs(old.w - w) > 30)) this.fitBounds(this.fittedBounds);
    this.invalidate();
  }

  setData(report, mode = 'network', maxDensity = 40) {
    const fresh = report !== this.report;
    const recolor = fresh || this.maxDensity !== maxDensity || this.mode !== mode;
    this.report = report;
    this.mode = mode;
    this.maxDensity = maxDensity;
    if (fresh) {
      this.layers = reportLayers(report);
      this.shape = report.geometry;
      this.shapePath = this.layers.shape;
      this.fitBounds(report.bounds);
    }
    if (recolor && mode !== 'network') {
      this.cellColors = this.layers.cells.map(({ cell }) => mode === 'dominant'
        ? (cell.dominant ? GROUP_COLORS[cell.dominant] : '#17313e')
        : heatColor(mode === 'window' ? cell.neighborhood_density : cell.density, maxDensity));
    }
    this.invalidate();
  }

  setShape(geometry) {
    this.shape = geometry;
    this.shapePath = geometry ? polygonPath(geometry) : null;
    this.draft = [];
    this.anchor = this.preview = this.cursor = null;
    this.invalidate();
  }

  setTool(tool) {
    this.tool = tool;
    this.draft = [];
    this.anchor = this.preview = this.cursor = null;
    this.canvas.classList.toggle('drawing', tool !== 'pan');
    this.invalidate();
  }

  setTouchActive(active) {
    this.touchActive = active;
    this.canvas.classList.toggle('touch-active', active);
  }

  setCellGrid(cells, area, grid) {
    this.reference = {
      lookup: new Map(cells.map(cell => [cell.col + ',' + cell.row, cell])),
      origin: area.bounds.slice(0, 2).map(n => Math.floor(n / grid) * grid), grid,
      lattice: latticePath(area.bounds, grid), boundary: polygonPath(area.geometry)
    };
    this.invalidate();
  }

  findCell(point) {
    if (!this.reference) return null;
    const { lookup, origin, grid } = this.reference;
    const key = Math.floor((point[0] - origin[0]) / grid) + ',' + Math.floor((point[1] - origin[1]) / grid);
    const cell = lookup.get(key);
    return cell && pointInGeometry(point, cell.geometry) ? cell : null;
  }

  fitBounds(bounds) {
    this.fittedBounds = bounds;
    if (!this.size || !bounds) return;
    const [x1, y1, x2, y2] = bounds;
    const padding = this.interactive ? 46 : 40;
    this.view.cx = (x1 + x2) / 2;
    this.view.cy = (y1 + y2) / 2;
    this.view.scale = Math.max(.003, Math.min(
      (this.size.w - padding) / Math.max(x2 - x1, 5), (this.size.h - padding) / Math.max(y2 - y1, 5), 8));
    this.invalidate();
  }

  fitShape() { if (this.shape) this.fitBounds(geometryBounds(this.shape)); }

  zoom(factor, anchor, target) {
    const p = anchor ?? [this.size.w / 2, this.size.h / 2];
    zoomAround(this.view, this.size, p, factor, target ?? p, [.003, 8]);
    this.invalidate();
  }

  pan(dx, dy) {
    this.view.cx -= dx / this.view.scale;
    this.view.cy += dy / this.view.scale;
    this.invalidate();
  }

  world(x, y) {
    return [(x - this.size.w / 2) / this.view.scale + this.view.cx,
      this.view.cy - (y - this.size.h / 2) / this.view.scale];
  }

  screen(x, y) {
    return [(x - this.view.cx) * this.view.scale + this.size.w / 2,
      (this.view.cy - y) * this.view.scale + this.size.h / 2];
  }

  emit(s) {
    const g = shapeGeometry(s, this.atlas);
    if (g) this.onShape(s, g);
  }

  finish() {
    if (this.tool !== 'polygon' || this.draft.length < 3) return false;
    const pts = [...this.draft];
    this.emit({ kind: 'polygon', geometry: { type: 'Polygon', coordinates: [[...pts, pts[0]]] } });
    return true;
  }

  undo() {
    if (!this.draft.length && this.tool === 'polygon' && this.selectionKind === 'polygon' && this.shape?.type === 'Polygon') {
      this.draft = this.shape.coordinates[0].slice(0, -1);
      this.shape = this.shapePath = null;
    }
    if (this.draft.length) this.draft.pop();
    else this.anchor = this.preview = null;
    this.cursor = null;
    this.onDraft();
    this.invalidate();
  }

  clear() { this.onShape(null, null); }
  hasDraft() { return this.draft.length > 0 || Boolean(this.anchor || this.preview); }
  isDrawingPair() { return ['rectangle', 'square', 'circle'].includes(this.tool); }

  listen() {
    const c = this.canvas;
    if (!this.interactive) {
      c.addEventListener('pointermove', event => {
        if (!this.report || !this.size || event.pointerType === 'touch') return;
        const rect = c.getBoundingClientRect();
        this.hover(event, this.world(event.clientX - rect.left, event.clientY - rect.top));
      });
      c.addEventListener('pointerleave', () => this.tip.classList.add('hidden'));
      return;
    }

    mapPointers(c, {
      enabled: () => Boolean(this.size),
      start: p => { this.dragOrigin = this.world(...p); },
      moveStart: () => { this.moving = true; },
      moveEnd: () => { this.moving = false; this.invalidate(); },
      cancel: () => { this.preview = this.cursor = null; this.invalidate(); },
      pinch: (factor, p, q) => { if (this.touchActive || this.tool !== 'pan') this.zoom(factor, p, q); },
      drag: (p, delta, event) => {
        if (this.tool === 'pan' && (event.pointerType !== 'touch' || this.touchActive)) {
          this.pan(...delta);
        } else if (this.isDrawingPair()) {
          this.preview = this.fromPair(this.anchor ?? this.dragOrigin, this.world(...p));
          this.onDraft();
          this.invalidate();
        }
      },
      hover: p => {
        if (this.anchor && this.isDrawingPair()) this.preview = this.fromPair(this.anchor, this.world(...p));
        else if (this.tool === 'polygon' && this.draft.length) this.cursor = this.world(...p);
        else return;
        this.invalidate();
      },
      end: (p, moved) => {
        const point = this.world(...p);
        if (this.tool === 'cell' && !moved) {
          const cell = this.findCell(point);
          if (cell) this.onCell(cell);
        } else if (this.tool === 'polygon' && !moved) {
          const last = this.draft.at(-1);
          if (!last || Math.hypot(point[0] - last[0], point[1] - last[1]) * this.view.scale > 3) {
            this.draft.push(point);
            this.onDraft();
            this.invalidate();
          }
        } else if (this.isDrawingPair()) {
          if (moved || this.anchor) this.emit(this.fromPair(this.anchor ?? this.dragOrigin, point));
          else { this.anchor = point; this.onDraft(); this.invalidate(); }
        }
      }
    });
    c.addEventListener('dblclick', event => {
      if (this.tool === 'polygon') { event.preventDefault(); this.finish(); }
    });
    c.addEventListener('wheel', event => {
      if (!this.size || (document.activeElement !== c && !event.ctrlKey)) return;
      event.preventDefault();
      const rect = c.getBoundingClientRect();
      this.zoom(Math.exp(-event.deltaY * (event.deltaMode === 1 ? .028 : .0013)),
        [event.clientX - rect.left, event.clientY - rect.top]);
    }, { passive: false });
    c.addEventListener('keydown', event => {
      if (!this.size) return;
      if (event.key === 'Escape') {
        this.draft = []; this.anchor = this.preview = this.cursor = null; this.invalidate();
      } else if (event.key === 'Backspace') this.undo();
      else if (event.key === 'Enter') {
        if (this.tool === 'cell') {
          const cell = this.findCell([this.view.cx, this.view.cy]);
          if (cell) this.onCell(cell);
        } else if (!this.finish()) return;
      } else if (event.key === 'ArrowLeft') this.pan(65, 0);
      else if (event.key === 'ArrowRight') this.pan(-65, 0);
      else if (event.key === 'ArrowUp') this.pan(0, 65);
      else if (event.key === 'ArrowDown') this.pan(0, -65);
      else if (event.key === '+' || event.key === '=') this.zoom(1.3);
      else if (event.key === '-') this.zoom(1 / 1.3);
      else return;
      event.preventDefault();
    });
  }

  fromPair(a, b) {
    return this.tool === 'circle'
      ? { kind: 'circle', center: a, radius_m: Math.hypot(b[0] - a[0], b[1] - a[1]) }
      : { kind: this.tool, corners: [a, b] };
  }

  hover(event, p) {
    const item = this.layers.cells.find(({ bounds: b, cell }) =>
      b[0] <= p[0] && p[0] <= b[2] && b[1] <= p[1] && p[1] <= b[3] && pointInGeometry(p, cell.geometry));
    if (!item) { this.tip.classList.add('hidden'); return; }
    const { cell } = item;
    const sampled = this.mode === 'window';
    const density = sampled ? cell.neighborhood_density : cell.density;
    const length = sampled ? cell.neighborhood_road_km : cell.road_km;
    const area = sampled ? cell.neighborhood_area_km2 : cell.area_km2;
    this.tip.textContent = this.t(sampled ? 'sampleWindow' : 'localCell') + ' ' + cell.id + '\n' +
      density.toFixed(3) + ' km/km² · ' + length.toFixed(4) + ' km / ' + area.toFixed(5) + ' km²';
    this.tip.style.whiteSpace = 'pre-line';
    this.tip.style.left = Math.max(8, Math.min(innerWidth - 270, event.clientX + 15)) + 'px';
    this.tip.style.top = Math.max(15, Math.min(innerHeight - 90, event.clientY + 15)) + 'px';
    this.tip.classList.remove('hidden');
  }

  draw() {
    if (!this.size) return;
    const { ctx, ratio, view, size, report } = this;
    const { w, h } = size;
    const { scale } = view;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = report ? '#142b33' : '#edede5';
    ctx.fillRect(0, 0, w, h);
    mapTransform(ctx, view, size, ratio);
    if (report) this.drawReportBase();
    else {
      ctx.fillStyle = '#e3ebe4';
      for (const p of this.coveragePaths) ctx.fill(p, 'evenodd');
      this.roads.draw(ctx, view, size, this.groups);
      if (this.tool === 'cell' && this.reference) {
        const { boundary, lattice } = this.reference;
        ctx.save();
        ctx.clip(boundary, 'evenodd');
        ctx.strokeStyle = '#344c52aa';
        ctx.lineWidth = .95 / scale;
        ctx.stroke(lattice);
        ctx.restore();
      }
      ctx.strokeStyle = '#647974';
      ctx.lineWidth = 1 / scale;
      ctx.setLineDash([5 / scale, 4 / scale]);
      for (const p of this.coverageOutlines) ctx.stroke(p);
      ctx.setLineDash([]);
      strokeModeledBoundary(ctx, this.modeledCoverage, scale);
    }
    this.drawSelection();
    if (report) strokeModeledBoundary(ctx, this.layers.modeledBoundary, scale, true);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (this.labels && !this.moving && (!report || this.mode === 'network')) {
      if (report) this.drawReportLabels();
      else this.roads.labels(ctx, view, size, this.screen.bind(this), this.groups, this.lang);
    }
    this.drawScale();
  }

  drawReportBase() {
    const { ctx, view: { scale }, layers } = this;
    ctx.fillStyle = '#173942';
    ctx.fill(this.shapePath, 'evenodd');
    if (this.mode !== 'network') {
      ctx.globalAlpha = this.mode === 'dominant' ? .68 : .96;
      for (let i = 0; i < layers.cells.length; i++) {
        ctx.fillStyle = this.cellColors[i];
        ctx.fill(layers.cells[i].path, 'evenodd');
      }
      ctx.globalAlpha = .27;
      ctx.strokeStyle = '#d9e9dd';
      ctx.lineWidth = .65 / scale;
      for (const { path } of layers.cells) ctx.stroke(path);
      ctx.globalAlpha = 1;
    }
    if (this.mode === 'network' || this.showRoads) {
      ctx.save();
      ctx.clip(this.shapePath, 'evenodd');
      ctx.lineJoin = ctx.lineCap = 'round';
      for (const g of [...GROUPS].reverse()) {
        if (!this.groups.includes(g)) continue;
        const width = { major: 1.9, secondary: 1.35, local: .82, service: .63 }[g];
        ctx.strokeStyle = '#071922';
        ctx.lineWidth = (width + .75) / scale;
        ctx.stroke(layers.ways[g]);
        ctx.strokeStyle = GROUP_COLORS[g];
        ctx.lineWidth = width / scale;
        ctx.stroke(layers.ways[g]);
      }
      ctx.restore();
    }
  }

  drawSelection() {
    const { ctx, view: { scale } } = this;
    const stroke = this.report ? '#ffe4a1' : '#974a2f';
    if (this.shapePath) {
      if (!this.report) {
        ctx.fillStyle = '#e2ab382f';
        ctx.fill(this.shapePath, 'evenodd');
        ctx.strokeStyle = '#fff6d8';
        ctx.lineWidth = 4.4 / scale;
        ctx.stroke(this.shapePath);
      }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2 / scale;
      ctx.stroke(this.shapePath);
    }
    if (this.preview) {
      const path = polygonPath(shapeGeometry(this.preview, this.atlas));
      ctx.fillStyle = '#e2ab382f';
      ctx.fill(path);
      ctx.strokeStyle = stroke;
      ctx.setLineDash([6 / scale, 4 / scale]);
      ctx.lineWidth = 2 / scale;
      ctx.stroke(path);
      ctx.setLineDash([]);
    }
    if (this.draft.length) {
      ctx.beginPath();
      this.draft.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p));
      if (this.cursor) ctx.lineTo(...this.cursor);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2 / scale;
      ctx.stroke();
    }
    for (const p of this.anchor ? [...this.draft, this.anchor] : this.draft) {
      ctx.beginPath();
      ctx.arc(p[0], p[1], 4 / scale, 0, 2 * Math.PI);
      ctx.fillStyle = stroke;
      ctx.fill();
    }
  }

  drawScale() {
    const { ctx, size: { w, h }, view: { scale } } = this;
    const distance = scaleDistance(scale);
    const label = distance >= 1000 ? distance / 1000 + ' km' : distance + ' m';
    this.scaleDistance = distance;
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.font = 'bold 11px system-ui';
    ctx.fillStyle = this.report ? '#e4f0e8' : '#233c3d';
    ctx.fillText('N', w - 22, h - 49);
    ctx.beginPath();
    ctx.moveTo(w - 22, h - 44);
    ctx.lineTo(w - 26, h - 32);
    ctx.lineTo(w - 18, h - 32);
    ctx.closePath();
    ctx.fill();
    if (this.interactive) {
      const el = document.getElementById('drawScale');
      const width = (distance * scale).toFixed(1) + 'px';
      if (el.style.width !== width) el.style.width = width;
      if (el.textContent !== label) el.textContent = label;
    } else {
      const sx = 18, sy = h - 17, sw = distance * scale;
      ctx.strokeStyle = '#d1e3da';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 4); ctx.lineTo(sx, sy); ctx.lineTo(sx + sw, sy); ctx.lineTo(sx + sw, sy - 4);
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.font = '10px system-ui';
      ctx.fillText(label, sx, sy - 9);
    }
  }

  drawReportLabels() {
    const { ctx } = this;
    const labels = [];
    const names = new Set();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    for (const road of this.layers.labels) {
      const name = roadDisplayName(road, this.lang);
      if (!name || names.has(name)) continue;
      const line = road.parts.reduce((a, b) => a.length > b.length ? a : b, []);
      if (line.length < 2) continue;
      const [x, y] = this.screen(...line[Math.floor(line.length / 2)]);
      if (x < 36 || x > this.size.w - 36 || y < 24 || y > this.size.h - 38) continue;
      const rtl = /[\u0600-\u06ff]/.test(name);
      ctx.font = rtl ? '600 11px NotoArabic' : '600 11px system-ui';
      ctx.direction = rtl ? 'rtl' : 'ltr';
      const w = ctx.measureText(name).width + 11;
      const box = [x - w / 2, y - 12, x + w / 2, y + 4];
      if (labels.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
      labels.push(box);
      names.add(name);
      ctx.strokeStyle = '#061b2b';
      ctx.lineWidth = 3.6;
      ctx.strokeText(name, x, y);
      ctx.fillStyle = '#fff6e0';
      ctx.fillText(name, x, y);
      if (labels.length >= (this.size.w > 550 ? 26 : 14)) break;
    }
    ctx.restore();
  }
}

export async function exportMapPNG(map,{title,subtitle,legend,maxDensity,category=false,cap=false,t,saveFile,name}){
 await document.fonts.ready;map.draw();const W=Math.max(900,map.size.w),ratio=W/map.size.w,Hmap=map.size.h*ratio,top=104,bottom=136,H=top+Hmap+bottom,out=document.createElement('canvas');out.width=Math.ceil(W*2);out.height=Math.ceil(H*2);const c=out.getContext('2d');c.scale(2,2);c.fillStyle='#f7faf2';c.fillRect(0,0,W,H);const rtl=map.lang==='ckb',x=rtl?W-25:25;c.direction=rtl?'rtl':'ltr';c.textAlign=rtl?'right':'left';c.font=rtl?'bold 21px NotoArabic':'bold 22px Segoe UI';c.fillStyle='#254f3b';c.fillText(title,x,32);c.font=rtl?'12px NotoArabic':'12px Segoe UI';c.fillText(subtitle,x,61);c.font='12px Segoe UI';c.direction='ltr';c.fillText('EPSG:32638 · km/km² · UTM grid north',x,85);c.drawImage(map.canvas,0,top,W,Hmap);let y=top+Hmap+25;c.font=map.lang==='ckb'?'13px NotoArabic':'13px Segoe UI';c.direction=rtl?'rtl':'ltr';c.textAlign=rtl?'right':'left';c.fillStyle='#34573d';c.fillText(legend,x,y);
 if(category){c.font=rtl?'11px NotoArabic':'12px Segoe UI';GROUPS.forEach((g,i)=>{const sx=25+i*210;c.fillStyle=GROUP_COLORS[g];c.strokeStyle='#859b88';c.fillRect(sx,y+16,24,10);c.strokeRect(sx,y+16,24,10);c.fillStyle='#36593e';c.textAlign=rtl?'right':'left';c.fillText(t(g),rtl?sx+195:sx+32,y+27);});}
 else{const gradient=c.createLinearGradient(25,0,325,0);HEAT_STOPS.forEach((color,i)=>gradient.addColorStop(i/(HEAT_STOPS.length-1),color));c.fillStyle=gradient;c.fillRect(25,y+15,300,12);c.font='12px Segoe UI';c.direction='ltr';c.textAlign='left';c.fillStyle='#34573d';c.fillText('0',25,y+47);c.textAlign='right';c.fillText((cap?'≥ ':'')+maxDensity.toFixed(3),325,y+47);}
 c.direction='ltr';c.textAlign='left';c.font='11px Segoe UI';c.fillStyle='#4d6b50';c.fillText('© OpenStreetMap contributors · openstreetmap.org/copyright · ODbL',25,H-22);out.toBlob(blob=>saveFile(name,blob),'image/png');
}
