import { TEXT } from './i18n.js';
import { renderResearch, exportResearchNotes } from './research.js';
import { GROUPS, COLORS, analyze, compareCells } from './engine.js';
import { loadCatalog, loadGrid, loadCellInventory, localEngine, MAP_ROAD_COLORS, MAP_DENSITY_STOPS, MAP_DENSITY_LABELS } from './map_layers.js';
import { AtlasMap } from './overview_map.js';
import { UI_TEXT, installWelcome, readLanguage, rememberLanguage, translateUI } from './research_ui.js';
import { comparisonRows, comparisonCsv, matchesRelease, studyLink } from './ring_compare.js';

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=(n,d=1)=>Number(n).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});

const state = {
  lang: readLanguage(), area: 'erbil', grid: 500, groups: [...GROUPS], threshold: 20,
  selected: null, pins: [null, null], density: true, roads: true, edges: true, labels: true,
  roadWidth: 1.1, pinMode: null, researchTab: 'theory', loading: true,
  ringMode: 'interiors', ringFocus: null
};
let atlas, result, resultLookup = new Map(), studyToken = 0, researchToken = 0, retry;
let beltAsset, ringRequest = 0;
const GROUP_COLORS = { major: '#a05d36', secondary: '#416f85', local: '#487b66', service: '#786f61' };
const canvas = $('map');
const t = (key, vars = {}) => Object.entries(vars).reduce((s, [k, v]) => s.replaceAll('{' + k + '}', v),
  UI_TEXT[state.lang][key] ?? TEXT[state.lang]?.[key] ?? TEXT.en[key] ?? key);
const map = new AtlasMap({
  canvas, overlay: $('mapSelection'), wrapper: $('mapWrap'), tooltip: $('mapTooltip'), scaleBar: $('scaleBar'),
  state, getText: t, onPick: selectCell, onGestureChange: updateMapInstructions
});

function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').classList.remove('visible'),2700);}

function setLang(lang, remember = true) {
  state.lang = lang;
  if (remember) rememberLanguage(lang);
  document.title = lang === 'ckb' ? 'ئەطلەسی چڕیی ڕێگاکانی هەولێر' : 'Erbil Road Density Atlas';
  translateUI(lang, t);
  if ($('mapLoading').hidden === false) $('loadingNote').textContent = t(retry ? 'loadGridError' : 'loadingDetail');
  if (result) {
    renderAreaOptions();
    renderGroups();
    render();
  }
  updateMapInstructions();
  document.fonts?.load('12px NotoArabic').then(() => map.invalidate());
}

function showMapProgress(key, onRetry = null) {
  retry = onRetry;
  $('mapLoading').hidden = !key;
  $('mapWrap').setAttribute('aria-busy', String(Boolean(key && !onRetry)));
  $('loadingNote').textContent = key ? t(key) : '';
  $('retryMap').classList.toggle('hidden', !retry);
}

async function changeStudy(area, grid) {
  const token = ++studyToken;
  state.loading = true;
  $('areaSelect').disabled = true;
  $('detailCellBtn').disabled = true;
  $('csvBtn').disabled = true;
  $('imageBtn').disabled = true;
  document.querySelectorAll('[data-grid]').forEach(el => { el.disabled = true; });
  showMapProgress('pickGridLoading');
  try {
    const cells = await loadGrid(atlas, area, grid);
    if (token !== studyToken) return;
    const refit = !result || state.area !== area;
    if (state.area !== area) clearRingFocus(false);
    state.area = area;
    state.grid = Number(grid);
    state.selected = null;
    state.pins = [null, null];
    state.pinMode = null;
    map.setGrid(atlas.areas[state.area], state.grid, cells);
    map.resize();
    if (refit) map.fit();
    renderGroups();
    update();
    showMapProgress('');
    return true;
  } catch (error) {
    if (token !== studyToken) return;
    showMapProgress('loadGridError', () => changeStudy(area, grid));
    console.error(error);
  } finally {
    if (token === studyToken) {
      state.loading = false;
      $('areaSelect').disabled = false;
      $('csvBtn').disabled = !result;
      $('imageBtn').disabled = !result;
      $('detailCellBtn').disabled = !selected();
      $('areaSelect').value = state.area;
      document.querySelectorAll('[data-grid]').forEach(el => { el.disabled = false; });
    }
  }
}

