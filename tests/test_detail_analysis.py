"""Independent known-geometry checks for custom areas and source-aware counts."""
import csv,io,json,math,pathlib,sys,threading,unittest,urllib.request,urllib.error,zipfile
ROOT=pathlib.Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT))
try:
 from detail_analysis import DetailEngine,MAX_CELLS
 from shapely.geometry import box,mapping,Point
 import shapely
 from pyproj import Transformer
 GIS=True
except ImportError:GIS=False

if GIS:
 from analysis import Atlas
 from app import make_handler
 from http.server import ThreadingHTTPServer
 class FakeAtlas:
  def __init__(self):
   x=400000;y=4000000
   geometry=mapping(box(x,y,x+1000,y+1000))
   def road(way,points,name='',group='local',cls='residential',tags=None):return {'way':way,'id':way+'-0','points':[[x+a,y+b] for a,b in points],'name':name,'names':{'native':name},'group':group,'class':cls,'length':0,'tags':tags or {}}
   roads=[road('1',[(-100,250),(1100,250)],'Street A','local'),road('2',[(500,-100),(500,1100)],'Street B','major','primary',{'surface':'asphalt','maxspeed':'50'}),road('3',[(0,750),(500,750)],'Street A','local')]
   self.data={'roads':roads,'areas':{'erbil':{'id':'erbil','name':{'en':'Test','ckb':'تاقیکردنەوە'},'geometry':geometry,'grids':{'500':[{'id':f'500-{row:02d}-{col:02d}','row':row,'col':col,'geometry':mapping(box(x+col*500,y+row*500,x+(col+1)*500,y+(row+1)*500))} for row in range(2) for col in range(2)]} }},'meta':{'raw_sha256':'a'*64,'osm_timestamp':'2026-11-11T21:22:47Z'}}

