import csv,io,itertools,json,math,pathlib,sys,threading,unittest,urllib.request,urllib.error
ROOT=pathlib.Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT))
from analysis import Atlas,GROUPS
from app import make_handler
from http.server import ThreadingHTTPServer

class AnalysisChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):cls.atlas=Atlas()
    def test_every_grid_conserves_length_and_area(self):
        for area in self.atlas.data['areas']:
            for size in [250,500,1000]:
                for n in range(5):
                    for groups in itertools.combinations(GROUPS,n):
                        r=self.atlas.analyze(area,size,groups)
                        self.assertAlmostEqual(sum(c['road_km'] for c in r['cells']),r['metrics']['road_km'],7)
                        self.assertAlmostEqual(sum(c['area_km2'] for c in r['cells']),r['metrics']['area_km2'],7)
                        self.assertAlmostEqual(r['metrics']['density'],r['metrics']['road_km']/r['metrics']['area_km2'],10)
    def test_dataset_date_and_real_inventory(self):
        d=self.atlas.data
        self.assertRegex(d['meta']['osm_timestamp'],r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$')
        self.assertGreater(len(d['roads']),10000)
        self.assertAlmostEqual(sum(r['length'] for r in d['roads']),d['meta']['coverage_road_km'],7)
        self.assertEqual(d['meta']['projection'],'EPSG:32638')
    def test_150m_enclosure_is_explicit_and_populated(self):
        d=self.atlas.data
        self.assertNotIn('corridor150',d['areas'])
        self.assertEqual(list(d['areas']),['ring60','ring100','erbil','ring150','central'])
        self.assertEqual(d['meta']['coverage_area_id'],'ring150')
        boundary=d['areas']['ring150']['boundary_info']
        self.assertEqual(boundary['kind'],'modeled')
        self.assertGreater(boundary['modeled_km'],0)
        self.assertFalse(boundary['modeled_counts_as_road'])
        self.assertGreater(self.atlas.analyze('ring150')['metrics']['road_km'],5000)
        self.assertTrue(any(r['names'].get('native') for r in d['roads'] if r['name']=='150 Meter Street'))
    def test_category_filter_and_no_categories(self):
        base=self.atlas.analyze();without=self.atlas.analyze(groups=['major','secondary','local'])
        self.assertAlmostEqual(base['metrics']['road_km']-without['metrics']['road_km'],base['group_km']['service'],7)
        empty=self.atlas.analyze(groups=[])
        self.assertEqual(empty['metrics']['density'],0)
        self.assertEqual(empty['metrics']['road_km'],0)
        self.assertAlmostEqual(empty['metrics']['zero_road_area_km2'],base['metrics']['area_km2'],7)
    def test_small_edge_cells_are_not_ranked(self):
        for size in [250,500,1000]:
            r=self.atlas.analyze(grid=size)
            self.assertTrue(all(c['coverage']>=.25 for c in r['top_cells']))
    def test_invalid_parameters(self):
        for args in [{'area':'baghdad'},{'grid':400},{'groups':['railway']},{'threshold':-1}]:
            with self.assertRaises(ValueError):self.atlas.analyze(**args)

class LocalApiChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server=ThreadingHTTPServer(('127.0.0.1',0),make_handler(Atlas()))
        cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True);cls.thread.start()
        cls.base='http://127.0.0.1:'+str(cls.server.server_address[1])
    @classmethod
    def tearDownClass(cls):cls.server.shutdown();cls.server.server_close();cls.thread.join()
    def get(self,path):return urllib.request.urlopen(self.base+path,timeout=10)
    def test_health_config_and_analysis(self):
        self.assertEqual(json.load(self.get('/api/health'))['engine'],'Python')
        self.assertEqual(json.load(self.get('/api/config'))['default_grid_m'],500)
        d=json.load(self.get('/api/analysis?area=central&grid=250&groups=local'))
        self.assertEqual(d['area_id'],'central');self.assertEqual(d['groups'],['local'])
        self.assertGreater(d['metrics']['density'],0)
    def test_sorani_csv_and_filtered_columns(self):
        raw=self.get('/api/cells.csv?area=erbil&grid=500&groups=local&lang=ckb').read()
        self.assertTrue(raw.startswith(b'\xef\xbb\xbf'))
        rows=list(csv.reader(io.StringIO(raw.decode('utf-8-sig'))))
        self.assertEqual(rows[0][0],'خانە');self.assertEqual(len(rows)-1,len(Atlas().analyze()['cells']))
        for row in rows[1:]:
            self.assertEqual(float(row[5]),0);self.assertEqual(float(row[6]),0);self.assertEqual(float(row[8]),0)
            self.assertAlmostEqual(float(row[2]),float(row[7]),7)
    def test_api_rejects_invalid_grid(self):
        with self.assertRaises(urllib.error.HTTPError) as ctx:self.get('/api/analysis?grid=1')
        self.assertEqual(ctx.exception.code,400)
    def test_no_routing_or_simulation_api(self):
        with self.assertRaises(urllib.error.HTTPError) as ctx:self.get('/api/route')
        self.assertEqual(ctx.exception.code,404)