function update() {
  if (!atlas?.areas[state.area]?.grids[state.grid]) return;
  result = analyze(atlas, state.area, state.grid, state.groups, state.threshold);
  resultLookup = new Map(result.cells.map(c => [c.id, c]));
  map.setResult(result);
  render();
}

function render() {
  if (!result) return;
  const { metrics: m } = result;
  const area = atlas.areas[state.area];
  $('roadKm').textContent = nf(m.road_km);
  $('density').textContent = nf(m.density, 2);
  $('areaKm').textContent = nf(m.area_km2, 2);
  $('cellCount').textContent = nf(m.cell_count, 0);
  $('areaCaption').textContent = area.name[state.lang];
  const modeled = area.boundary_info?.kind === 'modeled';
  $('boundaryLegend').hidden = !modeled;
  $('boundaryNote').textContent = t(modeled ? 'modeledBoundaryNote' : 'boundaryNote');
  $('gridCaption').textContent = t('gridCaption', { size: state.grid.toLocaleString('en-US') });
  $('thresholdValue').textContent = nf(state.threshold, 0) + ' km/km²';
  $('snapshotText').textContent = t('snapshot') + ' · ' + atlas.meta.osm_timestamp.slice(0, 10);
  $('aboveThreshold').textContent = nf(m.threshold_area_km2) + ' km² · ' + nf(m.threshold_area_km2 / m.area_km2 * 100) + '%';
  document.querySelectorAll('[data-grid]').forEach(button => {
    press(button, Number(button.dataset.grid) === state.grid);
  });
  press($('densityTab'), state.density);
  press($('roadsTab'), !state.density);
  $('densityKey').classList.toggle('hidden', !state.density);
  $('roadsKey').classList.toggle('hidden', state.density);
  $('roadKeyItems').innerHTML = GROUPS.map((g, i) =>
    '<span><i style="background:' + MAP_ROAD_COLORS[i] + '"></i>' + esc(t(g)) + '</span>').join('');
  renderComposition();
  renderHistogram();
  renderRanking();
  renderInspector();
  renderComparison();
  renderRings();
  renderDesk();
  map.invalidate();
}

function press(el, active) {
  el.classList.toggle('active', active);
  el.setAttribute('aria-pressed', String(active));
}

const BELT_NAMES = { ring60: 'ringFirst', ring100: 'ring100Belt', erbil: 'ring120Belt', ring150: 'ring150Belt' };
function ringName(id) {
  return state.ringMode === 'belts' ? t(BELT_NAMES[id]) : t('ringAll', { ring: t('focus_' + id) });
}

function renderRings() {
  if (!atlas) return;
  const rows = comparisonRows(atlas.areas, state.groups, state.ringMode);
  press($('ringInteriors'), state.ringMode === 'interiors');
  press($('ringBelts'), state.ringMode === 'belts');
  $('ringExplanation').textContent = t(state.ringMode === 'belts' ? 'betweenRingHelp' : 'insideRingHelp');
  $('ringRows').innerHTML = rows.map(r => `<tr><th scope="row"><span>${esc(ringName(r.id))}</span>
    <button class="text-button" type="button" data-ring="${r.id}" aria-label="${esc(t('ringMap') + ': ' + ringName(r.id))}">${esc(t('ringMap'))}</button></th>
    <td>${nf(r.km2, 2)}</td><td>${nf(r.km, 2)}</td><td class="ring-density-value">${nf(r.density, 2)}</td></tr>`).join('');
  $('ringDownload').disabled = false;
  $('ringMapNotice').hidden = !state.ringFocus;
  if (state.ringFocus) $('ringMapLabel').textContent = t('ringMapLabel', { ring: ringName(state.ringFocus) });
}

function clearRingFocus(cancel = true) {
  if (cancel) ringRequest++;
  state.ringFocus = null;
  map.setRingOutline(null);
  $('ringMapNotice').hidden = true;
}