@unittest.skipUnless(GIS,'GIS dependencies required')
class CustomGeometryChecks(unittest.TestCase):
 def setUp(self):self.engine=DetailEngine(FakeAtlas(),raw_path=False);self.origin=[400000,4000000]
 def rectangle(self,a,b):return {'kind':'rectangle','corners':[[self.origin[0]+a[0],self.origin[1]+a[1]],[self.origin[0]+b[0],self.origin[1]+b[1]]]}
 def analyze(self,s,**kwargs):return self.engine.analyze({'selection':s,'grid_m':250,'radius_m':100,**kwargs})
 def test_rectangle_clips_not_whole_way_length(self):
  r=self.analyze(self.rectangle((0,0),(750,1000)))
  self.assertAlmostEqual(r['metrics']['road_km'],2.25,10)
  self.assertAlmostEqual(r['metrics']['area_km2'],.75,10)
  self.assertAlmostEqual(r['metrics']['density'],3,10)
  self.assertEqual(r['metrics']['way_count'],3);self.assertEqual(r['metrics']['entry_count'],2)
  self.assertAlmostEqual(sum(w['length_km'] for w in r['ways']),2.25,10)
 def test_coverage_is_reported_and_uncovered_area_not_denominator(self):
  r=self.analyze(self.rectangle((-500,0),(500,1000)))
  self.assertAlmostEqual(r['metrics']['coverage_percent'],50,10)
  self.assertAlmostEqual(r['metrics']['requested_area_km2'],1,10)
  self.assertAlmostEqual(r['metrics']['area_km2'],.5,10)
  self.assertAlmostEqual(r['metrics']['road_km'],2,10)
 def test_square_has_equal_sides(self):
  s=self.rectangle((0,0),(300,500));s['kind']='square';r=self.analyze(s)
  self.assertAlmostEqual(r['metrics']['area_km2'],.25,10)
 def test_concave_polygon_and_hole_clip_exactly(self):
  x,y=self.origin
  shell=[[x,y],[x+1000,y],[x+1000,y+1000],[x+500,y+1000],[x+500,y+500],[x,y+500],[x,y]]
  r=self.analyze({'kind':'polygon','geometry':{'type':'Polygon','coordinates':[shell]}})
  self.assertAlmostEqual(r['metrics']['area_km2'],.75,10)
  self.assertAlmostEqual(r['metrics']['road_km'],2.0,10)
  shell=[[x,y],[x+1000,y],[x+1000,y+1000],[x,y+1000],[x,y]]
  hole=[[x+400,y+200],[x+600,y+200],[x+600,y+300],[x+400,y+300],[x+400,y+200]]
  r=self.analyze({'kind':'polygon','geometry':{'type':'Polygon','coordinates':[shell,hole]}})
  self.assertAlmostEqual(r['metrics']['area_km2'],.98,10)
  self.assertAlmostEqual(r['metrics']['road_km'],2.2,10)
 def test_circle_uses_actual_clipped_chords(self):
  center=[400500,4000250];r=self.analyze({'kind':'circle','center':center,'radius_m':100},grid_m=25)
  self.assertAlmostEqual(r['metrics']['road_km'],.4,8)
  self.assertLess(abs(r['metrics']['area_km2']-math.pi*.1*.1),1e-6)
  self.assertLess(r['selection']['polygon_area_relative_error'],.00003)
 def test_grid_shared_boundary_not_counted_twice_and_window_formula(self):
  r=self.analyze(self.rectangle((0,0),(1000,1000)))
  self.assertAlmostEqual(sum(c['road_km'] for c in r['cells']),2.5,10)
  self.assertAlmostEqual(sum(c['area_km2'] for c in r['cells']),1,10)
  self.assertAlmostEqual(sum(r['orientation']['length_km']),2.5,10)
  for c in r['cells']:self.assertAlmostEqual(c['neighborhood_density'],c['neighborhood_road_km']/c['neighborhood_area_km2'],10)
 def test_filters_and_zero_roads_preserve_area(self):
  r=self.analyze(self.rectangle((0,0),(1000,1000)),groups=['major']);self.assertAlmostEqual(r['metrics']['road_km'],1,10);self.assertEqual(r['metrics']['way_count'],1)
  z=self.analyze(self.rectangle((0,0),(1000,1000)),groups=[]);self.assertEqual(z['metrics']['road_km'],0);self.assertEqual(z['metrics']['entry_count'],0);self.assertEqual(z['metrics']['area_km2'],1)
  self.assertTrue(all(c['neighborhood_density']==0 for c in z['cells']))
 def test_invalid_self_crossing_outside_and_nonfinite_rejected(self):
  x,y=self.origin
  for s in [{'kind':'polygon','geometry':{'type':'Polygon','coordinates':[[[x,y],[x+1000,y+1000],[x,y+1000],[x+1000,y],[x,y]]]}},self.rectangle((3000,3000),(4000,4000)),{'kind':'circle','center':[float('nan'),y],'radius_m':100}]:
   with self.assertRaises(ValueError):self.analyze(s)
 def test_fixed_cell_preserves_original_shared_grid_line_ownership(self):
  r=self.analyze({'kind':'cell','area':'erbil','grid':500,'id':'500-00-00'})
  # The vertical line x=500 belongs to the cell east of this one.
  self.assertAlmostEqual(r['metrics']['road_km'],.5,10)
  self.assertEqual(r['metrics']['way_count'],1)
  neighbor=self.analyze({'kind':'cell','area':'erbil','grid':500,'id':'500-00-01'})
  self.assertAlmostEqual(neighbor['metrics']['road_km'],1,10)

 def test_export_preserves_all_rows_and_wgs84_geometry(self):
  r=self.analyze(self.rectangle((0,0),(750,1000)));raw=self.engine.export_package(r)
  with zipfile.ZipFile(io.BytesIO(raw)) as z:
   self.assertIsNone(z.testzip());rows=list(csv.reader(io.StringIO(z.read('road_ways.csv').decode('utf-8-sig'))));self.assertEqual(len(rows),4)
   geo=json.loads(z.read('clipped_roads.geojson'));self.assertEqual(len(geo['features']),3)
   fwd=Transformer.from_crs(4326,32638,always_xy=True)
   from shapely.geometry import shape
   for f in geo['features']:
    self.assertAlmostEqual(shapely.transform(shape(f['geometry']),fwd.transform,interleaved=False).length/1000,f['properties']['length_km'],8)
 def test_cache_keys_include_boundary_groups_and_radius(self):
  s=self.rectangle((0,0),(750,1000));r=self.analyze(s);self.assertIs(r,self.analyze(s));self.assertNotEqual(r['analysis_id'],self.analyze(s,groups=['major'])['analysis_id']);self.assertNotEqual(r['analysis_id'],self.analyze(s,radius_m=200)['analysis_id'])