try:
    from shapely.geometry import LineString,Point,box,shape
    from tools.prepare_data import grids
    GIS=True
except ImportError:GIS=False

@unittest.skipUnless(GIS,'Optional GIS packages are needed for geometry checks')
class GeometryChecks(unittest.TestCase):
    def test_known_crossing_lines_not_double_counted_on_grid_boundaries(self):
        lines=[LineString([(0,500),(1000,500)]),LineString([(500,0),(500,1000)])]
        rec=[{'group':'local','way':'1'},{'group':'major','way':'2'}]
        cells=grids(lines,rec,box(0,0,1000,1000),500)
        self.assertEqual(len(cells),4)
        self.assertAlmostEqual(sum(sum(c['lengths'].values()) for c in cells),2,10)
        self.assertAlmostEqual(sum(c['area'] for c in cells),1,10)
    def test_actual_clipped_area_and_weighted_density(self):
        lines=[LineString([(0,500),(1000,500)]),LineString([(500,0),(500,1000)])]
        rec=[{'group':'local','way':'1'},{'group':'major','way':'2'}]
        cells=grids(lines,rec,box(0,0,750,1000),500)
        total=sum(sum(c['lengths'].values()) for c in cells);area=sum(c['area'] for c in cells)
        self.assertAlmostEqual(total,1.75,10);self.assertAlmostEqual(area,.75,10)
        unweighted=sum(sum(c['lengths'].values())/c['area'] for c in cells)/len(cells)
        self.assertNotAlmostEqual(unweighted,total/area,5)
    def test_rings_are_nested_and_only_the_outer_ring_has_a_closure(self):
        atlas=Atlas()
        zones=[atlas.data['areas'][key] for key in ('ring60','ring100','erbil','ring150')]
        shapes=[shape(zone['geometry']) for zone in zones]
        for i, width in enumerate((60,100,120,150)):
            self.assertEqual(zones[i]['boundary_info']['ring_name_m'],width)
            self.assertEqual(zones[i]['boundary_info']['kind'],'modeled' if width==150 else 'mapped')
            if i>0:self.assertTrue(shapes[i].contains(shapes[i-1]))
        self.assertTrue(shapes[0].contains(Point(atlas.data['landmarks'][0]['xy'])))
        observed=shape(zones[-1]['boundary_info']['observed_geometry'])
        modeled=shape(zones[-1]['boundary_info']['modeled_geometry'])
        self.assertEqual(observed.coords[0],modeled.coords[-1])
        self.assertEqual(observed.coords[-1],modeled.coords[0])
        self.assertAlmostEqual(shapes[-1].length,observed.length+modeled.length,6)
        self.assertAlmostEqual(modeled.length/1000,zones[-1]['boundary_info']['modeled_km'],8)

    def test_closure_is_exported_separately_and_all_road_ids_are_archived(self):
        raw=json.loads((ROOT/'data/erbil_raw_osm.json').read_bytes())
        ids={str(w['id']) for w in raw['elements'] if w['tags']['highway'] not in ('proposed','construction')}
        atlas=Atlas()
        self.assertTrue(all(road['way'] in ids for road in atlas.data['roads']))
        closure=json.loads((ROOT/'dist/downloads/ring150_modeled_closure.geojson').read_bytes())['features']
        self.assertEqual(len(closure),1)
        self.assertFalse(closure[0]['properties']['counts_as_road'])
        self.assertEqual(closure[0]['properties']['role'],'modeled_boundary_closure')
        roads=json.loads((ROOT/'dist/downloads/erbil_roads.geojson').read_bytes())['features']
        self.assertTrue(all(f['properties']['way'] in ids for f in roads))
        boundary=json.loads((ROOT/'dist/downloads/ring150_boundary.geojson').read_bytes())['features'][0]
        self.assertEqual(boundary['properties']['kind'],'modeled')
    def test_supplied_geometry_is_valid(self):
        atlas=Atlas()
        for a in atlas.data['areas'].values():
            self.assertTrue(shape(a['geometry']).is_valid)
            for cells in a['grids'].values():self.assertTrue(all(shape(c['geometry']).is_valid for c in cells))
        self.assertTrue(all(LineString(r['points']).is_valid for r in atlas.data['roads']))

if __name__=='__main__':unittest.main()