function loadBeltOutlines() {
  if (!matchesRelease(atlas.meta)) return Promise.reject(new Error('Archived outline does not match the live map'));
  return beltAsset ??= fetch('study/v1/belt-map.json').then(response => {
    if (!response.ok) throw new Error('Belt outlines unavailable');
    return response.json();
  }).catch(error => { beltAsset = null; throw error; });
}

async function outlineRing(id) {
  const request = ++ringRequest, mode = state.ringMode;
  $('ringMessage').textContent = '';
  try {
    const geometry = mode === 'belts' ? (await loadBeltOutlines())[id] : atlas.areas[id].geometry;
    if (request !== ringRequest || mode !== state.ringMode) return;
    if (!geometry) throw new Error('No geometry for ' + id);
    if (id !== state.area || state.loading) {
      const ready = await changeStudy(id, state.grid);
      if (!ready || request !== ringRequest) return;
    }
    state.ringFocus = id;
    map.setRingOutline(geometry);
    map.fit();
    renderRings();
    $('studyMapTitle').scrollIntoView({ block: 'start' });
    $('studyMapTitle').focus({ preventScroll: true });
  } catch {
    if (request === ringRequest) $('ringMessage').textContent = t('ringMapError');
  }
}

function renderAreaOptions(){const select=$('areaSelect');select.replaceChildren();for(const[id,a]of Object.entries(atlas.areas)){const option=new Option(t('zone_' + id),id);option.selected=id===state.area;select.add(option);}}
function renderGroups(){const root=$('groupControls');root.innerHTML=GROUPS.map(g=>`<label class="group-row"><input type="checkbox" value="${g}" ${state.groups.includes(g)?'checked':''}><span class="group-swatch" style="background:${GROUP_COLORS[g]}"></span><span class="group-name">${esc(t(g))}</span><span class="group-value">${nf(atlas.areas[state.area].totals[g],0)} km</span></label>`).join('');root.querySelectorAll('input').forEach(input=>input.addEventListener('change',()=>{state.groups=GROUPS.filter(g=>root.querySelector(`input[value="${g}"]`).checked);update();}));}
function renderComposition(){const total=result.metrics.road_km;$('composition').innerHTML=GROUPS.filter(g=>state.groups.includes(g)).map(g=>{const length=result.group_km[g],percent=total?length/total*100:0;return`<div class="composition-row"><div class="label-row"><span><i class="dot" style="background:${GROUP_COLORS[g]}"></i>${esc(t(g))}</span><strong>${nf(percent)}%</strong></div><div class="track"><span style="width:${percent}%;background:${GROUP_COLORS[g]}"></span></div></div>`;}).join('')||`<p class="micro">${esc(t('noGroupsHelp'))}</p>`;}
function renderHistogram(){const values=result.histogram_area_km2,max=Math.max(...values,.001);$('histogram').innerHTML=`<div class="histogram-bars">${values.map((v,i)=>`<div class="hist-col"><span class="hist-value">${nf(v)}</span><span class="hist-bar" style="height:${Math.max(1,v/max*78)}px;background:${COLORS[i]}"></span></div>`).join('')}</div><div class="hist-labels">${['0–5','5–10','10–15','15–20','20+'].map(s=>`<span>${s}</span>`).join('')}</div>`;}
function renderRanking(){const top=result.top_cells.filter(c=>c.road_km>0).slice(0,5);$('rankings').innerHTML=top.map((c,i)=>`<button class="rank-row" data-cell="${c.id}"><span>${String(i+1).padStart(2,'0')}<span style="opacity:.35;padding:0 8px">/</span><bdi>${c.id}</bdi></span><span>${nf(c.road_km,2)}</span><span class="rank-density">${nf(c.density,2)}</span></button>`).join('')||`<p class="micro" style="padding:18px 5px">${esc(t('emptyRanking'))}</p>`;$('rankings').querySelectorAll('button').forEach(b=>b.onclick=()=>selectCell(b.dataset.cell,true));}
function selected(){return state.selected?resultLookup.get(state.selected):null;}

