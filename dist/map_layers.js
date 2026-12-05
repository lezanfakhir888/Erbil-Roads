import { GROUPS } from './engine.js';

const base = new URL('./data/map/', import.meta.url);
const assets = new Map();

export function loadMapAsset(path) {
  if (!assets.has(path)) {
    assets.set(path, fetch(new URL(path, base)).then(response => {
      if (!response.ok || !response.headers.get('content-type')?.includes('json')) {
        throw new Error(path + ': expected a JSON map layer');
      }
      return response.json();
    }).catch(error => {
      assets.delete(path);
      throw error;
    }));
  }
  return assets.get(path);
}

export async function loadCatalog() {
  const atlas = await loadMapAsset('catalog.json');
  for (const area of Object.values(atlas.areas)) area.grids ??= {};
  return atlas;
}

export async function loadGrid(atlas, area, grid) {
  const zone = atlas.areas[area];
  if (!zone || ![250, 500, 1000].includes(Number(grid))) throw new Error('Invalid study grid');
  return zone.grids[grid] ??= await loadMapAsset('grid/' + area + '-' + grid + '.json');
}

export async function loadCellInventory(atlas, area, grid, cell) {
  const col = Math.floor(cell.col / atlas.inventory_block);
  const row = Math.floor(cell.row / atlas.inventory_block);
  const block = await loadMapAsset('inventory/' + area + '-' + grid + '-' + col + '-' + row + '.json');
  return block[cell.id];
}

export async function localEngine() {
  try {
    const response = await fetch(new URL('./api/health', import.meta.url), {
      signal: AbortSignal.timeout?.(3000)
    });
    if (response.ok && response.headers.get('content-type')?.includes('json')) {
      const health = await response.json();
      if (health.engine === 'Python') return health;
    }
  } catch {
    // The static atlas deliberately works without an API.
  }
  return null;
}

export function polygonPath(geometry) {
  const path = new Path2D();
  if (!geometry) return path;
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  for (const polygon of polygons) {
    for (const ring of polygon) {
      for (let i = 0; i < ring.length; i++) {
        if (i === 0) path.moveTo(...ring[i]);
        else path.lineTo(...ring[i]);
      }
      path.closePath();
    }
  }
  return path;
}

export function linePath(geometry) {
  if (!geometry) return null;
  const lines = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.coordinates;
  const path = new Path2D();
  for (const line of lines) {
    for (let i = 0; i < line.length; i++) {
      if (i === 0) path.moveTo(...line[i]);
      else path.lineTo(...line[i]);
    }
  }
  return path;
}

export function strokeModeledBoundary(ctx, path, scale, dark = false) {
  if (!path) return;
  ctx.save();
  ctx.setLineDash([7 / scale, 4.5 / scale]);
  ctx.lineCap = 'butt';
  ctx.strokeStyle = dark ? '#142b33' : '#fff6e2';
  ctx.lineWidth = 4.2 / scale;
  ctx.stroke(path);
  ctx.strokeStyle = dark ? '#ffc38d' : '#963a24';
  ctx.lineWidth = 2.2 / scale;
  ctx.stroke(path);
  ctx.restore();
}

export function latticePath(bounds, step) {
  const path = new Path2D();
  const [minX, minY, maxX, maxY] = bounds;
  for (let x = Math.ceil(minX / step) * step; x < maxX; x += step) {
    path.moveTo(x, minY);
    path.lineTo(x, maxY);
  }
  for (let y = Math.ceil(minY / step) * step; y < maxY; y += step) {
    path.moveTo(minX, y);
    path.lineTo(maxX, y);
  }
  return path;
}

export function visibleBounds(view, size, padding = 0) {
  const x = (size.w / 2 + padding) / view.scale;
  const y = (size.h / 2 + padding) / view.scale;
  return [view.cx - x, view.cy - y, view.cx + x, view.cy + y];
}

export function tileKeys(bounds, origin, step, known) {
  const firstCol = Math.floor((bounds[0] - origin[0]) / step);
  const firstRow = Math.floor((bounds[1] - origin[1]) / step);
  const lastCol = Math.floor((bounds[2] - origin[0]) / step);
  const lastRow = Math.floor((bounds[3] - origin[1]) / step);
  const middleCol = (firstCol + lastCol) / 2;
  const middleRow = (firstRow + lastRow) / 2;
  const keys = [];
  for (let x = firstCol; x <= lastCol; x++) {
    for (let y = firstRow; y <= lastRow; y++) {
      const key = x + '-' + y;
      if (known.has(key)) keys.push([key, Math.hypot(x - middleCol, y - middleRow)]);
    }
  }
  return keys.sort((a, b) => a[1] - b[1]).map(([key]) => key);
}

// Extra dark-end breaks reveal variation above 20; analysis histogram bins remain unchanged.
export const MAP_DENSITY_STOPS = ['#e9efea', '#d0e2d9', '#acd0c4', '#83b6a6', '#5a9b8e', '#397e73', '#205f55'];
const MAP_DENSITY_BREAKS = [5, 10, 15, 20, 30, 40];
export const MAP_DENSITY_LABELS = ['0–<5', '5–<10', '10–<15', '15–<20', '20–<30', '30–<40', '40+'];
export const densityMapBand = density => MAP_DENSITY_BREAKS.reduce((band, cut) => band + Number(density >= cut), 0);

export const ROAD_DETAIL_SCALE = 0.078;
export const MAP_ROAD_COLORS = ['#8d4e2e', '#3f5d69', '#52635e', '#6e786e'];
const ROAD_WIDTH = [1.65, 1.2, .82, .6];
const MAX_PENDING_TILES = 4;

export function scaleDistance(scale, maxPixels = 95) {
  return [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000]
    .filter(value => value * scale <= maxPixels).at(-1) ?? 1;
}

