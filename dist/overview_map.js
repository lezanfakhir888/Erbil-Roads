import { pointInGeometry } from './engine.js';
import { latticePath, polygonPath, linePath, strokeModeledBoundary, mapTransform, resizeCanvas, RoadLayer, scaleDistance, zoomAround, MAP_DENSITY_STOPS, densityMapBand } from './map_layers.js';
import { mapPointers } from './map_input.js';

export class AtlasMap {
  constructor({ canvas, overlay, wrapper, tooltip, scaleBar, state, getText, onPick, onGestureChange }) {
    Object.assign(this, { canvas, overlay, wrapper, tooltip, scaleBar, state, t: getText, onPick, onGestureChange });
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.overlayCtx = overlay.getContext('2d');
    this.view = { cx: 0, cy: 0, scale: .04 };
    this.size = { w: 0, h: 0 };
    this.ratio = 1;
    this.moving = false;
    this.touch = matchMedia('(pointer: coarse)');
    this.touchActive = false;
    this.mapObserver = new ResizeObserver(() => this.resize());
    this.mapObserver.observe(wrapper);
    this.bindInput();
  }

  setCatalog(atlas) {
    this.atlas = atlas;
    this.roads = new RoadLayer(atlas, () => this.invalidate());
  }

  setGrid(area, grid, cells) {
    this.zone = area;
    this.grid = Number(grid);
    this.cellPaths = new Map();
    this.cellLookup = new Map();
    this.cellIds = new Map();
    for (const cell of cells) {
      this.cellPaths.set(cell.id, polygonPath(cell.geometry));
      this.cellLookup.set(cell.col + ',' + cell.row, cell);
      this.cellIds.set(cell.id, cell);
    }
    this.boundary = polygonPath(area.geometry);
    this.observedBoundary = linePath(area.boundary_info?.observed_geometry);
    this.modeledBoundary = linePath(area.boundary_info?.modeled_geometry);
    this.lattice = latticePath(area.bounds, this.grid);
    this.gridOrigin = area.bounds.slice(0, 2).map(n => Math.floor(n / this.grid) * this.grid);
    this.hover = null;
    this.tooltip.hidden = true;
  }

  setResult(result) {
    this.results = new Map(result.cells.map(cell => [cell.id, cell]));
    this.bandPaths = MAP_DENSITY_STOPS.map(() => new Path2D());
    for (const cell of result.cells) this.bandPaths[densityMapBand(cell.density)].addPath(this.cellPaths.get(cell.id));
    this.invalidate();
  }

  setRingOutline(geometry) {
    this.ringOutline = geometry ? polygonPath(geometry) : null;
    this.invalidate(false);
  }

  screen(x, y) {
    return [(x - this.view.cx) * this.view.scale + this.size.w / 2,
      (this.view.cy - y) * this.view.scale + this.size.h / 2];
  }

  world(x, y) {
    return [(x - this.size.w / 2) / this.view.scale + this.view.cx,
      this.view.cy - (y - this.size.h / 2) / this.view.scale];
  }

  resize() {
    const { width: w, height: h } = this.wrapper.getBoundingClientRect();
    if (!w || !h || (this.size.w === w && this.size.h === h)) return;
    const old = this.size;
    this.size = { w, h };
    this.ratio = resizeCanvas(this.canvas, w, h);
    resizeCanvas(this.overlay, w, h);
    if (this.zone && (!this.hasFit || Math.abs(w - old.w) > 30)) this.fit();
    this.invalidate();
  }

  fit() {
    if (!this.zone || !this.size.w || !this.size.h) return;
    const [a, b, c, d] = this.zone.bounds;
    this.view.cx = (a + c) / 2;
    this.view.cy = (b + d) / 2;
    this.view.scale = Math.min((this.size.w - 46) / (c - a), (this.size.h - 46) / (d - b));
    this.hasFit = true;
    this.invalidate();
  }

  focusCell(id) {
    const cell = this.cellIds.get(id);
    if (!cell) return;
    [this.view.cx, this.view.cy] = cell.center;
    this.view.scale = Math.max(this.view.scale, Math.min(this.size.w, this.size.h) / (this.grid * 4.5));
    this.invalidate();
  }