function renderInspector() {
  const cell = selected();
  $('cellInspector').dataset.empty = String(!cell);
  for (const id of ['detailCellBtn', 'pinA', 'pinB', 'clearSelection']) $(id).disabled = !cell;
  $('cellTag').textContent = cell?.id ?? '—';
  $('mobileCellId').textContent = cell ? ' · ' + cell.id : '';
  $('showInspector').hidden = !cell;
  $('inspectHelp').textContent = cell ? t('cellSelected') : t('noSelection');
  $('selectedDensity').textContent = cell ? nf(cell.density, 2) : '—';
  $('selectedRoad').textContent = cell ? nf(cell.road_km, 3) + ' km' : '—';
  $('selectedArea').textContent = cell ? nf(cell.area_km2, 4) + ' km²' : '—';
  $('cellCoverage').classList.toggle('hidden', !cell);
  $('coverageValue').textContent = cell ? nf(cell.coverage * 100, 1) + '%' : '';
  $('edgeNote').classList.toggle('hidden', !cell || cell.coverage >= .999);
  $('cellClassBars').innerHTML = cell ? GROUPS.filter(g => state.groups.includes(g)).map(g => {
    const km = cell.lengths[g];
    const percent = cell.road_km ? km / cell.road_km * 100 : 0;
    return '<div class="cell-bar"><div class="label-row"><span>' + esc(t(g)) + '</span><span>' +
      nf(km, 2) + ' km</span></div><div class="track"><span style="width:' +
      percent + '%;background:' + GROUP_COLORS[g] + '"></span></div></div>';
  }).join('') : '';
  renderStreetInventory(cell);
}

function renderStreetInventory(cell) {
  const root = $('streetInventory');
  root.replaceChildren();
  const raw = cell && map.cellIds.get(cell.id);
  if (!raw || state.groups.length === 0) return;
  const area = state.area, grid = state.grid, groups = [...state.groups], lang = state.lang;
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  const body = document.createElement('div');
  summary.textContent = t('sourceRoads');
  details.append(summary, body);
  root.append(details);
  let loaded = false;
  details.addEventListener('toggle', async () => {
    if (!details.open || loaded) return;
    body.textContent = t('loadingDetail');
    try {
      const [counts, picks] = await loadCellInventory(atlas, area, grid, raw);
      const indexes = groups.map(group => GROUPS.indexOf(group));
      const count = indexes.reduce((total, i) => total + counts[i], 0);
      const roads = indexes.flatMap(i => picks[i]).slice(0, 12);
      if (!details.isConnected) return;
      loaded = true;
      summary.textContent = t('sourceRoads') + ' · ' + count;
      body.innerHTML = '<p class="micro">' + esc(t('sourceRoadsHelp')) + '</p><ul>' +
        roads.map(([way, category, en, ckb]) =>
          '<li><a href="https://www.openstreetmap.org/way/' + esc(way) + '" target="_blank" rel="noreferrer">' +
          esc((lang === 'ckb' ? ckb : en) || t('unnamedRoad')) + '</a><small><bdi>OSM ' +
          esc(way) + ' · ' + esc(category) + '</bdi></small></li>').join('') + '</ul>' +
        (count > 12 ? '<p class="micro">' + esc(t('firstRoads')) + '</p>' : '');
    } catch {
      if (details.isConnected) body.textContent = t('roadInventoryError');
    }
  });
}

