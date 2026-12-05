import{TEXT}from'./i18n.js';
import{DETAIL_TEXT}from'./detail_i18n.js';
import{GROUPS,GROUP_COLORS,pointInGeometry}from'./engine.js';
import{DetailMap,shapeGeometry,geometryBounds,areaOf,roadDisplayName,HEAT_STOPS,heatColor,exportMapPNG}from'./detail_map.js';
import { loadCatalog, loadGrid, localEngine } from './map_layers.js';
import { UI_TEXT, installWelcome, readLanguage, rememberLanguage, translateUI } from './research_ui.js';

const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=(n,d=2)=>Number(n).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const state={lang:readLanguage(),groups:[...GROUPS],selection:null,geometry:null,report:null,tool:'pan',page:0,sort:'length',descending:true,api:false,busy:false,presetReady:false,engine:'checking'};
let atlas,drawMap,maps={},requestController=null,requestId=0,presetToken=0;
const t=k=>UI_TEXT[state.lang]?.[k]??DETAIL_TEXT[state.lang]?.[k]??TEXT[state.lang]?.[k]??DETAIL_TEXT.en[k]??TEXT.en[k]??k;
function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').classList.remove('visible'),3500);}
function status(text='',error=false){$('pageStatus').textContent=text;$('pageStatus').classList.toggle('error',error);}
function saveFile(name,data,type='application/octet-stream'){const blob=data instanceof Blob?data:new Blob([data],{type}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}

function describeEngine() {
  const ready = state.engine === 'ready';
  const checking = state.engine === 'checking';
  $('engineMessage').textContent = ready ? t('connectedEngine') : checking ? t('checkingEngine') : '';
  $('engineNotice').hidden = !ready && !checking;
  $('engineHelp').hidden = ready || checking;
  $('detailIntroText').hidden = !ready;
}

function translate() {
  translateUI(state.lang, t);
  document.title = t('detailed') + ' · ' + t('brand');
  document.querySelectorAll('[data-placeholder]').forEach(el => { el.placeholder = t(el.dataset.placeholder); });
  describeEngine();
  if (!atlas) return;
  renderGroups();
  renderPresets();
  updateSelectionText();
  if (drawMap) {
    drawMap.lang = state.lang;
    updateToolHint();
    drawMap.invalidate();
  }
  if (state.report) renderReport();
}

function setLang(lang) {
  state.lang = lang;
  rememberLanguage(lang);
  translate();
  document.fonts?.load('12px NotoArabic').then(() => {
    drawMap?.invalidate();
    for (const map of Object.values(maps)) map.invalidate();
  });
}

function renderGroups() {
  const root = $('detailGroups');
  root.innerHTML = GROUPS.map(g => '<label class="group-row"><input type="checkbox" value="' + g + '"' +
    (state.groups.includes(g) ? ' checked' : '') + '><span class="group-swatch" style="background:' + GROUP_COLORS[g] +
    '"></span><span class="group-name">' + esc(t(g)) + '</span></label>').join('');
  root.querySelectorAll('input').forEach(input => {
    input.onchange = () => {
      state.groups = GROUPS.filter(g => root.querySelector('[value="' + g + '"]').checked);
      drawMap.groups = state.groups;
      drawMap.invalidate();
      persistSelection();
      markStale(t('runSettingsChanged'));
    };
  });
}

function renderPresets() {
  const zone = $('presetZone'), previous = zone.value;
  zone.replaceChildren();
  for (const [key, a] of Object.entries(atlas.areas)) zone.add(new Option(a.name[state.lang] || a.name.en, key));
  zone.value = atlas.areas[previous] ? previous : 'erbil';
  const filter = $('tableGroup'), value = filter.value || 'all';
  filter.replaceChildren(new Option(t('allCategories'), 'all'));
  for (const g of GROUPS) filter.add(new Option(t(g), g));
  filter.value = value;
}

async function renderCellOptions(preferred = null) {
  const token = ++presetToken;
  const area = $('presetZone').value, grid = Number($('presetGrid').value);
  const select = $('presetCell');
  state.presetReady = false;
  for (const id of ['presetCell', 'loadCell', 'quickCell']) $(id).disabled = true;
  drawMap.reference = null;
  select.replaceChildren(new Option(t('pickGridLoading'), ''));
  try {
    const cells = await loadGrid(atlas, area, grid);
    if (token !== presetToken) return;
    select.replaceChildren(...cells.map(cell => new Option(cell.id, cell.id)));
    const central = cells.find(c => pointInGeometry(atlas.landmarks[0].xy, c.geometry));
    select.value = cells.some(c => c.id === preferred) ? preferred : (central?.id || cells[0].id);
    drawMap.setCellGrid(cells, atlas.areas[area], grid);
    state.presetReady = true;
  } catch (error) {
    if (token !== presetToken) return;
    status(t('loadGridError'), true);
    console.error(error);
  } finally {
    if (token === presetToken) {
      for (const id of ['presetCell', 'loadCell', 'quickCell']) $(id).disabled = !state.presetReady;
    }
  }
}


function updateToolHint() {
  const panning = state.tool === 'pan';
  $('toolHint').textContent = t(panning && drawMap.touchActive ? 'mapMoving' : state.tool + 'Hint');
  $('moveDetailMap').textContent = t(drawMap.touchActive ? 'doneMoving' : 'moveMap');
  $('moveDetailMap').setAttribute('aria-pressed', String(drawMap.touchActive));
  $('moveDetailMap').hidden = !panning;
  document.querySelectorAll('[data-tool]').forEach(button => {
    const active = button.dataset.tool === state.tool;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  $('finishShape').disabled = state.tool !== 'polygon' || drawMap.draft.length < 3;
  $('undoShape').disabled = panning || state.tool === 'cell';
}

function setTool(tool) {
  if (!drawMap) return;
  state.tool = tool;
  drawMap.setTool(tool);
  if (tool === 'cell') {
    $('presetDetails').open = true;
    if (!state.presetReady) renderCellOptions();
    drawMap.fitBounds(atlas.areas[$('presetZone').value].bounds);
  }
  updateToolHint();
}

function clearMaps() {
  for (const map of Object.values(maps)) map.destroy();
  maps = {};
}

function markStale(message = '') {
  if (state.busy) {
    requestId++;
    requestController?.abort();
    state.busy = false;
    $('analysisBusy').classList.add('hidden');
  }
  if (state.report) {
    state.report = null;
    $('detailReport').classList.add('hidden');
    $('jumpResults').hidden = true;
    clearMaps();
  }
  if (message) status(message);
  updateSelectionText();
}

function onDraft() {
  markStale();
  $('shapeStatus').textContent = t(state.tool === 'polygon' ? 'finishFirst' : state.tool + 'Hint');
  updateToolHint();
}

function selectionLabel(s = state.selection) {
  if (!s) return t('selectionNone');
  if (s.kind === 'cell') return t('selectionCell') + ' · ' + s.grid + ' m · ' + (s.id || s.cell_id);
  if (s.kind === 'study') return atlas.areas[s.area]?.name[state.lang] || t('selectionStudy');
  return t('selection' + s.kind[0].toUpperCase() + s.kind.slice(1));
}

function updateSelectionText() {
  const s = state.selection;
  $('shapeStatus').textContent = s ? t('readySelection') : t('noSelection');
  $('selectionSummary').textContent = s ? selectionLabel() : '';
  $('previewMeasure').textContent = state.geometry ? t('previewArea') + ' · ' + nf(areaOf(state.geometry) / 1e6, 5) + ' km²' : '';
  $('circleSettings').classList.toggle('hidden', s?.kind !== 'circle');
  if (s?.kind === 'circle' && document.activeElement !== $('circleRadius')) {
    $('circleRadius').value = Math.round(s.radius_m * 1000) / 1000;
  }
  for (const id of ['analyzeBtn', 'analyzeTopBtn']) {
    $(id).disabled = !s || !state.api || state.busy || Boolean(drawMap?.hasDraft());
    $(id).setAttribute('aria-describedby', state.api ? 'shapeStatus' : 'engineMessage');
  }
}

function persistSelection() {
  try {
    if (!state.selection) localStorage.removeItem('erbil-custom-selection');
    else localStorage.setItem('erbil-custom-selection', JSON.stringify({ selection: state.selection,
      name: $('selectionName').value, groups: state.groups, grid_m: $('detailGrid').value,
      radius_m: Number($('windowRadius').value), source: atlas.meta.raw_sha256, boundary: atlas.meta.boundary_set_sha256 }));
  } catch { /* Storage is optional; the current selection remains usable. */ }
}

function setSelection(selection, geometry, { fit = false } = {}) {
  state.selection = selection;
  state.geometry = geometry;
  drawMap.selectionKind = selection?.kind;
  drawMap.setShape(geometry);
  markStale();
  status();
  if (fit && geometry) drawMap.fitShape();
  updateToolHint();
  persistSelection();
}

function useCell() {
  if (!state.presetReady) return;
  const selection = { kind: 'cell', area: $('presetZone').value, grid: Number($('presetGrid').value), id: $('presetCell').value };
  const geometry = shapeGeometry(selection, atlas);
  if (geometry) setSelection(selection, geometry, { fit: true });
}
function errorText(code){if(code?.startsWith('invalid_polygon'))return t('invalidPolygon');if(code?.startsWith('too_many_cells'))return t('tooManyCells');if(code==='outside_coverage')return t('outsideCoverage');if(code==='selection_too_small')return t('smallSelection');if(code==='gis_dependencies_missing')return t('engineMissing');if(code?.includes('radius'))return t('radiusInvalid');return t('genericAnalysisError')+(code?' ('+code+')':'');}

const analysisURL = new URL('./api/detail', import.meta.url);
const exportURL = new URL('./api/detail/export', import.meta.url);

async function runAnalysis({ scroll = true } = {}) {
  if (!state.selection) return toast(t('noSelection'));
  if (!state.api || state.busy) return;
  if (drawMap.hasDraft()) return toast(t('finishFirst'));
  if (state.selection.kind === 'circle') {
    const radius = Number($('circleRadius').value);
    if (!Number.isFinite(radius) || radius < 1 || radius > 20000) return toast(t('radiusInvalid'));
    if (radius !== state.selection.radius_m) {
      const selection = { ...state.selection, radius_m: radius };
      setSelection(selection, shapeGeometry(selection, atlas));
    }
  }
  const windowRadius = Number($('windowRadius').value);
  if (!Number.isFinite(windowRadius) || windowRadius < 25 || windowRadius > 2000) return toast(t('radiusInvalid'));
  const token = ++requestId;
  requestController = new AbortController();
  persistSelection();
  state.busy = true;
  updateSelectionText();
  $('analysisBusy').classList.remove('hidden');
  status();
  try {
    const grid = $('detailGrid').value;
    const payload = { selection: state.selection, groups: state.groups, grid_m: grid === 'auto' ? grid : Number(grid),
      radius_m: windowRadius, name: $('selectionName').value.trim() };
    const response = await fetch(analysisURL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: requestController.signal
    });
    if (!response.headers.get('content-type')?.includes('json')) throw new TypeError('API response is not JSON');
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'unknown');
    if (token !== requestId) return;
    state.report = data;
    state.page = 0;
    renderReport();
    status();
    if (scroll && !$('welcomeScreen').open) $('detailReport').scrollIntoView({ block: 'start' });
  } catch (error) {
    if (token === requestId && error.name !== 'AbortError') {
      const message = error instanceof TypeError ? t('networkError') : errorText(error.message);
      status(message, true);
      toast(message);
    }
  } finally {
    if (token === requestId) {
      state.busy = false;
      $('analysisBusy').classList.add('hidden');
      updateSelectionText();
    }
  }
}

function table(heads, rows, labels = heads) {
  return '<table class="detail-table" role="table"><thead role="rowgroup"><tr role="row">' +
    heads.map(h => '<th scope="col" role="columnheader">' + h + '</th>').join('') +
    '</tr></thead><tbody role="rowgroup">' + rows.map(row => '<tr role="row">' +
      row.map((c, i) => '<td role="cell" data-label="' + esc(labels[i]) + '"' + (typeof c === 'object' ? ' class="' + c.class + '"' : '') +
        '>' + (typeof c === 'object' ? c.text : c) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
}
const num=(value,d=3,unit='')=>({text:nf(value,d)+(unit?' '+unit:''),class:'number'});
function stat(label,value,unit='',featured=false,sub=''){return `<article class="detail-stat ${featured?'featured':''}"><span>${esc(t(label))}</span><strong>${value}</strong><small>${unit||'&nbsp;'}</small>${sub?`<span>${sub}</span>`:''}</article>`;}
function renderReport(){
 const r=state.report;if(!r)return;const m=r.metrics;
 $('detailReport').classList.remove('hidden');$('jumpResults').hidden=false;$('reportTitle').textContent=r.name||selectionLabel();$('reportSubtitle').textContent=`${selectionLabel()} · \u2066grid = ${r.settings.grid_m} m · r = ${r.settings.radius_m} m · OSM ${r.source.osm_timestamp.slice(0,10)}\u2069`;
 $('reportBoundaryNote').hidden = !r.boundary_provenance?.uses_modeled_boundary;
 $('coverageBanner').classList.toggle('partial',m.coverage_percent<99.999);$('coverageBanner').innerHTML=`<strong><bdi>${nf(m.coverage_percent,3)}%</bdi> ${esc(t('coverage'))}</strong> ${esc(t(m.coverage_percent<99.999?'coverageWarning':'coverageComplete'))} <span class="numeric-bdi">${nf(m.requested_area_km2,5)} → ${nf(m.area_km2,5)} km²</span>`;
 $('detailStats').innerHTML=stat('roadLength',nf(m.road_km,3),'km')+stat('roadDensity',nf(m.density,3),'km/km²',true)+stat('selectedArea',nf(m.area_km2,5),'km²')+stat('wayCount',nf(m.way_count,0))+stat('entryCount',nf(m.entry_count,0))+stat('clippedParts',nf(m.part_count,0),'',false,`${esc(t('boundaryLength'))}: <bdi>${nf(m.perimeter_km,3)} km</bdi>`);
 $('categoryTable').innerHTML=table([t('group'),t('length')+' km',t('ways'),t('entries'),t('share'),t('density')+' km/km²'],r.categories.map(g=>[`<span class="category-mark" style="background:${GROUP_COLORS[g.group]}"></span>${esc(t(g.group))}`,num(g.length_km),num(g.way_count,0),num(g.entry_count,0),num(g.share_percent,1,'%'),num(g.density)]));
 renderComposition();renderMaps();renderCharts();renderInventory();renderAttributes();renderCalculations();renderContext();
 $('detailReferences').innerHTML=r.references.map(ref=>`<div class="detail-reference"><bdi>[${esc(ref.id)}]</bdi> ${esc(ref.title)}<br><a href="${esc(ref.url)}" target="_blank" rel="noreferrer">${esc(ref.url)} ↗</a></div>`).join('');
}
function renderComposition(){const r=state.report,total=r.metrics.road_km,circumference=2*Math.PI*72;let offset=0;const segments=r.categories.map(g=>{const len=total?g.length_km/total*circumference:0;const s=`<circle cx="100" cy="100" r="72" fill="none" stroke="${GROUP_COLORS[g.group]}" stroke-width="25" stroke-dasharray="${len} ${circumference-len}" stroke-dashoffset="${-offset}" transform="rotate(-90 100 100)"><title>${esc(t(g.group))}: ${nf(g.length_km)} km</title></circle>`;offset+=len;return s;}).join('');$('detailComposition').innerHTML=`<div class="composition-layout"><div class="composition-donut"><svg viewBox="0 0 200 200" role="img" aria-label="${esc(t('compositionChart'))}"><circle cx="100" cy="100" r="72" fill="none" stroke="#345361" stroke-width="25"/>${segments}<text x="100" y="98" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="21" fill="#eff5e8">${nf(total,1)}</text><text x="100" y="121" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="12" fill="#bdd5ca">km</text></svg></div><div class="composition-legend">${r.categories.map(g=>`<div><span class="category-mark" style="background:${GROUP_COLORS[g.group]}"></span>${esc(t(g.group))}<strong><bdi>${nf(g.share_percent,1)}% · ${nf(g.length_km,3)} km</bdi></strong></div>`).join('')}</div></div>`;}
function heatMax(){const values=state.report.cells.flatMap(c=>[c.density,c.neighborhood_density]).sort((a,b)=>a-b);if(!values.length)return 1;return Math.max(.001,$('heatScale').value==='p95'?values[Math.floor((values.length-1)*.95)]:values.at(-1));}
function legendHtml(mode,max){if(['network','dominant'].includes(mode))return `<div class="categorical-legend">${GROUPS.filter(g=>state.report.settings.groups.includes(g)).map(g=>`<span><i style="background:${GROUP_COLORS[g]}"></i>${esc(t(g))}</span>`).join('')||esc(t('noRoads'))}</div>`;return `${esc(t(mode==='window'?'windowLegend':'gridLegend'))} · km/km²<div class="legend-gradient"></div><div class="legend-range"><span>0</span><span>${$('heatScale').value==='p95'?'≥ ':''}${nf(max,3)}</span></div>`;}
function renderMaps(){if(!state.report)return;const max=heatMax();$('capNote').classList.toggle('hidden',$('heatScale').value!=='p95');for(const mode of ['network','grid','window','dominant']){if(!maps[mode])maps[mode]=new DetailMap($(mode+'Map'),{lang:state.lang,getText:t});const map=maps[mode];map.lang=state.lang;map.groups=state.report.settings.groups;map.showRoads=$('heatRoads').checked;map.labels=$('drawLabels').checked;map.setData(state.report,mode,max);$(mode+'Legend').innerHTML=legendHtml(mode,max);}}
function renderCharts(){
 const r=state.report,top=r.entries.slice(0,10),max=top[0]?.length_km||1;$('longestRoads').innerHTML=top.map(row=>`<div class="road-bar-row"><div class="road-bar-label"><span title="${esc(roadDisplayName(row,state.lang,t('unnamed')))}">${esc(roadDisplayName(row,state.lang,t('unnamed')))}</span><b>${nf(row.length_km,3)} km</b></div><div class="road-bar-track"><i style="width:${row.length_km/max*100}%"></i></div></div>`).join('')||`<p>${esc(t('noRoads'))}</p>`;
 const values=r.histogram.area_km2,maxArea=Math.max(...values,.001),labels=['0–5','5–10','10–15','15–20','20–30','30–40','40+'];$('detailHistogram').innerHTML=`<div class="histogram-detail">${values.map((a,i)=>`<div><span>${nf(a,3)}</span><i class="hist-segment" style="height:${Math.max(1,a/maxArea*100)}px;background:${heatColor(i,6)}"></i><span>${labels[i]}</span></div>`).join('')}</div><p class="micro"><bdi>km² · km/km²</bdi></p>`;
 $('densityStats').innerHTML=[['minimum',r.cell_density_stats.min],['median',r.cell_density_stats.median],['maximum',r.cell_density_stats.max],['zeroArea',r.metrics.zero_road_area_km2]].map(([k,v])=>`<div><span>${esc(t(k))}</span><b>${nf(v,3)} ${k==='zeroArea'?'km²':'km/km²'}</b></div>`).join('');
 const data=r.orientation.length_km,maxO=Math.max(...data,.001),cx=150,cy=150,R=112;let rose='';for(let i=0;i<12;i++)for(const opposite of [0,180]){const start=i*15+opposite+1,end=(i+1)*15+opposite-1,rad=R*Math.sqrt(data[i]/maxO),point=a=>[cx+Math.sin(a*Math.PI/180)*rad,cy-Math.cos(a*Math.PI/180)*rad];const a=point(start),b=point(end);rose+=`<path d="M ${cx} ${cy} L ${a[0]} ${a[1]} A ${rad} ${rad} 0 0 1 ${b[0]} ${b[1]} Z" fill="#4b9d7d" stroke="#f2f7ed" stroke-width=".7"><title>${i*15}–${(i+1)*15}°: ${nf(data[i],4)} km</title></path>`;}
 $('orientationChart').innerHTML=`<svg class="orientation-svg" viewBox="0 0 300 300" role="img" aria-label="${esc(t('orientationTitle'))}">${[.25,.5,.75,1].map(f=>`<circle cx="150" cy="150" r="${R*Math.sqrt(f)}" fill="none" stroke="#c6d8bf" stroke-dasharray="3 3"/>`).join('')}${rose}<path d="M150 26V274M26 150H274" stroke="#779776" stroke-width=".7"/><g fill="#3f6446" font-family="Segoe UI,sans-serif" font-size="13" text-anchor="middle"><text x="150" y="18">N</text><text x="150" y="296">S</text><text x="286" y="154">E</text><text x="14" y="154">W</text></g></svg>`;
}
function filteredRows(){if(!state.report)return[];const mode=$('inventoryMode').value,query=$('roadSearch').value.trim().toLocaleLowerCase(),group=$('tableGroup').value;return state.report[mode].filter(row=>(group==='all'||row.group===group)&&(!query||JSON.stringify([row.name,row.names,row.way_id,row.way_ids]).toLocaleLowerCase().includes(query))).sort((a,b)=>{const order=state.sort==='name'?roadDisplayName(a,state.lang).localeCompare(roadDisplayName(b,state.lang),state.lang):(a.length_km-b.length_km);return(state.descending?-order:order)||String(a.way_id||a.entry_id).localeCompare(String(b.way_id||b.entry_id));});}
function renderInventory(){
 const rows=filteredRows(),mode=$('inventoryMode').value,pageSize=20,pages=Math.max(1,Math.ceil(rows.length/pageSize));state.page=Math.min(state.page,pages-1);const page=rows.slice(state.page*pageSize,(state.page+1)*pageSize),sortButton=(k,label)=>`<button data-sort="${k}">${esc(t(label))}${state.sort===k?(state.descending?' ↓':' ↑'):''}</button>`;
 const heads=[sortButton('name','roadName'),t('group'),mode==='ways'?t('highwayClass'):t('ways'),sortButton('length','length')+' km',t('partCount'),t('sourceIds')];if(mode==='ways')heads.push(t('access'),t('surface'),t('speed'),t('lanes'));
 const cells=page.map(row=>{const ids=mode==='ways'?[row.way_id]:row.way_ids,items=[`${esc(roadDisplayName(row,state.lang,t('unnamed')))}${row.name&&roadDisplayName(row,state.lang)!==row.name?`<small>${esc(row.name)}</small>`:''}`,esc(t(row.group)),mode==='ways'?`<bdi>${esc(row.class)}</bdi>`:num(row.way_ids.length,0),num(row.length_km,5),num(row.part_count,0),`<span class="source-ids">${ids.slice(0,3).map(id=>`<a href="https://www.openstreetmap.org/way/${esc(id)}" target="_blank" rel="noreferrer">${esc(id)}</a>`).join(', ')}${ids.length>3?' +'+(ids.length-3):''}</span>`];if(mode==='ways')for(const key of ['access','surface','maxspeed','lanes'])items.push(`<bdi>${esc(row.tags[key]||'—')}</bdi>`);return items;});
 const labels=[t('roadName'),t('group'),mode==='ways'?t('highwayClass'):t('ways'),t('length')+' km',...heads.slice(4)];
 $('inventorySort').value=state.sort+'-'+(state.descending?'desc':'asc');
 $('roadTable').innerHTML=table(heads,cells.length?cells:[[esc(t('noRows')),...heads.slice(1).map(()=> '—')]],labels);$('roadTable').querySelectorAll('[data-sort]').forEach(button=>button.onclick=()=>{if(state.sort===button.dataset.sort)state.descending=!state.descending;else{state.sort=button.dataset.sort;state.descending=state.sort==='length';}state.page=0;renderInventory();});$('tableCount').textContent=`${nf(rows.length,0)} ${t('rows')} · ${t('page')} ${state.page+1} ${t('of')} ${pages}`;$('prevPage').disabled=state.page===0;$('nextPage').disabled=state.page>=pages-1;
}
function renderAttributes(){const r=state.report;$('tagTable').innerHTML=table([t('tag'),t('knownLength')+' km',t('knownPercent'),t('knownWays'),t('tagValues')],Object.entries(r.tag_coverage).map(([tag,v])=>[`<bdi>${esc(tag)}</bdi>`,num(v.known_length_km),num(v.known_length_percent,1,'%'),num(v.known_way_count,0),Object.entries(v.values).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([key,count])=>`<bdi>${esc(key)} (${count})</bdi>`).join(' · ')||'—']));}
function renderCalculations(){const r=state.report,m=r.metrics,cellSum=r.cells.reduce((s,c)=>s+c.road_km,0),areaSum=r.cells.reduce((s,c)=>s+c.area_km2,0),block=(title,formula,comment='')=>`<div class="calculation-block"><h4>${esc(t(title))}</h4><div class="calculation-math">${formula}</div>${comment?`<p>${esc(comment)}</p>`:''}</div>`;
 let areaBlock='';const s=r.selection;
 if(s.kind==='circle')areaBlock=block('shapeAreaFormula',`A_circle = π × ${nf(s.radius_m,3)}² = ${nf(s.analytic_circle_area_m2,3)} m²<br>A_polygon = ${nf(m.requested_area_km2*1e6,3)} m²<br>ε = ${nf(s.polygon_area_relative_error*100,6)}%`,t('circleApprox'));
 else if(['rectangle','square'].includes(s.kind))areaBlock=block('shapeAreaFormula',`A = ${nf(s.width_m,3)} × ${nf(s.height_m,3)} = ${nf(m.requested_area_km2*1e6,3)} m²`);
 else areaBlock=block('shapeAreaFormula',`A_ring = ½ |Σ(EᵢNᵢ₊₁ − Eᵢ₊₁Nᵢ)|<br>A = Σ A_outer − Σ A_hole<br>A_requested = ${nf(m.requested_area_km2*1e6,3)} m²`);
 areaBlock+=block('coverageFormula',`P = S ∩ C<br>A(P) = ${nf(m.area_km2,6)} km²<br>100 × A(P) / A(S) = ${nf(m.coverage_percent,5)}%`);
 $('liveCalculations').innerHTML=areaBlock+block('wholeDensity',`D = L / A<br>${nf(m.road_km,6)} km / ${nf(m.area_km2,6)} km²<br>= ${nf(m.density,6)} km/km²`)+block('weightedDensity',`Σ Lᵢ / Σ Aᵢ = ${nf(cellSum,6)} / ${nf(areaSum,6)}<br>= ${nf(cellSum/areaSum,6)} km/km²`)+block('gridFormula','Dᵢ = L(roads ∩ ROI ∩ cellᵢ) / A(ROI ∩ cellᵢ)')+block('windowFormula',`Dᵣ(x) = L(roads ∩ ROI ∩ Bᵣ(x)) / A(ROI ∩ Bᵣ(x))<br>r = ${r.settings.radius_m} m · grid = ${r.settings.grid_m} m`);
 const q=r.qa,rows=[['lengthBalance',q.length_balance_km.toExponential(3)+' km'],['areaBalance',q.area_balance_km2.toExponential(3)+' km²'],['categoryBalance',q.category_balance_km.toExponential(3)+' km'],['orientationBalance',q.orientation_balance_km.toExponential(3)+' km'],['validGeometry',t('yes')],['projection','EPSG:32638'],['fieldStatus',t('notPerformed')],['analysisId',r.analysis_id],['sourceDate',r.source.osm_timestamp],['fingerprint',r.source.raw_sha256],['softwareVersions',`Shapely ${r.software.shapely} · GEOS ${r.software.GEOS} · pyproj ${r.software.pyproj}`]];$('qaTable').innerHTML=table([t('measure'),t('value')],rows.map(([k,v])=>[esc(t(k)),`<code>${esc(v)}</code>`]));}
function renderContext(){const groups=state.report.settings.groups;const rows=[[esc(state.report.name||selectionLabel()),num(state.report.metrics.area_km2,4),num(state.report.metrics.road_km,3),num(state.report.metrics.density,3)]];for(const a of Object.values(atlas.areas)){const length=groups.reduce((s,g)=>s+a.totals[g],0);rows.push([esc(a.name[state.lang]),num(a.area,4),num(length,3),num(length/a.area,3)]);}$('contextTable').innerHTML=table([t('zone'),t('selectedArea')+' km²',t('length')+' km',t('density')+' km/km²'],rows);}
function csvSafe(v){if(typeof v==='number')return String(v);let s=String(v??'');if(/^[\s]*[=+\-@]/.test(s))s="'"+s;return'"'+s.replaceAll('"','""')+'"';}
function exportTable(){const mode=$('inventoryMode').value,rows=filteredRows(),headers=['name','native_name','group','osm_classes','osm_way_ids','clipped_length_km','clipped_parts','access_tag','surface_tag','maxspeed_tag','lanes_tag'];const data=rows.map(r=>[r.name,r.names?.native||'',r.group,r.class||(r.classes||[]).join(';'),r.way_id||(r.way_ids||[]).join(';'),r.length_km,r.part_count,...['access','surface','maxspeed','lanes'].map(k=>r.tags?.[k]||'')]);saveFile(`Erbil_${mode}_${state.report.analysis_id}.csv`,'\ufeff'+[headers,...data].map(row=>row.map(csvSafe).join(',')).join('\r\n'),'text/csv;charset=utf-8');toast(t('exported'));}
async function exportPackage(){if(!state.report)return;try{const response=await fetch(exportURL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({analysis_id:state.report.analysis_id,lang:state.lang})});if(!response.ok)throw Error('Export failed');saveFile(`Erbil_Detailed_Analysis_${state.report.analysis_id}.zip`,await response.blob());toast(t('packageReady'));}catch{toast(t('saveFailed'));}}
function exportNotes(){const r=state.report,m=r.metrics,lines=[`# ${t('detailed')}: ${r.name||selectionLabel()}`,'',`${t('sourceDate')}: ${r.source.osm_timestamp}`,`${t('analysisId')}: ${r.analysis_id}`,`${t('projection')}: EPSG:32638`,'',`## ${t('calculationsTitle')}`,'',`${t('requestedArea')}: ${nf(m.requested_area_km2,8)} km²`,`${t('selectedArea')}: ${nf(m.area_km2,8)} km²`,`${t('coverage')}: ${nf(m.coverage_percent,5)}%`,`${t('roadLength')}: ${nf(m.road_km,8)} km`,`D = ${nf(m.road_km,8)} / ${nf(m.area_km2,8)} = ${nf(m.density,8)} km/km²`,`${t('wayCount')}: ${m.way_count}`,`${t('entryCount')}: ${m.entry_count}`,'',t('countWarning'),'',`## ${t('categoryTable')}`,'',`| ${t('group')} | km | ${t('ways')} | ${t('entries')} | % | km/km² |`,'|---|---:|---:|---:|---:|---:|',...r.categories.map(g=>`| ${t(g.group)} | ${nf(g.length_km,6)} | ${g.way_count} | ${g.entry_count} | ${nf(g.share_percent,3)} | ${nf(g.density,6)} |`),'',`## ${t('methodsTitle')}`,'',t('methodsText'),'',r.methods.local_grid,'',r.methods.neighborhood,'',`r = ${r.settings.radius_m} m; grid = ${r.settings.grid_m} m`,'',t('calculationNote'),'',t('circleApprox'),'',t('engineeringText'),'',`${t('fieldStatus')}: ${t('notPerformed')}`,'',`## ${t('qualityChecks')}`,'',JSON.stringify(r.qa,null,2),'',`SHA-256: ${r.source.raw_sha256}`,'',`## ${t('references')}`,'',...r.references.map(ref=>`[${ref.id}] ${ref.title}\n${ref.url}\n`)];saveFile(`Erbil_Detailed_Notes_${r.analysis_id}_${state.lang}.md`,(lines.join('\n')+(r.boundary_provenance?.uses_modeled_boundary?'\n\n'+t('modeledResultsNote'):'')+'\n\nLezan Fakhir · Ali Abdulwahid · College of Engineering, Salahaddin University–Erbil\n'),'text/markdown;charset=utf-8');toast(t('exported'));}
async function exportMap(mode){if(!state.report||!maps[mode])return;const key={network:'mapNetwork',grid:'mapGrid',window:'mapWindow',dominant:'mapDominant'}[mode],r=state.report;await exportMapPNG(maps[mode],{title:t(key),subtitle:`${r.name||selectionLabel()} · \u2066${r.source.osm_timestamp.slice(0,10)} · grid=${r.settings.grid_m} m · r=${r.settings.radius_m} m\u2069`,legend:t(['network','dominant'].includes(mode)?'roadFilters':mode==='grid'?'gridLegend':'windowLegend'),maxDensity:heatMax(),category:['network','dominant'].includes(mode),cap:$('heatScale').value==='p95',t,saveFile,name:`Erbil_${mode}_${r.analysis_id}_${state.lang}.png`});toast(t('exported'));}


document.querySelectorAll('[data-tool]').forEach(button => button.onclick = () => setTool(button.dataset.tool));
$('finishShape').onclick = () => { if (drawMap && !drawMap.finish()) toast(t('finishFirst')); };
$('undoShape').onclick = () => drawMap?.undo();
$('clearShape').onclick = () => drawMap?.clear();
$('analyzeBtn').onclick = () => runAnalysis();
$('analyzeTopBtn').onclick = () => runAnalysis();
$('loadCell').onclick = $('quickCell').onclick = useCell;
const useStudy = () => {
  if (!atlas) return;
  const selection = { kind: 'study', area: $('presetZone').value };
  setSelection(selection, shapeGeometry(selection, atlas), { fit: true });
};
$('loadZone').onclick = $('useFocusZone').onclick = useStudy;

const updateFocus = () => {
  const area = atlas.areas[$('presetZone').value];
  for (const button of document.querySelectorAll('[data-focus]')) {
    button.setAttribute('aria-pressed', String(button.dataset.focus === area.id));
  }
  $('drawBoundaryLegend').hidden = area.boundary_info?.kind !== 'modeled';
};
for (const id of ['presetZone', 'presetGrid']) $(id).onchange = async () => {
  const zone = $('presetZone').value;
  updateFocus();
  await renderCellOptions();
  if (state.tool === 'cell' && $('presetZone').value === zone) drawMap.fitBounds(atlas.areas[zone].bounds);
};
$('presetCell').onchange = () => { if (state.tool === 'cell') useCell(); };
$('circleRadius').oninput = () => {
  const radius = Number($('circleRadius').value);
  if (state.selection?.kind === 'circle' && Number.isFinite(radius) && radius >= 1 && radius <= 20000) {
    const selection = { ...state.selection, radius_m: radius };
    setSelection(selection, shapeGeometry(selection, atlas));
  }
};
$('fitSelection').onclick = () => drawMap?.fitShape();
document.querySelectorAll('[data-focus]').forEach(button => {
  button.onclick = () => {
    if (!drawMap) return;
    const zone = button.dataset.focus;
    $('presetZone').value = zone;
    drawMap.fitBounds(atlas.areas[zone].bounds);
    updateFocus();
    renderCellOptions();
  };
});
$('detailZoomIn').onclick = () => drawMap?.zoom(1.3);
$('detailZoomOut').onclick = () => drawMap?.zoom(1 / 1.3);
$('moveDetailMap').onclick = () => { drawMap.setTouchActive(!drawMap.touchActive); updateToolHint(); };
$('drawLabels').onchange = () => {
  drawMap.labels = $('drawLabels').checked;
  drawMap.invalidate();
  if (state.report) renderMaps();
};
for (const id of ['detailGrid', 'windowRadius', 'selectionName']) {
  $(id).onchange = () => { persistSelection(); markStale(t('runSettingsChanged')); };
}
$('heatRoads').onchange = renderMaps;
$('heatScale').onchange = renderMaps;
for (const id of ['inventoryMode', 'tableGroup', 'roadSearch']) {
  $(id).addEventListener(id === 'roadSearch' ? 'input' : 'change', () => { state.page = 0; renderInventory(); });
}
$('inventorySort').onchange = event => {
  const [key, direction] = event.target.value.split('-');
  state.sort = key;
  state.descending = direction === 'desc';
  state.page = 0;
  renderInventory();
};
$('prevPage').onclick = () => { state.page--; renderInventory(); };
$('nextPage').onclick = () => { state.page++; renderInventory(); };
$('tableCsvBtn').onclick = exportTable;
$('packageBtn').onclick = exportPackage;
$('detailJsonBtn').onclick = () => saveFile('Erbil_Analysis_' + state.report.analysis_id + '.json',
  JSON.stringify(state.report, null, 2), 'application/json;charset=utf-8');
$('detailNotesBtn').onclick = exportNotes;
$('detailPrint').onclick = () => window.print();
$('newAreaBtn').onclick = () => {
  $('selectionWorkspace').scrollIntoView({ block: 'start' });
  setTool('polygon');
};
document.querySelectorAll('[data-map-export]').forEach(button => button.onclick = () => exportMap(button.dataset.mapExport));

function readSelection(search) {
  if (search.has('draw')) return null;
  if (search.has('cell') && atlas.areas[search.get('area')] && [250, 500, 1000].includes(Number(search.get('grid')))) {
    return { selection: { kind: 'cell', area: search.get('area'), grid: Number(search.get('grid')), id: search.get('cell') },
      groups: search.has('groups') ? search.get('groups').split(',').filter(g => GROUPS.includes(g)) : GROUPS,
      autoAnalyze: true };
  }
  try {
    const data = JSON.parse(localStorage.getItem('erbil-custom-selection') || 'null');
    if (data?.source !== atlas.meta.raw_sha256 || data.boundary !== atlas.meta.boundary_set_sha256) return null;
    if (data.selection?.area && !atlas.areas[data.selection.area]) return null;
    return data;
  } catch {
    return null;
  }
}

async function init() {
  translate();
  try {
    const health = await localEngine();
    state.api = health?.detailed_analysis === true;
    state.engine = state.api ? 'ready' : 'download';
    describeEngine();
    // Static hosting shows the local setup guide instead of inactive analysis controls.
    if (!state.api) return;
    status(t('loadingDetail'));
    atlas = await loadCatalog();
    drawMap = new DetailMap($('drawMap'), {
      atlas, interactive: true, lang: state.lang, getText: t, onDraft,
      onShape: (s, g) => setSelection(s, g),
      onCell: cell => {
        const s = { kind: 'cell', area: $('presetZone').value, grid: Number($('presetGrid').value), id: cell.id };
        $('presetCell').value = cell.id;
        setSelection(s, cell.geometry);
      }
    });
    drawMap.labels = $('drawLabels').checked;
    drawMap.fitBounds(atlas.areas.erbil.bounds);
    renderGroups();
    renderPresets();
    const search = new URLSearchParams(location.search);
    const restore = readSelection(search);
    if (restore?.selection?.area && atlas.areas[restore.selection.area]) {
      $('presetZone').value = restore.selection.area;
      if ([250, 500, 1000].includes(Number(restore.selection.grid))) $('presetGrid').value = restore.selection.grid;
    }
    updateFocus();
    await renderCellOptions(restore?.selection?.id);
    status();
    if (restore?.selection) {
      const geometry = shapeGeometry(restore.selection, atlas);
      if (geometry) {
        if (Array.isArray(restore.groups)) state.groups = restore.groups.filter(g => GROUPS.includes(g));
        if (restore.name) $('selectionName').value = restore.name;
        if (restore.grid_m) $('detailGrid').value = String(restore.grid_m);
        if (restore.radius_m) $('windowRadius').value = restore.radius_m;
        drawMap.groups = state.groups;
        setSelection(restore.selection, geometry, { fit: true });
        renderGroups();
      }
    }
    $('selectionWorkspace').hidden = false;
    $('selectionWorkspace').removeAttribute('inert');
    if (search.has('draw')) setTool('polygon');
    updateToolHint();
    updateSelectionText();
    if (restore?.autoAnalyze && state.api && state.selection) await runAnalysis();
    document.fonts?.load('12px NotoArabic').then(() => drawMap.invalidate());
  } catch (error) {
    status(t('dataError') + ' ' + error.message, true);
    console.error(error);
  }
}

installWelcome({ onLanguage: setLang, detailed: true, studyURL: 'https://lezan-erbil-roads.pages.dev/study/' });
init();
// Refit measured maps to their print dimensions before the browser captures them.
window.addEventListener('beforeprint', () => { for (const map of Object.values(maps)) { map.resize(); map.draw(); } });
window.addEventListener('afterprint', () => { for (const map of Object.values(maps)) map.resize(); });