@unittest.skipUnless(GIS,'GIS dependencies required')
class RealDataDetailChecks(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.atlas=Atlas();cls.engine=DetailEngine(cls.atlas)
 def test_selected_cell_agrees_with_archived_inventory_with_coordinate_rounding_tolerance(self):
  for area,size in [('ring60',500),('ring100',500),('erbil',500),('ring150',500),('central',250)]:
   c=next(c for c in self.atlas.data['areas'][area]['grids'][str(size)] if c['coverage']>.99)
   r=self.engine.analyze({'selection':{'kind':'cell','area':area,'grid':size,'id':c['id']},'grid_m':'auto','radius_m':100})
   self.assertAlmostEqual(r['metrics']['area_km2'],c['area'],9)
   self.assertLess(abs(r['metrics']['road_km']-sum(c['lengths'].values())),.0001)
   self.assertTrue(all(abs(r['qa'][k])<1e-7 for k in ['length_balance_km','area_balance_km2','category_balance_km','orientation_balance_km']))
 def test_outer_study_analysis_matches_mapped_totals_and_exports_model_separately(self):
  r=self.engine.analyze({'selection':{'kind':'study','area':'ring150'},'grid_m':'auto','radius_m':250})
  overview=self.atlas.analyze('ring150')['metrics']
  self.assertAlmostEqual(r['metrics']['road_km'],overview['road_km'],6)
  self.assertAlmostEqual(r['metrics']['area_km2'],overview['area_km2'],8)
  self.assertTrue(r['boundary_provenance']['uses_modeled_boundary'])
  self.assertFalse(r['boundary_provenance']['modeled_boundary_counts_as_road'])
  with zipfile.ZipFile(io.BytesIO(self.engine.export_package(r))) as z:
   self.assertIsNone(z.testzip())
   modeled=json.loads(z.read('modeled_boundary.geojson'))['features'][0]
   self.assertFalse(modeled['properties']['counts_as_road'])
   self.assertNotIn('way_id', modeled['properties'])
   roads=json.loads(z.read('clipped_roads.geojson'))['features']
   self.assertAlmostEqual(sum(f['properties']['length_km'] for f in roads),overview['road_km'],6)
 def test_local_post_api_and_invalid_geometry(self):
  server=ThreadingHTTPServer(('127.0.0.1',0),make_handler(self.atlas));thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();base='http://127.0.0.1:'+str(server.server_address[1])
  def post(path,obj):return urllib.request.urlopen(urllib.request.Request(base+path,data=json.dumps(obj).encode(),headers={'Content-Type':'application/json'}),timeout=30)
  try:
   body={'selection':{'kind':'cell','area':'erbil','grid':500,'id':'500-13-11'},'grid_m':100}
   r=json.load(post('/api/detail',body));self.assertEqual(r['metrics']['way_count'],126)
   z=post('/api/detail/export',{'analysis_id':r['analysis_id']}).read();self.assertTrue(zipfile.is_zipfile(io.BytesIO(z)))
   with self.assertRaises(urllib.error.HTTPError) as caught:post('/api/detail',{'selection':{'kind':'bogus'}})
   self.assertEqual(caught.exception.code,400)
  finally:server.shutdown();server.server_close();thread.join()

if __name__=='__main__':unittest.main()