function renderComparison(){
 const cells=result.cells;
 for(let i=0;i<2;i++){
  const id=state.pins[i],c=id?resultLookup.get(id):null,letter=i?'B':'A',select=$('cell'+letter+'Select');
  // Rebuild after area/grid changes, not on each selection; retain a reliable native picker.
  const signature=state.area+'-'+state.grid;
  if(select.dataset.signature!==signature){select.replaceChildren(new Option(t('chooseCell'),''),...cells.map(cell=>new Option(cell.id,cell.id)));select.dataset.signature=signature;}
  select.options[0].text=t('chooseCell');select.value=id||'';
  $('compare'+letter).innerHTML=`<span class="letter">${letter}</span>${c?`<b>${nf(c.density,2)}</b><small>km/km² · <bdi>${c.id}</bdi></small><small>${nf(c.road_km,3)} km · ${nf(c.area_km2,4)} km²</small>`:`<small>${esc(t('emptyCell'))}</small>`}`;
  $('pick'+letter).classList.toggle('armed',state.pinMode===i);
 }
 const comparison=compareCells(cells,...state.pins);let message=t('compareEmpty');
 if(comparison){const{a,b,same,difference,percent}=comparison;
  if(same)message=t('sameCell');
  else if(Math.abs(difference)<1e-10)message=t('equalDensity');
  else if(percent===null)message=t('compareZero');
  else message=t('compareResult',{value:nf(Math.abs(percent)),direction:t(percent>0?'higher':'lower')});
  if(!same)message+=' '+t('absoluteDifference',{value:nf(difference,3)});
 }
 $('comparisonText').textContent=message;
 updateMapInstructions();
}

function updateMapInstructions() {
  const message = state.pinMode !== null
    ? t('pickMapHelp', { letter: state.pinMode ? 'B' : 'A' })
    : t(map.touchActive ? 'mapMoving' : map.touch.matches ? 'mapInstructionTouch' : 'mapInstruction');
  $('mapInstructionText').textContent = message;
  $('moveMap').textContent = t(map.touchActive ? 'doneMoving' : 'moveMap');
  $('moveMap').setAttribute('aria-pressed', String(map.touchActive));
}

function selectCell(id, zoom = false) {
  if (state.loading || !resultLookup.has(id)) return;
  state.selected = id;
  if (zoom) map.focusCell(id);
  if (state.pinMode !== null) {
    state.pins[state.pinMode] = id;
    state.pinMode = null;
    renderComparison();
    toast(t('pinned'));
  }
  renderInspector();
  renderDesk();
  map.invalidate(false);
}

function pin(index) {
  if (!state.selected) return;
  state.pins[index] = state.selected;
  state.pinMode = null;
  renderComparison();
  map.invalidate(false);
  $('comparisonText').scrollIntoView({ block: 'center' });
  toast(t('pinned'));
}

const allGrids = area => Promise.all([250, 500, 1000].map(size => loadGrid(atlas, area, size)));
async function renderDesk() {
  if (!atlas || !result) return;
  const token = ++researchToken;
  if (state.researchTab === 'sensitivity') {
    try {
      await allGrids(state.area);
    } catch {
      if (token === researchToken) $('researchContent').textContent = t('loadGridError');
      return;
    }
    if (token !== researchToken) return;
  }
  renderResearch({ root: $('researchContent'), tabs: $('researchTabs'), atlas, result, state, t, nf,
    esc, selected: selected(), analyze, onTab: key => { state.researchTab = key; renderDesk(); } });
}

