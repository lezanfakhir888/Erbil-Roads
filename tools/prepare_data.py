"""Rebuild the road-density data from real OpenStreetMap ways.

Optional GIS dependencies: pip install -r requirements-gis.txt
Use --refresh to download the Erbil road extract again through Overpass.
The supplied dashboard itself runs without these optional packages.
"""
from __future__ import annotations
import argparse,collections,csv,datetime,hashlib,json,math,pathlib,urllib.parse,urllib.request,warnings
from shapely.geometry import LineString,Point,box,shape,mapping
from shapely.ops import transform
from shapely.strtree import STRtree
from pyproj import Transformer

if __package__:
    from .ring_boundaries import BOUNDARY_VERSION, boundary_metadata, studies
else:
    from ring_boundaries import BOUNDARY_VERSION, boundary_metadata, studies

ROOT=pathlib.Path(__file__).resolve().parents[1]
FWD=Transformer.from_crs(4326,32638,always_xy=True)
REV=Transformer.from_crs(32638,4326,always_xy=True)
CLASSES={'motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street','service','motorway_link','trunk_link','primary_link','secondary_link','tertiary_link'}
GROUPS=['major','secondary','local','service']
EXTENT=[43.86,36.07,44.20,36.34]

def project(g):
    with warnings.catch_warnings():
        warnings.simplefilter('ignore',DeprecationWarning)
        return transform(FWD.transform,g)

def unproject(g):
    with warnings.catch_warnings():
        warnings.simplefilter('ignore',DeprecationWarning)
        return transform(REV.transform,g)

def group(cls):
    base=cls.removesuffix('_link')
    if base in ['motorway','trunk','primary']:return 'major'
    if base in ['secondary','tertiary']:return 'secondary'
    if base=='service':return 'service'
    return 'local'

def parts(g):
    if g.is_empty:return []
    if g.geom_type=='LineString':return [g] if g.length>.001 else []
    if hasattr(g,'geoms'):return [l for s in g.geoms for l in parts(s)]
    return []

def compact(path,obj):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')),encoding='utf-8')

def refresh():
    regex='^('+'|'.join(sorted(CLASSES))+')$';west,south,east,north=EXTENT
    query=f'[out:json][timeout:180];way["highway"~"{regex}"]({south},{west},{north},{east});out body geom;'
    (ROOT/'data/overpass_query.txt').write_text(query)
    errors=[]
    for endpoint in ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter']:
        try:
            req=urllib.request.Request(endpoint,data=urllib.parse.urlencode({'data':query}).encode(),headers={'User-Agent':'ErbilRoadDensity-AcademicProject/1.0'})
            with urllib.request.urlopen(req,timeout=210) as response:data=json.load(response)
            if data.get('remark') or not data.get('elements'):raise ValueError(data.get('remark','Empty road response'))
            data['retrieval_source']=endpoint
            compact(ROOT/'data/erbil_raw_osm.json',data);return
        except Exception as e:errors.append(str(e))
    raise RuntimeError('Unable to refresh OSM data. Bundled data was preserved. '+'; '.join(errors))

