"""Exact, source-aware polygon analysis in projected metres (EPSG:32638).

Shapely/GEOS clips the actual line geometry; pyproj is used only for GIS exports.
Counts deliberately distinguish OSM ways from aggregated mapped road-name entries.
"""
from __future__ import annotations
import collections,csv,datetime,hashlib,io,json,math,pathlib,statistics,threading,zipfile
import shapely
from shapely.geometry import Point,LineString,MultiLineString,Polygon,box,shape,mapping
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely.validation import explain_validity
from pyproj import Transformer,__version__ as PROJ_VERSION
from analysis import GROUPS

MAX_CELLS=2500
GRID_SIZES=[25,50,100,250,500,1000]
EPS=1e-7
SOURCE_REFS=[
 {'id':'D1','title':'Shapely 2.2 documentation: planar geometry, intersection, validity and STRtree','url':'https://shapely.readthedocs.io/en/2.2.0/manual.html'},
 {'id':'D2','title':'Esri: How Line Density works (circular neighbourhood length / area)','url':'https://pro.arcgis.com/en/pro-app/3.3/tool-reference/spatial-analyst/how-line-density-works.htm'},
 {'id':'D3','title':'UN-Habitat (2016), City Prosperity Index metadata: Street Density','url':'https://unhabitat.org/sites/default/files/2019/02/CPI-METADATA.2016.pdf'},
 {'id':'D4','title':'OpenStreetMap: highway tags and their mapping meaning','url':'https://wiki.openstreetmap.org/wiki/Key:highway'},
 {'id':'D5','title':'OpenStreetMap copyright and ODbL attribution','url':'https://www.openstreetmap.org/copyright'},
 {'id':'D6','title':'Geofabrik Iraq: original OSM extract','url':'https://download.geofabrik.de/asia/iraq.html'},
 {'id':'D7','title':'FHWA Corridor Access Management: site-specific safety screening','url':'https://highways.dot.gov/safety/proven-safety-countermeasures/corridor-access-management'},
 {'id':'D8','title':'FHWA (2024), HEC-22 Urban Drainage Design Manual, fourth edition','url':'https://www.fhwa.dot.gov/engineering/hydraulics/library_arc.cfm?id=189&pub_number=22'}
]

def line_parts(g):
 if g.is_empty:return []
 if g.geom_type=='LineString':return [g] if g.length>EPS else []
 if hasattr(g,'geoms'):return [p for v in g.geoms for p in line_parts(v)]
 return []

def polygon_parts(g):
 if g.is_empty:return []
 if g.geom_type=='Polygon':return [g]
 if hasattr(g,'geoms'):return [p for v in g.geoms for p in polygon_parts(v)]
 return []

def numeric(v,name):
 try:n=float(v)
 except (ValueError,TypeError):raise ValueError('invalid_number:'+name)
 if not math.isfinite(n):raise ValueError('invalid_number:'+name)
 return n

def coordinate(p):
 if not isinstance(p,(list,tuple)) or len(p)!=2:raise ValueError('invalid_coordinate')
 x,y=[numeric(v,'coordinate') for v in p]
 if not 1e5<=x<=9e5 or not 3e6<=y<=5e6:raise ValueError('coordinates_must_be_local_UTM_38N')
 return [x,y]

def percentiles(values):
 if not values:return {'min':0,'p25':0,'median':0,'p75':0,'max':0}
 v=sorted(values)
 def q(p):
  x=(len(v)-1)*p;i=int(x);return v[i]+(v[min(i+1,len(v)-1)]-v[i])*(x-i)
 return dict(zip(['min','p25','median','p75','max'],[v[0],q(.25),q(.5),q(.75),v[-1]]))