function saveFile(name,data,type){const blob=data instanceof Blob?data:new Blob([data],{type});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
function csvExport(){const headers=state.lang==='ckb'?['خانە','ڕووبەر km²','درێژیی ڕێگا km','چڕی km/km²','بەشی خانە','سەرەکی km','لاوەکی km','گەڕەک km','خزمەتگوزاری km','ناوچەی توێژینەوە','جۆری سنوور']:['cell_id','area_km2','road_km','density_km_km2','cell_coverage','major_km','secondary_km','local_km','service_km','study_area_id','boundary_kind'];const rows=result.cells.map(c=>[c.id,c.area_km2,c.road_km,c.density,c.coverage,...GROUPS.map(g=>state.groups.includes(g)?c.lengths[g]:0),state.area,atlas.areas[state.area].boundary_info.kind]);const values=[headers,...rows];const csv='\ufeff'+values.map(r=>r.map(v=>typeof v==='number'?v.toFixed(8):'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');saveFile(`erbil_${state.area}_${state.grid}m_${state.lang}.csv`,csv,'text/csv;charset=utf-8');toast(t('exported'));}
async function imageExport(){
 if (!result) return;
  await document.fonts.ready;map.paintNow();const {size,view}=map;const W=Math.max(900,size.w),ratio=W/size.w,mapH=size.h*ratio,top=152,bottom=168,H=top+mapH+bottom,dpr=2;
 const out=document.createElement('canvas');out.width=Math.round(W*dpr);out.height=Math.round(H*dpr);const c=out.getContext('2d');c.scale(dpr,dpr);
 c.fillStyle='#f7f8f2';c.fillRect(0,0,W,H);const rtl=state.lang==='ckb',x=rtl?W-28:28;
 function text(value,y,font=14,color='#365640'){c.font=rtl?`${font}px NotoArabic`:`${font}px Segoe UI`;c.direction=rtl?'rtl':'ltr';c.textAlign=rtl?'right':'left';c.fillStyle=color;c.fillText(value,x,y);}
 function wrap(value,y,maxWidth,font=13){c.font=rtl?`${font}px NotoArabic`:`${font}px Segoe UI`;let line='';for(const word of value.split(' ')){if(c.measureText(line+' '+word).width>maxWidth&&line){text(line,y,font);line=word;y+=24;}else line+=(line?' ':'')+word;}if(line){text(line,y,font);y+=24;}return y;}
 text(t('mapExport'),34,24);text(atlas.areas[state.area].name[state.lang],65,17);c.font='13px Segoe UI';c.direction='ltr';c.textAlign=rtl?'right':'left';c.fillStyle='#365640';c.fillText(`${state.grid} m · ${atlas.meta.osm_timestamp.slice(0,10)} UTC · EPSG:32638`,x,91);
 wrap(t('selectedGroups')+': '+(state.groups.map(g=>t(g)).join(' · ')||t('noTypes')),117,W-56,13);
 c.drawImage(canvas,0,top,W,mapH);c.drawImage(map.overlay,0,top,W,mapH);const ly=top+mapH+31;c.direction='ltr';c.textAlign='left';c.font='13px Segoe UI';
 if(state.density){text(t('densityLegend'),ly,14);c.direction='ltr';c.textAlign='left';c.font='13px Segoe UI';MAP_DENSITY_LABELS.forEach((v,i)=>{const sx=28+i*72;c.fillStyle=MAP_DENSITY_STOPS[i];c.fillRect(sx,ly+16,69,14);c.fillStyle='#365640';c.fillText(v,sx,ly+50);});}
 else{const groups=GROUPS.filter(g=>state.groups.includes(g));text(t('roadCategories'),ly,14);groups.forEach((g,i)=>{const sx=28+i*205;c.strokeStyle=GROUP_COLORS[g];c.lineWidth=5;c.beginPath();c.moveTo(sx,ly+25);c.lineTo(sx+35,ly+25);c.stroke();c.fillStyle='#365640';c.font=rtl?'12px NotoArabic':'12px Segoe UI';c.direction=rtl?'rtl':'ltr';c.textAlign=rtl?'right':'left';c.fillText(t(g),rtl?sx+190:sx+43,ly+30);});}
 const maxDistance=125/(view.scale*ratio),steps=[50,100,200,500,1000,2000,5000,10000],distance=steps.filter(v=>v<=maxDistance).pop()||50,scaleWidth=distance*view.scale*ratio,sx=W-35-scaleWidth,sy=ly+39;c.strokeStyle='#365640';c.lineWidth=2;c.beginPath();c.moveTo(sx,sy-5);c.lineTo(sx,sy);c.lineTo(sx+scaleWidth,sy);c.lineTo(sx+scaleWidth,sy-5);c.stroke();c.font='13px Segoe UI';c.fillStyle='#365640';c.direction='ltr';c.textAlign='center';c.fillText(distance>=1000?distance/1000+' km':distance+' m',sx+scaleWidth/2,sy-10);
 c.direction='ltr';c.textAlign='center';c.fillStyle='#ffffff';c.font='bold 17px Segoe UI';c.fillText('N',W-30,top+28);c.beginPath();c.moveTo(W-30,top+34);c.lineTo(W-36,top+49);c.lineTo(W-24,top+49);c.closePath();c.fill();
 text(`L = ${nf(result.metrics.road_km,3)} km · A = ${nf(result.metrics.area_km2,3)} km² · D = ${nf(result.metrics.density,3)} km/km²`,H-48,12);
 text('Lezan Fakhir · Ali Abdulwahid · Salahaddin University–Erbil',H-30,11,'#52694e');
  if(atlas.areas[state.area].boundary_info?.kind==='modeled')text(t('modeledClosureLegend'),H-68,12,'#84442d');
  text(t('mapExportFooter'),H-12,10,'#52694e');
 out.toBlob(blob=>{if(!blob)return;saveFile(`Erbil_${state.density?'Density':'Roads'}_${state.area}_${state.grid}m_${state.lang}.png`,blob);toast(t('exported'));},'image/png');
}

function dialog(title,html){$('dialogTitle').textContent=title;$('dialogBody').innerHTML=html;$('infoDialog').showModal();}
function sources(){state.researchTab='sources';renderDesk();$('researchDesk').scrollIntoView({behavior:'smooth'});}
function downloads(){const links=[['referencesFile','referencesFileSub','downloads/references.json'],['arcFile','arcFileSub','downloads/ring150_mapped_arc.geojson'],['modeledArcFile','modeledArcFileSub','downloads/ring150_modeled_closure.geojson'],['roadsFile','roadsFileSub','downloads/erbil_roads.geojson'],...['250','500','1000'].map(s=>['gridFile','gridFileSub',`downloads/${state.area}_density_${s}m.geojson`,s+' m']),['boundaryFile','boundaryFileSub',`downloads/${state.area}_boundary.geojson`],['classFile','classFileSub','downloads/road_class_summary.csv'],['metadataFile','metadataFileSub','downloads/metadata.json']];dialog(t('downloadTitle'),`<p>${esc(t('downloadHint'))}</p><div class="download-list">${links.map(([label,sub,url,suffix])=>`<a href="${url}" download><span>${esc(t(label))}${suffix?' · '+suffix:''}<small>${esc(t(sub))}</small></span><span>↓</span></a>`).join('')}</div>`);}


let thresholdFrame;
$('areaSelect').onchange = event => { clearRingFocus(); changeStudy(event.target.value, state.grid); };
document.querySelectorAll('[data-grid]').forEach(button => {
  button.onclick = () => { if (state.grid !== Number(button.dataset.grid) || !result) { ringRequest++; changeStudy(state.area, button.dataset.grid); } };
});
for (const [id, mode] of [['ringInteriors', 'interiors'], ['ringBelts', 'belts']]) {
  $(id).onclick = () => {
    if (state.ringMode === mode) return;
    state.ringMode = mode;
    clearRingFocus();
    $('ringMessage').textContent = '';
    renderRings();
  };
}
$('ringRows').onclick = event => {
  const button = event.target.closest('button[data-ring]');
  if (button && atlas) outlineRing(button.dataset.ring);
};
$('ringClear').onclick = () => { clearRingFocus(); $('studyMapTitle').focus(); };
$('ringDownload').onclick = () => {
  const rows = comparisonRows(atlas.areas, state.groups, state.ringMode);
  saveFile(`erbil_ring_${state.ringMode}.csv`, comparisonCsv(rows, state.groups, state.ringMode, atlas.meta), 'text/csv;charset=utf-8');
  toast(t('exported'));
};
$('allGroups').onclick = () => { if (!result) return; state.groups = [...GROUPS]; renderGroups(); update(); };
$('threshold').oninput = event => {
  state.threshold = Number(event.target.value);
  $('thresholdValue').textContent = state.threshold + ' km/km²';
  if (thresholdFrame) return;
  thresholdFrame = requestAnimationFrame(() => { thresholdFrame = null; update(); });
};
for (const [id, key] of [['roadsToggle', 'roads'], ['gridToggle', 'edges'], ['labelsToggle', 'labels']]) {
  $(id).onchange = event => { state[key] = event.target.checked; map.invalidate(); };
}
$('roadWidth').oninput = event => { state.roadWidth = Number(event.target.value); map.invalidate(); };
$('densityTab').onclick = () => { state.density = true; render(); };
$('roadsTab').onclick = () => { state.density = false; render(); };
$('fitBtn').onclick = () => map.fit();
$('zoomIn').onclick = () => map.zoom(1.32);
$('zoomOut').onclick = () => map.zoom(1 / 1.32);
$('moveMap').onclick = () => map.setTouchActive(!map.touchActive);
map.touch.addEventListener('change', updateMapInstructions);
$('showInspector').onclick = () => $('inspectTitle').focus({ preventScroll: true });
$('clearSelection').onclick = () => {
  state.selected = null;
  renderInspector();
  renderDesk();
  map.invalidate(false);
};
$('pinA').onclick = () => pin(0);
$('pinB').onclick = () => pin(1);
$('resetCompare').onclick = () => {
  state.pins = [null, null];
  state.pinMode = null;
  renderComparison();
  map.invalidate(false);
};
for (let i = 0; i < 2; i++) {
  const letter = i ? 'B' : 'A';
  $('cell' + letter + 'Select').onchange = event => {
    state.pins[i] = event.target.value || null;
    state.pinMode = null;
    renderComparison();
    map.invalidate(false);
  };
  $('pick' + letter).onclick = () => {
    state.pinMode = state.pinMode === i ? null : i;
    renderComparison();
    $('mapWrap').scrollIntoView({ block: 'center' });
  };
}
$('csvBtn').onclick = () => { if (result) csvExport(); };
$('imageBtn').onclick = imageExport;
$('imageBtn').disabled = true;
$('reportBtn').onclick = () => { if (result) window.print(); };
$('sourceBtn').onclick = sources;
$('downloadNav').onclick = downloads;
$('closeDialog').onclick = () => $('infoDialog').close();
$('infoDialog').addEventListener('click', event => { if (event.target === $('infoDialog')) $('infoDialog').close(); });
$('openLayers').onclick = () => {
  const panel = $('layerPanel');
  panel.hidden = !panel.hidden;
  $('openLayers').setAttribute('aria-expanded', String(!panel.hidden));
};
$('notesBtn').onclick = async () => {
  if (!result) return;
  const area = state.area;
  try {
    await allGrids(area);
    if (area === state.area) exportResearchNotes({ atlas, result, state, selected: selected(), t, nf, saveFile });
  } catch {
    toast(t('loadGridError'));
  }
};
$('retryMap').onclick = () => retry?.();

$('detailCellBtn').onclick = () => {
  if (!state.selected || !result) return;
  const query = new URLSearchParams({ area: state.area, grid: state.grid, cell: state.selected, groups: state.groups.join(',') });
  location.assign('detailed.html?' + query);
};

async function init() {
  showMapProgress('loadingDetail');
  try {
    const healthCheck = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname) ? localEngine() : null;
    atlas = await loadCatalog();
    const health = await healthCheck;
    const preset = studyLink(location.search, atlas, GROUPS);
    const pendingArea = preset.area ?? (atlas.areas[health?.config?.default_area] ? health.config.default_area : 'erbil');
    const grid = preset.grid ?? ([250, 500, 1000].includes(health?.config?.default_grid_m) ? health.config.default_grid_m : 500);
    const threshold = Number(health?.config?.high_density_threshold ?? 20);
    state.threshold = threshold;
    state.area = pendingArea;
    state.ringMode = preset.compare ?? 'interiors';
    if (preset.groups) state.groups = preset.groups;
    state.density = !preset.roadView;
    $('archiveNotice').hidden = !preset.archived;
    $('threshold').value = threshold;
    renderAreaOptions();
    map.setCatalog(atlas);
    if (await changeStudy(pendingArea, grid) && preset.cell) selectCell(preset.cell, true);
  } catch (error) {
    showMapProgress('loadGridError', init);
    console.error(error);
  }
}

document.querySelector('.legend-colors').replaceChildren(...MAP_DENSITY_STOPS.map(tone => {
  const swatch = document.createElement('span');
  swatch.style.setProperty('--density-tone', tone);
  return swatch;
}));
document.querySelector('.legend-labels').replaceChildren(...MAP_DENSITY_LABELS.map(label => {
  const el = document.createElement('span');
  el.textContent = label;
  return el;
}));
installWelcome({ onLanguage: setLang });
setLang(state.lang, false);
init();
