export const GROUPS=['major','secondary','local','service'];
export const COLORS=['#e5eeea','#b8d6ce','#7fb6a9','#479585','#17695f'];
export const GROUP_COLORS={major:'#ffcb66',secondary:'#70d5f4',local:'#f5fbff',service:'#acbdcf'};
export function band(value){return value<5?0:value<10?1:value<15?2:value<20?3:4;}
export function analyze(data,areaId,grid,groups,threshold=20){
 const area=data.areas[areaId];if(!area||!area.grids[String(grid)])throw new Error('Invalid area or grid');
 if(groups.some(g=>!GROUPS.includes(g)))throw new Error('Invalid group');
 const histogram=Array(5).fill(0);
 const cells=area.grids[String(grid)].map(c=>{const road=groups.reduce((a,g)=>a+c.lengths[g],0),density=road/c.area;histogram[band(density)]+=c.area;return{id:c.id,road_km:road,area_km2:c.area,density,coverage:c.coverage,lengths:c.lengths};});
 const road=groups.reduce((a,g)=>a+area.totals[g],0),sorted=cells.map(c=>c.density).sort((a,b)=>a-b),n=sorted.length;
 return{area_id:areaId,grid_m:Number(grid),groups,threshold,metrics:{road_km:road,area_km2:area.area,density:road/area.area,cell_count:cells.length,zero_road_area_km2:cells.filter(c=>c.road_km<1e-10).reduce((a,c)=>a+c.area_km2,0),threshold_area_km2:cells.filter(c=>c.density>=threshold).reduce((a,c)=>a+c.area_km2,0),median_cell_density:n%2?sorted[(n-1)/2]:(sorted[n/2-1]+sorted[n/2])/2,edge_cell_count:cells.filter(c=>c.coverage<.25).length,length_balance_km:cells.reduce((a,c)=>a+c.road_km,0)-road},cells,top_cells:cells.filter(c=>c.coverage>=.25).sort((a,b)=>b.density-a.density||a.id.localeCompare(b.id)).slice(0,10),histogram_area_km2:histogram,group_km:Object.fromEntries(GROUPS.map(g=>[g,groups.includes(g)?area.totals[g]:0])),snapshot:data.meta.osm_timestamp};
}
export function pointInRing(p,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
export function pointInGeometry(p,g){const polygons=g.type==='Polygon'?[g.coordinates]:g.coordinates;return polygons.some(poly=>pointInRing(p,poly[0])&&!poly.slice(1).some(r=>pointInRing(p,r)));}


export function compareCells(cells,aId,bId){
 const a=cells.find(c=>c.id===aId),b=cells.find(c=>c.id===bId);
 if(!a||!b)return null;
 return {a,b,same:a.id===b.id,difference:a.density-b.density,percent:b.density===0?null:(a.density/b.density-1)*100};
}
