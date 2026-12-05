"""Projection, road groups and metric grid allocation for Detailed Analysis."""
from __future__ import annotations

import math
import warnings

from pyproj import Transformer
from shapely.geometry import Point, box, mapping, shape
from shapely.ops import transform

FWD=Transformer.from_crs(4326,32638,always_xy=True)
REV=Transformer.from_crs(32638,4326,always_xy=True)
CLASSES={'motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street','service','motorway_link','trunk_link','primary_link','secondary_link','tertiary_link'}
GROUPS=['major','secondary','local','service']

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