export function resizeCanvas(canvas, w, h) {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(w * ratio));
  canvas.height = Math.max(1, Math.round(h * ratio));
  return ratio;
}

export function mapTransform(ctx, view, size, ratio) {
  const { cx, cy, scale } = view;
  ctx.setTransform(ratio * scale, 0, 0, -ratio * scale,
    ratio * (size.w / 2 - cx * scale), ratio * (size.h / 2 + cy * scale));
}

export function zoomAround(view, size, anchor, factor, target = anchor, range = [.003, .9]) {
  const oldScale = view.scale;
  const newScale = Math.max(range[0], Math.min(range[1], oldScale * factor));
  view.cx += (anchor[0] - size.w / 2) / oldScale - (target[0] - size.w / 2) / newScale;
  view.cy -= (anchor[1] - size.h / 2) / oldScale - (target[1] - size.h / 2) / newScale;
  view.scale = newScale;
}

export class RoadLayer {
  constructor(atlas, invalidate) {
    this.origin = atlas.road_origin;
    this.step = atlas.tile_m;
    this.known = new Set(atlas.road_tiles);
    this.invalidate = invalidate;
    this.cache = new Map();
    this.pending = new Set();
    this.failed = new Map();
    this.wanted = [];
  }

  loadOverview() {
    if (this.overview || this.overviewPending || (this.overviewRetry ?? 0) > Date.now()) return;
    this.overviewPending = true;
    loadMapAsset('roads-overview.json').then(data => {
      this.overview = this.compile(data);
    }).catch(() => { this.overviewRetry = Date.now() + 5000; }).finally(() => {
      this.overviewPending = false;
      this.invalidate();
    });
  }

  compile(data) {
    const [ox, oy] = this.origin;
    return {
      paths: data.lines.map(lines => {
        const path = new Path2D();
        for (const line of lines) {
          path.moveTo(ox + line[0], oy + line[1]);
          for (let i = 2; i < line.length; i += 2) path.lineTo(ox + line[i], oy + line[i + 1]);
        }
        return path;
      }),
      labels: data.labels
    };
  }

  prepare(view, size) {
    this.loadOverview();
    this.wanted = view.scale >= ROAD_DETAIL_SCALE
      ? tileKeys(visibleBounds(view, size, 18), this.origin, this.step, this.known)
      : [];
    this.queueTiles();
  }

  queueTiles() {
    for (const key of this.wanted) {
      if (this.pending.size >= MAX_PENDING_TILES) break;
      if (this.cache.has(key) || this.pending.has(key) || (this.failed.get(key) ?? 0) > Date.now()) continue;
      this.pending.add(key);
      loadMapAsset('roads/' + key + '.json')
        .then(data => this.cache.set(key, this.compile(data)))
        .catch(() => this.failed.set(key, Date.now() + 5000))
        .finally(() => {
          this.pending.delete(key);
          this.queueTiles();
          this.invalidate();
        });
    }
  }

  draw(ctx, view, size, groups, { density = false, weight = 1 } = {}) {
    this.prepare(view, size);
    const ready = this.wanted.map(key => this.cache.get(key)).filter(Boolean);
    const fine = ready.length > 0 && ready.length === this.wanted.length;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const render = (tiles, from, to) => {
      for (let i = from; i >= to; i--) {
        if (!groups.includes(GROUPS[i])) continue;
        ctx.strokeStyle = MAP_ROAD_COLORS[i];
        ctx.globalAlpha = density ? [.70, .58, .42, .30][i] : [.95, .86, .65, .44][i];
        ctx.lineWidth = ROAD_WIDTH[i] * weight / view.scale;
        for (const tile of tiles) ctx.stroke(tile.paths[i]);
      }
    };
    if (fine) render(ready, 3, 0);
    else {
      if (ready.length) render(ready, 3, 2);
      if (this.overview) render([this.overview], 1, 0);
    }
    ctx.globalAlpha = 1;
  }

  labels(ctx, view, size, screen, groups, lang, skip = () => false) {
    const [ox, oy] = this.origin;
    const packets = this.wanted.map(key => this.cache.get(key)).filter(Boolean);
    if (!packets.length && this.overview) packets.push(this.overview);
    const collision = [];
    const seen = new Set();
    const nameIndex = lang === 'ckb' ? 5 : 4;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (let group = 0; group < GROUPS.length; group++) {
      if (!groups.includes(GROUPS[group])) continue;
      for (const { labels } of packets) {
        for (const row of labels) {
          if (row[0] !== group || row[3] * view.scale < (group === 0 ? 12 : group === 1 ? 20 : 35)) continue;
          const name = row[nameIndex];
          if (!name || seen.has(name)) continue;
          const world = [ox + row[1], oy + row[2]];
          const [x, y] = screen(...world);
          if (x < 32 || x > size.w - 32 || y < 32 || y > size.h - 30 || skip(world)) continue;
          const rtl = /[\u0600-\u06ff]/.test(name);
          ctx.font = rtl ? '600 12px NotoArabic' : '600 11px system-ui';
          ctx.direction = rtl ? 'rtl' : 'ltr';
          const w = ctx.measureText(name).width + 13;
          const box = [x - w / 2, y - 10, x + w / 2, y + 10];
          if (box[0] < 5 || box[2] > size.w - 5 ||
              collision.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
          collision.push(box);
          seen.add(name);
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = '#f5f5ea';
          ctx.strokeText(name, x, y);
          ctx.fillStyle = '#233f42';
          ctx.fillText(name, x, y);
          if (collision.length >= (size.w < 600 ? 14 : 30)) {
            ctx.restore();
            return;
          }
        }
      }
    }
    ctx.restore();
  }
}