class DetailEngine:
 def __init__(self,atlas,raw_path=None):
  self.atlas=atlas;self.data=atlas.data
  if raw_path is False:
   # Explicit synthetic-input route for independent known-geometry tests.
   self.records=self.data['roads'];self.geometries=[shapely.set_precision(LineString(r['points']),1e-6) for r in self.records]
   self.geometry_origin='Synthetic test geometry'
  else:
   source_path=pathlib.Path(raw_path or pathlib.Path(__file__).resolve().parent/'data/erbil_raw_osm.json')
   raw_bytes=source_path.read_bytes()
   if hashlib.sha256(raw_bytes).hexdigest()!=self.data['meta']['raw_sha256']:raise ValueError('raw_source_fingerprint_mismatch')
   raw=json.loads(raw_bytes);by_way={r['way']:r for r in self.data['roads']};self.records=[];self.geometries=[]
   fwd=Transformer.from_crs(4326,32638,always_xy=True)
   for way in raw['elements']:
    key=str(way.get('id'))
    if key not in by_way:continue
    pts=way['geometry'];x,y=fwd.transform([p['lon'] for p in pts],[p['lat'] for p in pts])
    self.records.append(by_way[key]);self.geometries.append(shapely.set_precision(LineString(zip(x,y)),1e-6))
   if set(by_way)!={r['way'] for r in self.records}:raise ValueError('raw_source_way_missing')
   self.geometry_origin='Original archived OSM geometry reprojected directly; raw SHA-256 verified. The rounded overview drawing coordinates are not used for detailed measurements.'
  self.index=STRtree(self.geometries)
  self.coverage_area_id=self.data['meta'].get('coverage_area_id')
  coverage_area=self.data['areas'].get(self.coverage_area_id)
  self.coverage=shape(coverage_area['geometry']) if coverage_area else unary_union([shape(a['geometry']) for a in self.data['areas'].values()])
  closure=coverage_area.get('boundary_info',{}).get('modeled_geometry') if coverage_area else None
  self.modeled_boundary=shape(closure) if closure else None
  self.to_wgs=Transformer.from_crs(32638,4326,always_xy=True)
  self.cache=collections.OrderedDict();self.cache_lock=threading.Lock()

 def selection(self,s):
  if not isinstance(s,dict):raise ValueError('selection_required')
  kind=s.get('kind');description={'kind':kind}
  if kind in ['cell','study']:
   area=self.data['areas'].get(s.get('area'))
   if not area:raise ValueError('unknown_study_area')
   if kind=='study':g=shape(area['geometry']);description.update({'area':area['id'],'zone_name':area['name']})
   else:
    grid=str(s.get('grid'));cells=area['grids'].get(grid)
    if cells is None:raise ValueError('invalid_grid')
    c=next((c for c in cells if c['id']==s.get('id')),None)
    if c is None:raise ValueError('unknown_cell')
    g=shape(c['geometry']);description.update({'area':area['id'],'grid_m':int(grid),'cell_id':c['id'],'boundary_convention':'Original grid half-open ownership for shared-edge line segments.'})
  elif kind in ['rectangle','square']:
   corners=s.get('corners',[])
   if len(corners)!=2:raise ValueError('two_corners_required')
   (x1,y1),(x2,y2)=[coordinate(p) for p in corners]
   if kind=='square':
    side=max(abs(x2-x1),abs(y2-y1));x2=x1+(side if x2>=x1 else -side);y2=y1+(side if y2>=y1 else -side)
   g=box(min(x1,x2),min(y1,y2),max(x1,x2),max(y1,y2))
   description.update({'width_m':abs(x2-x1),'height_m':abs(y2-y1)})
  elif kind=='circle':
   center=coordinate(s.get('center'));r=numeric(s.get('radius_m'),'radius')
   if not 1<=r<=20000:raise ValueError('circle_radius_1_to_20000_m')
   g=Point(center).buffer(r,quad_segs=128)
   description.update({'center':center,'radius_m':r,'circle_vertices':512,'analytic_circle_area_m2':math.pi*r*r,'polygon_area_relative_error':1-g.area/(math.pi*r*r)})
  elif kind=='polygon':
   geom=s.get('geometry',{})
   if geom.get('type')!='Polygon':raise ValueError('polygon_required')
   rings=geom.get('coordinates',[])
   if not rings or sum(len(r) for r in rings)>2000:raise ValueError('polygon_3_to_2000_vertices')
   if any(len(r)<3 for r in rings):raise ValueError('polygon_needs_three_points')
   cleaned=[[coordinate(p) for p in ring] for ring in rings]
   g=Polygon(cleaned[0],cleaned[1:]);description['vertex_count']=sum(len(r)-(1 if r[0]==r[-1] else 0) for r in cleaned)
  else:raise ValueError('unknown_shape')
  if not g.is_valid:raise ValueError('invalid_polygon:'+explain_validity(g))
  if g.is_empty or g.area<1:raise ValueError('selection_too_small')
  if g.area>5e9:raise ValueError('selection_too_large')
  if kind in ['cell','study']:
   provenance=area.get('boundary_info',{})
   if provenance:
    description['boundary_kind']=provenance['kind']
    description['boundary_method']=provenance['method']
  return g,description

 def boundary_provenance(self,roi,definition):
  line=None
  if self.modeled_boundary is not None:
   if definition.get('kind')=='study' and definition.get('area')==self.coverage_area_id:
    line=self.modeled_boundary
   else:
    # Tolerate the micrometre rounding at a shared analysis boundary.
    parts=line_parts(self.modeled_boundary.intersection(roi.buffer(.00001)))
    if parts:line=parts[0] if len(parts)==1 else MultiLineString(parts)
  return {'coverage_area_id':self.coverage_area_id,'uses_modeled_boundary':
          line is not None or definition.get('boundary_kind')=='modeled',
          'modeled_boundary_geometry':mapping(line) if line is not None else None,
          'modeled_boundary_counts_as_road':False,'boundary_set_sha256':self.data['meta'].get('boundary_set_sha256')}

 def analyze(self,payload):
  groups=payload.get('groups',GROUPS)
  if not isinstance(groups,list) or any(g not in GROUPS for g in groups):raise ValueError('invalid_road_groups')
  groups=[g for g in GROUPS if g in groups]
  requested,definition=self.selection(payload.get('selection'))
  clipped=requested.intersection(self.coverage)
  roi=shapely.set_precision(unary_union(polygon_parts(clipped)),1e-6)
  if roi.is_empty or roi.area<1:raise ValueError('outside_coverage')
  radius=numeric(payload.get('radius_m',250),'radius')
  if not 25<=radius<=2000:raise ValueError('heat_radius_25_to_2000_m')
  bounds=roi.bounds
  def count_boxes(grid):
   return (math.ceil(bounds[2]/grid)-math.floor(bounds[0]/grid))*(math.ceil(bounds[3]/grid)-math.floor(bounds[1]/grid))
  grid=payload.get('grid_m','auto')
  if grid=='auto':grid=next((g for g in GRID_SIZES if count_boxes(g)<=1800),1000)
  else:
   try:grid=int(grid)
   except (ValueError,TypeError):raise ValueError('invalid_grid')
   if grid not in GRID_SIZES:raise ValueError('invalid_grid')
  if count_boxes(grid)>MAX_CELLS:raise ValueError('too_many_cells:choose_auto_or_larger_grid')
  request_key={'selection':payload['selection'],'groups':groups,'grid_m':grid,'radius_m':radius,'name':str(payload.get('name',''))[:120],'source':self.data['meta']['raw_sha256'],'boundary_set':self.data['meta'].get('boundary_set_sha256'),'method_version':'3.0'}
  analysis_id=hashlib.sha256(json.dumps(request_key,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:24]
  with self.cache_lock:
   if analysis_id in self.cache:self.cache.move_to_end(analysis_id);return self.cache[analysis_id]
  ways={};lines=[];line_records=[];orientation=[0.0]*12
  cell_owner=self.cell_owner_filter(definition) if definition['kind']=='cell' else None
  for i in self.index.query(roi,predicate='intersects'):
   source=self.records[int(i)]
   if source['group'] not in groups:continue
   g=self.geometries[int(i)].intersection(roi)
   parts=line_parts(g)
   if cell_owner is not None:parts=cell_owner(parts)
   if not parts:continue
   way=source['way']
   if way not in ways:ways[way]={'way_id':way,'name':source.get('name',''),'names':source.get('names',{}),'class':source['class'],'group':source['group'],'tags':source.get('tags',{}),'length_km':0.0,'part_count':0,'parts':[]}
   row=ways[way]
   for p in parts:
    row['length_km']+=p.length/1000;row['part_count']+=1;row['parts'].append([[x,y] for x,y in p.coords]);lines.append(p);line_records.append({'group':source['group'],'way':way})
    for (xa,ya),(xb,yb) in zip(p.coords,list(p.coords)[1:]):
     dx,dy=xb-xa,yb-ya;length=math.hypot(dx,dy)/1000
     if length>0:orientation[min(11,int((math.degrees(math.atan2(dx,dy))%180)/15))]+=length
  way_rows=sorted(ways.values(),key=lambda r:(-r['length_km'],r['way_id']))
  categories={g:{'group':g,'length_km':0.0,'way_count':0,'entry_count':0,'share_percent':0.0,'density':0.0} for g in GROUPS}
  named={};class_totals=collections.defaultdict(lambda:{'length_km':0.0,'way_count':0})
  for r in way_rows:
   cat=categories[r['group']];cat['length_km']+=r['length_km'];cat['way_count']+=1
   cls=class_totals[r['class']];cls['length_km']+=r['length_km'];cls['way_count']+=1
   key=(r['group'],r['name'].strip() if r['name'].strip() else '#way:'+r['way_id'])
   if key not in named:named[key]={'entry_id':hashlib.sha256(str(key).encode()).hexdigest()[:12],'name':r['name'],'names':r['names'],'group':r['group'],'classes':set(),'way_ids':[],'length_km':0.0,'part_count':0}
   n=named[key];n['classes'].add(r['class']);n['way_ids'].append(r['way_id']);n['length_km']+=r['length_km'];n['part_count']+=r['part_count']
  entries=sorted(named.values(),key=lambda n:(-n['length_km'],n['entry_id']))
  for n in entries:n['classes']=sorted(n['classes']);categories[n['group']]['entry_count']+=1
  total=sum(r['length_km'] for r in way_rows);area=roi.area/1e6
  for g in categories.values():g['share_percent']=g['length_km']/total*100 if total else 0;g['density']=g['length_km']/area
  grid_rows=self.density_grid(roi,grid,lines,line_records,radius)
  length_sum=sum(c['road_km'] for c in grid_rows);area_sum=sum(c['area_km2'] for c in grid_rows)
  length_error=length_sum-total;area_error=area_sum-area
  if abs(length_error)>max(1e-6,total*1e-8) or abs(area_error)>1e-7:raise RuntimeError('Analysis conservation check failed; no report produced.')
  histogram_edges=[0,5,10,15,20,30,40,float('inf')];histogram=[0.0]*7
  for c in grid_rows:
   k=next(i for i in range(7) if histogram_edges[i]<=c['density']<histogram_edges[i+1]);histogram[k]+=c['area_km2']
  stats=percentiles([c['density'] for c in grid_rows if c['coverage']>=.25])
  tag_fields={}
  for tag in ['surface','access','maxspeed','lanes','oneway']:
   tagged=[r for r in way_rows if r['tags'].get(tag) not in [None,'']]
   tag_fields[tag]={'known_way_count':len(tagged),'known_length_km':sum(r['length_km'] for r in tagged),'known_length_percent':sum(r['length_km'] for r in tagged)/total*100 if total else 0,'values':dict(collections.Counter(r['tags'][tag] for r in tagged))}
  report={'analysis_id':analysis_id,'method_version':'3.0','created_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'name':str(payload.get('name',''))[:120],
   'source':self.data['meta'],'selection':definition,'boundary_provenance':self.boundary_provenance(roi,definition),'requested_geometry':mapping(requested),'geometry':mapping(roi),'bounds':list(bounds),
   'settings':{'groups':groups,'grid_m':grid,'requested_grid_m':payload.get('grid_m','auto'),'radius_m':radius,'projection':'EPSG:32638','circle_quadrant_segments':128,'neighborhood_quadrant_segments':32},
   'metrics':{'requested_area_km2':requested.area/1e6,'area_km2':area,'coverage_percent':min(100,roi.area/requested.area*100),'uncovered_area_km2':max(0,(requested.area-roi.area)/1e6),'perimeter_km':roi.length/1000,'road_km':total,'density':total/area,'way_count':len(way_rows),'entry_count':len(entries),'part_count':len(lines),'cell_count':len(grid_rows),'zero_road_area_km2':sum(c['area_km2'] for c in grid_rows if c['road_km']<1e-10),'mean_way_length_km':total/len(way_rows) if way_rows else 0},
   'categories':list(categories.values()),'classes':[{'class':k,**v} for k,v in sorted(class_totals.items())],
   'ways':way_rows,'entries':entries,'cells':grid_rows,'histogram':{'edges':[0,5,10,15,20,30,40,None],'area_km2':histogram},'cell_density_stats':stats,
   'orientation':{'bin_width_degrees':15,'length_km':orientation,'reference':'Undirected UTM grid bearing; 0=N-S, 90=E-W; length-weighted. Not traffic direction.'},
   'tag_coverage':tag_fields,'qa':{'length_balance_km':length_error,'area_balance_km2':area_error,'category_balance_km':sum(c['length_km'] for c in categories.values())-total,'orientation_balance_km':sum(orientation)-total,'geometry_valid':roi.is_valid,'independent_validation':False},
   'methods':{'density':'D = sum(clipped road length in km) / analyzed area in km²','local_grid':'D_i = L(roads ∩ ROI ∩ cell_i) / A(ROI ∩ cell_i). Road fragments on grid boundaries are assigned once.','neighborhood':'D_r(x) = L(roads ∩ ROI ∩ B_r(x)) / A(ROI ∩ B_r(x)); evaluated at a representative point of each clipped cell. This boundary-normalized adaptation restricts both numerator and denominator to the selection.','boundary_convention':'Fixed cells preserve the original grid ownership of shared-boundary line segments. Other custom shapes include positive-length boundary lines; avoid adding overlapping or adjacent arbitrary selections without a union/ownership rule.','counts':'way_count = distinct original OSM way IDs. entry_count combines identical source names within each group; unnamed ways remain separate. Homonymous streets can be merged, so entry_count is not a verified count of physical streets.','precision':'Original archived OSM coordinates are reprojected directly; a 0.000001 m GEOS precision grid stabilizes overlays on coincident boundaries. This numerical tolerance is not survey accuracy. Overview drawing coordinates are not used for measurement. Circles use 512 sides; moving-window circles use 128 sides.','limits':'Physical mapped carriageway supply only. No verified public-access classification, congestion, capacity, crash risk, flood hazard or construction need is inferred.'},
   'references':SOURCE_REFS,'geometry_origin':self.geometry_origin,'software':{'python':__import__('platform').python_version(),'shapely':shapely.__version__,'GEOS':shapely.geos_version_string,'pyproj':PROJ_VERSION}}
  with self.cache_lock:
   self.cache[analysis_id]=report
   while len(self.cache)>6:self.cache.popitem(last=False)
  return report

 def cell_owner_filter(self,definition):
  area=self.data['areas'][definition['area']];size=definition['grid_m'];cells=area['grids'][str(size)]
  xmin,ymin,xmax,ymax=shape(area['geometry']).bounds;x0=math.floor(xmin/size)*size;y0=math.floor(ymin/size)*size
  nx=math.ceil((xmax-x0)/size);ny=math.ceil((ymax-y0)/size)
  lookup={(c.get('col',int(c['id'].split('-')[2])),c.get('row',int(c['id'].split('-')[1]))):c for c in cells}
  target=next(key for key,c in lookup.items() if c['id']==definition['cell_id']);fallback_geoms={}
  def owner(x,y):
   key=(min(nx-1,max(0,math.floor((x-x0)/size))),min(ny-1,max(0,math.floor((y-y0)/size))))
   if key in lookup:return key
   point=Point(x,y);choices=[]
   for col in [key[0],key[0]-1,key[0]+1]:
    for row in [key[1],key[1]-1,key[1]+1]:
     option=(col,row)
     if option not in lookup:continue
     if option not in fallback_geoms:fallback_geoms[option]=shape(lookup[option]['geometry'])
     if fallback_geoms[option].distance(point)<1e-5:choices.append(option)
   return min(choices) if choices else None
  def keep(parts):
   kept=[]
   for line in parts:
    coords=list(line.coords);current=[]
    for a,b in zip(coords,coords[1:]):
     if owner((a[0]+b[0])/2,(a[1]+b[1])/2)==target:
      if not current:current=[a]
      current.append(b)
     elif current:
      if len(current)>1:kept.extend(line_parts(LineString(current)))
      current=[]
    if len(current)>1:kept.extend(line_parts(LineString(current)))
   return kept
  return keep

 def density_grid(self,roi,grid,lines,records,radius):
  # Reuse the tested segment-splitting allocator from data preparation.
  from tools.prepare_data import grids
  cells=grids(lines,records,roi,grid)
  index=STRtree(lines) if lines else None
  rows=[]
  for c in cells:
   center=shape(c['geometry']).representative_point();window=center.buffer(radius,quad_segs=32).intersection(roi)
   length=0.0
   if index is not None:
    for i in index.query(window,predicate='intersects'):length+=lines[int(i)].intersection(window).length/1000
   area=c['area'];road=sum(c['lengths'].values());neighborhood_area=window.area/1e6
   dominant=max(GROUPS,key=lambda g:c['lengths'][g]) if road>1e-10 else None
   rows.append({'id':c['id'],'area_km2':area,'coverage':c['coverage'],'road_km':road,'density':road/area,'lengths':c['lengths'],'way_count':c['ways'],'dominant':dominant,'geometry':c['geometry'],'center':[center.x,center.y],'neighborhood_density':length/neighborhood_area,'neighborhood_road_km':length,'neighborhood_area_km2':neighborhood_area})
  return rows

 def get_cached(self,analysis_id):
  with self.cache_lock:
   if analysis_id not in self.cache:raise ValueError('analysis_expired:run_analysis_again')
   return self.cache[analysis_id]

 def export_package(self,report,lang='en'):
  def csv_bytes(headers,rows):
   def safe(v):return ("'"+v) if isinstance(v,str) and v.lstrip().startswith(('=','+','-','@')) else v
   out=io.StringIO(newline='');w=csv.writer(out);w.writerow(headers);w.writerows([[safe(v) for v in row] for row in rows]);return ('\ufeff'+out.getvalue()).encode()
  def dump(obj):return json.dumps(obj,ensure_ascii=False,allow_nan=False,separators=(',',':')).encode()
  def geo(g):return mapping(shapely.transform(shape(g),self.to_wgs.transform,interleaved=False))
  def fc(features):return {'type':'FeatureCollection','features':features}
  def feature(geometry,properties):return {'type':'Feature','geometry':geometry,'properties':properties}
  metric=report['metrics'];settings=report['settings']
  files={
   'analysis.json':dump(report),
   'road_ways.csv':csv_bytes(['osm_way_id','name','native_name','group','osm_highway','clipped_length_km','clipped_parts','access_tag','surface_tag','maxspeed_tag','lanes_tag'],[[r['way_id'],r['name'],r['names'].get('native',''),r['group'],r['class'],r['length_km'],r['part_count'],*[r['tags'].get(k,'') for k in ['access','surface','maxspeed','lanes']]] for r in report['ways']]),
   'road_name_entries.csv':csv_bytes(['entry_id','name','native_name','group','osm_classes','osm_way_ids','clipped_length_km','clipped_parts'],[[r['entry_id'],r['name'],r['names'].get('native',''),r['group'],';'.join(r['classes']),';'.join(r['way_ids']),r['length_km'],r['part_count']] for r in report['entries']]),
   'category_summary.csv':csv_bytes(['group','length_km','osm_way_count','name_entry_count','length_share_percent','density_km_km2'],[[r[k] for k in ['group','length_km','way_count','entry_count','share_percent','density']] for r in report['categories']]),
   'density_cells.csv':csv_bytes(['cell_id','actual_area_km2','road_km','density_km_km2','cell_coverage','neighborhood_density_km_km2','neighborhood_road_km','neighborhood_area_km2','sample_easting_m','sample_northing_m',*[g+'_km' for g in GROUPS]],[[r['id'],r['area_km2'],r['road_km'],r['density'],r['coverage'],r['neighborhood_density'],r['neighborhood_road_km'],r['neighborhood_area_km2'],*r['center'],*[r['lengths'][g] for g in GROUPS]] for r in report['cells']]),
   'selection.geojson':dump(fc([feature(geo(report['requested_geometry']),{'type':'requested','area_km2':metric['requested_area_km2']}),feature(geo(report['geometry']),{'type':'analyzed','area_km2':metric['area_km2'],'coverage_percent':metric['coverage_percent']})])),
   'clipped_roads.geojson':dump(fc([feature(geo({'type':'MultiLineString','coordinates':r['parts']}),{k:v for k,v in r.items() if k!='parts'}) for r in report['ways']])),
   'density_grid.geojson':dump(fc([feature(geo(r['geometry']),{k:v for k,v in r.items() if k not in ['geometry','center']}) for r in report['cells']])),
   'metadata.json':dump({k:report[k] for k in ['analysis_id','method_version','created_at','name','source','selection','settings','metrics','methods','qa','references','software','geometry_origin','boundary_provenance']}),
  }
  provenance=report['boundary_provenance']
  if provenance['modeled_boundary_geometry']:
   files['modeled_boundary.geojson']=dump(fc([feature(geo(provenance['modeled_boundary_geometry']),
    {'role':'modeled_boundary_closure','counts_as_road':False,'coverage_area_id':provenance['coverage_area_id']})]))
  intro='تێبینیی حیسابی شیکردنەوەی ورد' if lang=='ckb' else 'Detailed analysis calculation record'
  lines=[f'# {intro}','',f'Analysis ID: {report["analysis_id"]}',f'OSM snapshot: {report["source"]["osm_timestamp"]}',f'CRS: EPSG:32638; GeoJSON exports: WGS84 longitude,latitude',f'Raw SHA-256: {report["source"]["raw_sha256"]}','',f'Requested area = {metric["requested_area_km2"]:.9f} km²',f'Analyzed area = {metric["area_km2"]:.9f} km²; coverage = {metric["coverage_percent"]:.6f}%',f'Clipped road length = {metric["road_km"]:.9f} km',f'D = {metric["road_km"]:.9f} / {metric["area_km2"]:.9f} = {metric["density"]:.9f} km/km²',f'OSM ways = {metric["way_count"]}; mapped name entries = {metric["entry_count"]}',f'Grid = {settings["grid_m"]} m; circular window radius = {settings["radius_m"]} m','',*report['methods'].values(),'','Missing tags are unknown, not an indication of public access, a safe speed, or a paved surface. No independent field validation has been performed.','',*[f'[{r["id"]}] {r["title"]}\n{r["url"]}' for r in SOURCE_REFS]]
  if provenance['uses_modeled_boundary']:
   lines+=['','150 m study boundary: the hypothetical closure defines area and is not included in mapped road length.']
  files['CALCULATIONS.md']='\n'.join(lines).encode()
  out=io.BytesIO()
  with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
   for name,data in files.items():z.writestr(name,data)
  return out.getvalue()
