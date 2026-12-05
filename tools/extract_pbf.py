"""Extract the archived Erbil ways from an official Geofabrik Iraq PBF.
Optional dependency: python -m pip install osmium==4.3.2
Run: python tools/extract_pbf.py path/to/iraq.osm.pbf
Then: python tools/prepare_data.py
"""
from __future__ import annotations
import argparse,json,pathlib
try:import osmium
except ImportError:raise SystemExit('Install the optional PBF reader: python -m pip install osmium==4.3.2')
ROOT=pathlib.Path(__file__).resolve().parents[1]
EXTENT=[43.86,36.07,44.20,36.34]
CLASSES={'motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street','service','motorway_link','trunk_link','primary_link','secondary_link','tertiary_link','construction'}
class Extract(osmium.SimpleHandler):
 def __init__(self):super().__init__();self.ways=[]
 def way(self,w):
  if w.tags.get('highway') not in CLASSES:return
  west,south,east,north=EXTENT
  if not any(west<=n.lon<=east and south<=n.lat<=north for n in w.nodes):return
  self.ways.append({'type':'way','id':w.id,'tags':dict(w.tags),'nodes':[n.ref for n in w.nodes],'geometry':[{'lon':n.lon,'lat':n.lat} for n in w.nodes]})
def main():
 parser=argparse.ArgumentParser();parser.add_argument('pbf',type=pathlib.Path);parser.add_argument('--output',type=pathlib.Path,default=ROOT/'data/erbil_raw_osm.json');args=parser.parse_args()
 reader=osmium.io.Reader(str(args.pbf));timestamp=reader.header().get('osmosis_replication_timestamp');reader.close()
 if not timestamp:raise SystemExit('Missing PBF replication timestamp; review source before continuing.')
 handler=Extract();handler.apply_file(str(args.pbf),locations=True)
 raw={'osm3s':{'timestamp_osm_base':timestamp},'retrieval_source':'https://download.geofabrik.de/asia/iraq.html','extract_extent':EXTENT,'elements':handler.ways}
 args.output.parent.mkdir(parents=True,exist_ok=True);args.output.write_text(json.dumps(raw,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
 print(f'Saved {len(handler.ways)} source ways, timestamp {timestamp}, to {args.output}')
 print('Construction ways may be archived for source review; prepare_data.py excludes them from measured roads.')
if __name__=='__main__':main()