def grids(geometries,records,boundary,size,*,already_clipped=False):
    xmin,ymin,xmax,ymax=boundary.bounds
    x0=math.floor(xmin/size)*size;y0=math.floor(ymin/size)*size
    nx=math.ceil((xmax-x0)/size);ny=math.ceil((ymax-y0)/size)
    cells=[];lookup={};waysets={}
    for row in range(ny):
        for col in range(nx):
            cell=box(x0+col*size,y0+row*size,x0+(col+1)*size,y0+(row+1)*size).intersection(boundary)
            if cell.is_empty or cell.area<.001:continue
            rec={'id':f'{size}-{row:02d}-{col:02d}','row':row,'col':col,'area':cell.area/1e6,'coverage':cell.area/(size*size),'lengths':{k:0.0 for k in GROUPS},'ways':0,'geometry':mapping(cell),'center':[cell.representative_point().x,cell.representative_point().y]}
            cells.append(rec);lookup[col,row]=rec;waysets[col,row]=set()
    # Split each straight source segment at grid coordinates. This conserves
    # length without repeatedly overlaying a road coincident with the boundary.
    clipped=geometries if already_clipped else [g.intersection(boundary) for g in geometries]
    for source,geom in zip(records,clipped):
        for line in parts(geom):
            coords=list(line.coords)
            for (xa,ya),(xb,yb) in zip(coords,coords[1:]):
                dx=xb-xa;dy=yb-ya;length=math.hypot(dx,dy)
                if length<1e-10:continue
                cuts=[0.0,1.0]
                for a,b,origin in [(xa,xb,x0),(ya,yb,y0)]:
                    if abs(b-a)<1e-10:continue
                    first=math.floor((min(a,b)-origin)/size)+1
                    last=math.floor((max(a,b)-origin)/size)
                    cuts.extend(t for k in range(first,last+1) if 1e-12<(t:=(origin+k*size-a)/(b-a))<1-1e-12)
                cuts=sorted(set(cuts))
                for ta,tb in zip(cuts,cuts[1:]):
                    tm=(ta+tb)/2;px=xa+dx*tm;py=ya+dy*tm
                    key=(min(nx-1,max(0,math.floor((px-x0)/size))),min(ny-1,max(0,math.floor((py-y0)/size))))
                    if key not in lookup:
                        options=[(c,r) for c in [key[0],key[0]-1,key[0]+1] for r in [key[1],key[1]-1,key[1]+1] if (c,r) in lookup and shape(lookup[c,r]['geometry']).distance(Point(px,py))<1e-5]
                        if not options:raise AssertionError('Grid allocation outside boundary')
                        key=min(options)
                    lookup[key]['lengths'][source['group']]+=length*(tb-ta)/1000
                    waysets[key].add(source['way'])
    for key,c in lookup.items():c['ways']=len(waysets[key]);c['way_ids']=sorted(waysets[key],key=int)
    total=sum(g.length for g in clipped)/1000
    actual=sum(sum(c['lengths'].values()) for c in cells)
    if abs(total-actual)>max(.00001,total*1e-8):raise AssertionError(f'Length conservation failed: {actual} vs {total}')
    if abs(sum(c['area'] for c in cells)-boundary.area/1e6)>1e-7:raise AssertionError('Area conservation failed')
    return cells

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--refresh',action='store_true');args=parser.parse_args()
    if args.refresh:refresh()
    raw_path=ROOT/'data/erbil_raw_osm.json';raw=json.loads(raw_path.read_text(encoding='utf-8'))
    ways=[w for w in raw['elements'] if w.get('type')=='way' and w.get('tags',{}).get('highway') in CLASSES and len(w.get('geometry',[]))>=2]
    extent=raw.get('extract_extent',EXTENT)
    definitions,ring150,citadel=studies(ways,project,unproject,extent)
    outer=next(study for study in definitions if study.id=='ring150')
    coverage=outer.polygon
    boundary_set={
        study.id: {'geometry':mapping(study.polygon),'definition':study.info}
        for study in definitions
    }
    boundary_fingerprint=hashlib.sha256(json.dumps(boundary_set,sort_keys=True,separators=(',',':')).encode()).hexdigest()
    records=[];geometries=[]
    for w in ways:
        geom=project(LineString([(p['lon'],p['lat']) for p in w['geometry']])).intersection(coverage)
        for j,part in enumerate(parts(geom)):
            if part.length<.01:continue
            tags=w['tags'];name=tags.get('name:en') or tags.get('name') or ''
            pts=[[round(x,3),round(y,3)] for x,y in part.coords]
            records.append({'id':f'{w["id"]}-{j}','way':str(w['id']),'name':name,'names':{'native':tags.get('name',''),'en':tags.get('name:en',''),'ckb':tags.get('name:ckb',''),'ku':tags.get('name:ku','')},'tags':{k:tags[k] for k in ['access','surface','maxspeed','lanes','oneway','bridge','tunnel'] if k in tags},'class':tags['highway'],'group':group(tags['highway']),'length':part.length/1000,'points':pts,'bounds':list(part.bounds)})
            geometries.append(part)
    areas={};downloads=ROOT/'dist/downloads';downloads.mkdir(parents=True,exist_ok=True)
    index=STRtree(geometries)
    for study in definitions:
        aid,poly=study.id,study.polygon
        length_by_group={g:0.0 for g in GROUPS};class_lengths=collections.defaultdict(float);waysets=collections.defaultdict(set)
        candidates=(range(len(records)) if aid=='ring150' else sorted(index.query(poly,predicate='intersects')))
        zone_geometries=[];zone_records=[]
        for i in candidates:
            rec=records[i]
            geom=geometries[i] if aid=='ring150' else geometries[i].intersection(poly)
            m=geom.length
            if m>0:
                zone_geometries.append(geom);zone_records.append(rec)
                length_by_group[rec['group']]+=m/1000;class_lengths[rec['class']]+=m/1000;waysets[rec['group']].add(rec['way'])
        area={'id':aid,'name':{'en':study.en,'ckb':study.ckb},'description':study.description,
              'boundary_info':study.info,'geometry':mapping(poly),'area':poly.area/1e6,
              'totals':length_by_group,'class_lengths':dict(class_lengths),'way_counts':{k:len(v) for k,v in waysets.items()},
              'bounds':list(poly.bounds),'grids':{}}
        for size in [250,500,1000]:
            area['grids'][str(size)]=grids(zone_geometries,zone_records,poly,size,already_clipped=True)
            features=[]
            for c in area['grids'][str(size)]:
                prop={k:v for k,v in c.items() if k not in ['geometry','center','lengths','way_ids']}
                prop.update({k+'_km':v for k,v in c['lengths'].items()})
                prop.update({'study_area_id':aid,'boundary_kind':study.info['kind'],'road_km':sum(c['lengths'].values()),'density_km_km2':sum(c['lengths'].values())/c['area']})
                features.append({'type':'Feature','properties':prop,'geometry':mapping(unproject(shape(c['geometry'])))})
            compact(downloads/f'{aid}_density_{size}m.geojson',{'type':'FeatureCollection','features':features})
        areas[aid]=area
        compact(downloads/f'{aid}_boundary.geojson',{'type':'FeatureCollection','features':[{'type':'Feature','properties':{'name':study.en,'definition':study.description,'study_area_id':aid,'boundary_set_sha256':boundary_fingerprint,**boundary_metadata(study.info)},'geometry':mapping(unproject(poly))}]})
        print(aid,'area km2',round(area['area'],4),'road km',round(sum(length_by_group.values()),4),'cells',{k:len(v) for k,v in area['grids'].items()},flush=True)
    road_features=[{'type':'Feature','properties':{k:v for k,v in r.items() if k not in ['points','bounds']},'geometry':mapping(unproject(g))} for r,g in zip(records,geometries)]
    compact(downloads/'erbil_roads.geojson',{'type':'FeatureCollection','features':road_features})
    compact(downloads/'ring150_mapped_arc.geojson',{'type':'FeatureCollection','features':[
        {'type':'Feature','properties':{'name':'150 Meter Street','role':'observed_osm_mainline'},
         'geometry':mapping(unproject(g))} for g in ring150]})
    modeled=outer.info['modeled_geometry']
    compact(downloads/'ring150_modeled_closure.geojson',{'type':'FeatureCollection','features':[
        {'type':'Feature','properties':{'name':'Hypothetical 150 m study closure','role':'modeled_boundary_closure',
          'counts_as_road':False,'length_km':outer.info['modeled_km'],'boundary_set_sha256':boundary_fingerprint},
         'geometry':mapping(unproject(shape(modeled)))}] if modeled else []})
    timestamp=raw.get('osm3s',{}).get('timestamp_osm_base','unknown')
    meta={
        'project':'Erbil Road Density Atlas','source':'OpenStreetMap contributors',
        'source_url':'https://www.openstreetmap.org/copyright',
        'retrieval_source':raw.get('retrieval_source','https://download.geofabrik.de/asia/iraq.html'),
        'osm_timestamp':timestamp,'prepared_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'raw_sha256':hashlib.sha256(raw_path.read_bytes()).hexdigest(),
        'boundary_version':BOUNDARY_VERSION,'boundary_set_sha256':boundary_fingerprint,
        'coverage_area_id':'ring150','projection':'EPSG:32638',
        'units':{'length':'km','area':'km²','density':'km/km²'},
        'boundary_definition':outer.description,
        'study_boundaries':{study.id:{**boundary_metadata(study.info),'description':study.description} for study in definitions},
        'road_definition':'Mapped motor-road carriageway centerlines including service and private roads. Separate physical carriageways are counted separately; lanes and duplicate routing directions are not multiplied. Paths, cycleways, tracks and construction are excluded. A modeled closure is a boundary only and is never a road record.',
        'grid_definition':'Square 250 m, 500 m and 1000 m grids in UTM 38N. Each boundary cell uses its actual clipped area. Shared boundary line fragments are allocated once.',
        'quality_status':'Automated topology and length/area balance checks passed. No independent field validation has been performed.',
        'limitations':['OSM completeness varies.','Interpret the 150 m interior as a boundary scenario, not a survey or an approved route.','The ring interiors are nested totals, not disjoint belts. Labels are road names, not radii.','Density describes mapped infrastructure supply, not congestion, capacity, safety or accessibility.'],
        'extract_extent':extent,'feature_count':len(records),'coverage_road_km':sum(r['length'] for r in records),
        'geometry_scope':'Mapped road records are clipped to the modeled 150 m interior; area totals clip that inventory again to the selected study boundary.'
    }
    compact(ROOT/'dist/data/atlas.json',{'meta':meta,'areas':areas,'roads':records,
        'landmarks':[{'name':{'en':'Erbil Citadel','ckb':'قەڵای هەولێر'},'xy':list(citadel.coords[0])}]})
    compact(downloads/'metadata.json',meta)
    with (downloads/'road_class_summary.csv').open('w',encoding='utf-8-sig',newline='') as f:
        wr=csv.writer(f);wr.writerow(['area','road_class','road_km'])
        for aid,a in areas.items():
            for cls,km in a['class_lengths'].items():wr.writerow([aid,cls,f'{km:.6f}'])
    print('Data preparation and conservation checks passed.',flush=True)
    for name in ('corridor150_boundary.geojson', *(f'corridor150_density_{s}m.geojson' for s in (250,500,1000))):
        (downloads/name).unlink(missing_ok=True)
    if __package__:
        from .build_map_assets import build as build_map_assets
    else:
        from build_map_assets import build as build_map_assets
    build_map_assets(ROOT)

if __name__=='__main__':main()