  cellAt(x, y) {
    if (!this.results) return null;
    const point = this.world(x, y);
    const col = Math.floor((point[0] - this.gridOrigin[0]) / this.grid);
    const row = Math.floor((point[1] - this.gridOrigin[1]) / this.grid);
    const cell = this.cellLookup.get(col + ',' + row);
    return cell && pointInGeometry(point, cell.geometry) ? cell : null;
  }

  invalidate(base = true) {
    if (base) this.baseDirty = true;
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = null;
      this.paintNow(false);
    });
  }

  paintNow(force = true) {
    if (!this.results || !this.size.w) return;
    if (force || this.baseDirty) {
      this.paintBase();
      this.baseDirty = false;
    }
    this.paintSelection();
  }

  paintBase() {
    const { ctx, state, view, size, ratio } = this;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = '#edede5';
    ctx.fillRect(0, 0, size.w, size.h);
    mapTransform(ctx, view, size, ratio);
    if (state.density) {
      this.bandPaths.forEach((path, i) => {
        ctx.fillStyle = MAP_DENSITY_STOPS[i];
        ctx.fill(path, 'evenodd');
      });
    } else {
      ctx.fillStyle = '#f8f8f1';
      ctx.fill(this.boundary, 'evenodd');
    }
    if (state.edges || state.roads || !state.density) {
      ctx.save();
      ctx.clip(this.boundary, 'evenodd');
      if (state.roads || !state.density) {
        this.roads.draw(ctx, view, size, state.groups, { density: state.density, weight: state.roadWidth });
      }
      if (state.edges) {
        ctx.strokeStyle = state.density ? 'rgba(16,40,39,.42)' : 'rgba(46,62,60,.32)';
        ctx.lineWidth = (this.grid * view.scale < 13 ? .70 : .93) / view.scale;
        ctx.stroke(this.lattice);
        if (state.density) {
          ctx.save();
          const darkest = this.bandPaths.at(-1);
          ctx.clip(darkest, 'evenodd');
          ctx.strokeStyle = 'rgba(235,245,230,.39)';
          ctx.stroke(this.lattice);
          ctx.restore();
        }
      }
      ctx.restore();
    }
    ctx.strokeStyle = '#233c3d';
    ctx.lineWidth = 1.25 / view.scale;
    ctx.stroke(this.observedBoundary ?? this.boundary);
    strokeModeledBoundary(ctx, this.modeledBoundary, view.scale);

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (state.labels && !this.moving) {
      if (!state.roads && state.density) this.roads.prepare(view, size);
      this.roads.labels(ctx, view, size, this.screen.bind(this), state.groups, state.lang,
        p => !pointInGeometry(p, this.zone.geometry));
    }

    for (const mark of this.atlas.landmarks) {
      const [x, y] = this.screen(...mark.xy);
      if (x < 32 || x > size.w - 34 || y < 24 || y > size.h - 34 ||
          !pointInGeometry(mark.xy, this.zone.geometry)) continue;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, 2 * Math.PI);
      ctx.fillStyle = '#994e2e';
      ctx.fill();
      ctx.strokeStyle = '#fcf5de';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      if (size.w < 520 || this.moving) continue;
      const rtl = state.lang === 'ckb';
      ctx.direction = rtl ? 'rtl' : 'ltr';
      ctx.textAlign = rtl ? 'right' : 'left';
      ctx.font = rtl ? '600 12px NotoArabic' : '600 12px system-ui';
      ctx.strokeStyle = '#faf5e7';
      ctx.lineWidth = 3.6;
      ctx.strokeText(mark.name[state.lang], x + (rtl ? -9 : 9), y + 4);
      ctx.fillStyle = '#354342';
      ctx.fillText(mark.name[state.lang], x + (rtl ? -9 : 9), y + 4);
    }

    const distance = scaleDistance(view.scale);
    const bar = (distance * view.scale).toFixed(1) + 'px';
    const label = distance >= 1000 ? (distance / 1000) + ' km' : distance + ' m';
    if (this.scaleBar.style.width !== bar) this.scaleBar.style.width = bar;
    if (this.scaleBar.textContent !== label) this.scaleBar.textContent = label;
  }

  paintSelection() {
    const { overlayCtx: ctx, view, size, ratio, state } = this;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    mapTransform(ctx, view, size, ratio);
    if (this.ringOutline) {
      ctx.fillStyle = 'rgba(248,210,104,.22)';
      ctx.fill(this.ringOutline, 'evenodd');
      ctx.strokeStyle = '#f3c55a';
      ctx.lineWidth = 2.7 / view.scale;
      ctx.stroke(this.ringOutline);
      strokeModeledBoundary(ctx, this.modeledBoundary, view.scale);
    }
    if (this.hover && this.hover !== state.selected) {
      ctx.strokeStyle = '#f8f6e5';
      ctx.lineWidth = 1.5 / view.scale;
      ctx.stroke(this.cellPaths.get(this.hover));
    }
    state.pins.forEach((id, i) => {
      if (!this.cellPaths.has(id)) return;
      ctx.lineWidth = 2.2 / view.scale;
      ctx.strokeStyle = i ? '#a23c27' : '#103c62';
      ctx.stroke(this.cellPaths.get(id));
    });
    if (this.cellPaths.has(state.selected)) {
      const path = this.cellPaths.get(state.selected);
      ctx.fillStyle = 'rgba(255,226,139,.38)';
      ctx.fill(path, 'evenodd');
      ctx.strokeStyle = '#fdf6d8';
      ctx.lineWidth = 5 / view.scale;
      ctx.stroke(path);
      ctx.strokeStyle = '#843b24';
      ctx.lineWidth = 2.4 / view.scale;
      ctx.stroke(path);
    }
  }

  setTouchActive(active) {
    this.touchActive = active;
    this.canvas.classList.toggle('touch-active', active);
    this.onGestureChange?.();
  }

  zoom(factor, from = [this.size.w / 2, this.size.h / 2], to = from) {
    zoomAround(this.view, this.size, from, factor, to);
    this.invalidate();
  }

  bindInput() {
    const pan = (dx, dy) => {
      this.view.cx -= dx / this.view.scale;
      this.view.cy += dy / this.view.scale;
      this.invalidate();
    };
    const clear = () => {
      this.tooltip.hidden = true;
      this.hover = null;
      this.invalidate(false);
    };
    mapPointers(this.canvas, {
      enabled: () => !!this.results && !this.state.loading,
      start: clear,
      moveStart: () => { this.moving = true; clear(); },
      moveEnd: () => { this.moving = false; this.invalidate(); },
      drag: (_, delta, event) => {
        if (event.pointerType !== 'touch' || this.touchActive) pan(...delta);
      },
      pinch: (factor, from, to) => {
        if (this.touchActive) this.zoom(factor, from, to);
      },
      end: (p, moved) => {
        if (!moved) {
          const cell = this.cellAt(...p);
          if (cell) this.onPick(cell.id);
        }
      },
      hover: (p) => {
        const cell = this.cellAt(...p);
        if (!cell) { if (this.hover) clear(); return; }
        if (this.hover !== cell.id) {
          this.hover = cell.id;
          this.tooltip.textContent = cell.id + ' · ' + this.results.get(cell.id).density.toFixed(2) + ' km/km²';
          this.invalidate(false);
        }
        this.tooltip.style.left = Math.min(this.size.w - 150, p[0] + 12) + 'px';
        this.tooltip.style.top = Math.min(this.size.h - 35, p[1] + 12) + 'px';
        this.tooltip.hidden = false;
      },
      leave: clear
    });
    this.canvas.addEventListener('wheel', event => {
      if (!this.results || (document.activeElement !== this.canvas && !event.ctrlKey)) return;
      event.preventDefault();
      clear();
      const rect = this.canvas.getBoundingClientRect();
      this.zoom(Math.exp(-event.deltaY * (event.deltaMode === 1 ? .028 : .0013)),
        [event.clientX - rect.left, event.clientY - rect.top]);
    }, { passive: false });
    this.canvas.addEventListener('keydown', event => {
      if (!this.results) return;
      if (event.key === 'ArrowLeft') pan(65, 0);
      else if (event.key === 'ArrowRight') pan(-65, 0);
      else if (event.key === 'ArrowUp') pan(0, 65);
      else if (event.key === 'ArrowDown') pan(0, -65);
      else if (event.key === '+' || event.key === '=') this.zoom(1.27);
      else if (event.key === '-') this.zoom(1 / 1.27);
      else if (event.key === 'Escape') { this.canvas.blur(); this.setTouchActive(false); }
      else if (event.key === 'Enter') {
        const cell = this.cellAt(this.size.w / 2, this.size.h / 2);
        if (cell) this.onPick(cell.id);
      } else return;
      event.preventDefault();
    });
  }
}
