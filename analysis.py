"""Road density statistics. Uses the exact lengths and clipped areas prepared by Python GIS tools."""
from __future__ import annotations
import json,pathlib,statistics

ROOT=pathlib.Path(__file__).resolve().parent
GROUPS=['major','secondary','local','service']
BINS=[0,5,10,15,20,float('inf')]

class Atlas:
    def __init__(self,path=None):
        self.data=json.loads(pathlib.Path(path or ROOT/'dist/data/atlas.json').read_text(encoding='utf-8'))

    def analyze(self,area='erbil',grid=500,groups=None,threshold=20):
        if area not in self.data['areas']:raise ValueError('Unknown study area')
        if str(grid) not in self.data['areas'][area]['grids']:raise ValueError('Grid must be 250, 500 or 1000 metres')
        groups=GROUPS if groups is None else list(dict.fromkeys(groups))
        if any(g not in GROUPS for g in groups):raise ValueError('Unknown road group')
        if not 0<=float(threshold)<=1000:raise ValueError('Invalid density threshold')
        source=self.data['areas'][area];cells=[]
        histogram=[0.0]*5
        for c in source['grids'][str(grid)]:
            length=sum(c['lengths'][g] for g in groups);density=length/c['area']
            cells.append({'id':c['id'],'road_km':length,'area_km2':c['area'],'density':density,'coverage':c['coverage'],'lengths':c['lengths']})
            index=next(i for i in range(5) if BINS[i]<=density<BINS[i+1]);histogram[index]+=c['area']
        road=sum(source['totals'][g] for g in groups);area_km2=source['area']
        eligible=[c for c in cells if c['coverage']>=.25]
        ranking=sorted(eligible,key=lambda c:(-c['density'],c['id']))[:10]
        return {'area_id':area,'grid_m':int(grid),'groups':groups,'threshold':float(threshold),'metrics':{'road_km':road,'area_km2':area_km2,'density':road/area_km2,'cell_count':len(cells),'zero_road_area_km2':sum(c['area_km2'] for c in cells if c['road_km']<1e-10),'threshold_area_km2':sum(c['area_km2'] for c in cells if c['density']>=threshold),'median_cell_density':statistics.median(c['density'] for c in cells),'edge_cell_count':sum(c['coverage']<.25 for c in cells),'length_balance_km':sum(c['road_km'] for c in cells)-road},'cells':cells,'top_cells':ranking,'histogram_area_km2':histogram,'group_km':{g:source['totals'][g] if g in groups else 0 for g in GROUPS},'snapshot':self.data['meta']['osm_timestamp']}

