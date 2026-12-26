// Depo kökünden: node tools/build_europe.js
// Gerekenler: npm i topojson-server topojson-client topojson-simplify polylabel ; geo/ içinde Natural Earth admin-1 (10m) ve world.json
const fs=require('fs'),R=m=>require('../node_modules/'+m);
const ts=R('topojson-server'),tc=R('topojson-client'),tp=R('topojson-simplify');let pl=null;
// id, ad, ülke(iso2), lon, lat, nüfus(bin, yaklaşık kentsel bölge)
const C=JSON.parse(fs.readFileSync('tools/europe-cities.json'));
const rad=Math.PI/180,L0=15*rad,P0=52*rad;
const raw=(lo,la)=>{const l=lo*rad-L0,p=la*rad,k=Math.sqrt(2/(1+Math.sin(P0)*Math.sin(p)+Math.cos(P0)*Math.cos(p)*Math.cos(l)));return[k*Math.cos(p)*Math.sin(l),-k*(Math.cos(P0)*Math.sin(p)-Math.sin(P0)*Math.cos(p)*Math.cos(l))]};
let K=1,OX=0,OY=0;const pr=(lo,la)=>{const[a,b]=raw(lo,la);return[(a-OX)*K,(b-OY)*K]};
const polys=g=>!g?[]:g.type=='Polygon'?[g.coordinates]:g.coordinates;
const area=r=>{let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=(r[j][0]*r[i][1]-r[i][0]*r[j][1]);return Math.abs(s/2)};
const F=JSON.parse(fs.readFileSync('geo/ne_10m_admin_1_states_provinces.geojson')).features;
const byC={};C.forEach(c=>(byC[c[2]]??=[]).push(c));
const units=[];const box=p=>{const x=p[0].reduce((s,q)=>s+q[0],0)/p[0].length,y=p[0].reduce((s,q)=>s+q[1],0)/p[0].length;return x>-11&&x<46&&y>34.7&&y<71.5};
for(const f of F){let iso=f.properties.iso_a2,adm=f.properties.adm0_a3,nm=f.properties.name||'';
  if(adm=='KOS')iso='XK';if(/Crimea|Sevastopol/.test(nm)||/Крым/.test(nm))iso='UA';
  if(iso=='LI')iso='CH';if(iso=='LU')iso='BE';if(['SM','VA'].includes(iso))iso='IT';if(iso=='MC')iso='FR';if(iso=='AD')iso='ES';if(['IM'].includes(iso))iso='GB';if(adm=='FRA')iso='FR';if(adm=='NOR')iso='NO';if(adm=='ALD'||adm=='FIN')iso='FI';
  if(!byC[iso])continue;const ps=polys(f.geometry).filter(p=>iso=='TR'||box(p));if(!ps.length)continue;
  const big=ps.reduce((a,b)=>area(b[0])>area(a[0])?b:a),n=big[0].length,x=big[0].reduce((s,q)=>s+q[0],0)/n,y=big[0].reduce((s,q)=>s+q[1],0)/n;
  if(iso=='RU'&&(x>44.5||y<45.5&&x>41||/Arkhangel|Nenets|Komi/.test(nm)))continue;
  const DE={Bayern:'Münih','Nordrhein-Westfalen':'Köln',Hessen:'Frankfurt','Rheinland-Pfalz':'Frankfurt',Saarland:'Frankfurt','Baden-Württemberg':'Stuttgart',Sachsen:'Leipzig','Sachsen-Anhalt':'Leipzig',Thüringen:'Leipzig',Hamburg:'Hamburg','Schleswig-Holstein':'Hamburg',Niedersachsen:'Hamburg',Bremen:'Hamburg'};
  const force=iso=='DE'?DE[nm]||'Berlin':/Kaliningrad/.test(nm)?'Kaliningrad':0;
  const c=force?C.find(q=>q[1]===force):byC[iso].filter(q=>q[1]!=='Kaliningrad').reduce((a,b)=>{const d=q=>Math.hypot((q[3]-x)*Math.cos(y*rad),q[4]-y);return d(b)<d(a)?b:a});
  units.push({type:'Feature',id:c[0],properties:{},geometry:{type:'MultiPolygon',coordinates:ps}})}
// ölçek: oynanan alanın sınırları
let x0=9,x1=-9,y0=9,y1=-9;for(const u of units)for(const p of u.geometry.coordinates)for(const q of p[0]){const[a,b]=raw(...q);x0=Math.min(x0,a);x1=Math.max(x1,a);y0=Math.min(y0,b);y1=Math.max(y1,b)}
K=4000/(x1-x0);OX=x0;OY=y0;const H=Math.round((y1-y0)*K);
const proj=g=>({type:'MultiPolygon',coordinates:polys(g).map(p=>p.map(r=>r.map(q=>pr(...q))))});
let topo=ts.topology({u:{type:'FeatureCollection',features:units.map(u=>({...u,geometry:proj(u.geometry)}))}},2e5);
topo=tp.presimplify(topo);topo=tp.simplify(topo,14);topo=tp.filter(topo,tp.filterAttachedWeight(topo,60));
const G=topo.objects.u.geometries,path=(cs,z)=>{let o='',px,py,n=0;for(const q of cs){const x=Math.round(q[0]),y=Math.round(q[1]);if(px===undefined)o='M'+x+' '+y+'l';else if(x!==px||y!==py){o+=(n++?' ':'')+(x-px)+' '+(y-py)}px=x;py=y}return n?(o.replace(/ -/g,'-')+(z?'z':'')):''};
const pg=(g,mn)=>polys(g).filter(p=>area(p[0])>=mn).map(p=>p.map(r=>area(r)<mn/2?'':path(r.slice(0,-1),1)).join('')).join('');
(async()=>{pl=(await import('../node_modules/polylabel/polylabel.js')).default;
const prov=[],bord=[];
for(const c of C){const gs=G.filter(g=>g.id===c[0]);if(!gs.length){console.log('YOK',c);continue}
  const m=tc.mergeArcs(topo,gs),g=tc.feature(topo,m).geometry,big=polys(g).reduce((a,b)=>area(b[0])>area(a[0])?b:a),q=pl(big,2),xs=big[0].map(p=>p[0]),ys=big[0].map(p=>p[1]);c.g=m;
  prov.push({id:c[0],n:c[1],d:pg(g,45),x:Math.round(q[0]),y:Math.round(q[1]),b:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)].map(Math.round),r:Math.round(q.distance)})}
// ortak sınırlar
topo.objects.m={type:'GeometryCollection',geometries:C.filter(c=>c.g).map(c=>({...c.g,id:c[0]}))};
const pair={};tc.mesh(topo,topo.objects.m,(a,b)=>{if(a!==b){const k=[a.id,b.id].sort((x,y)=>x-y).join();pair[k]=1}return false});
for(const k in pair){const[a,b]=k.split(',').map(Number),g=tc.mesh(topo,topo.objects.m,(p,q)=>p!==q&&(p.id===a&&q.id===b||p.id===b&&q.id===a));bord.push([a,b,g.coordinates.map(l=>path(l,0)).join('')])}
const id=n=>C.find(c=>c[1]===n)[0],sea=[['Londra','Paris'],['Londra','Brüksel'],['Dublin','Manchester'],['Dublin','Edinburgh'],['Napoli','Palermo'],['Kopenhag','Göteborg'],['Helsinki','Tallinn'],['Atina','Türkiye'],['Napoli','Tiran'],['Kopenhag','Oslo'],['Stockholm','Riga'],['Odesa','Türkiye'],['Marsilya','Barselona'],['Edinburgh','Bergen']].map(([a,b])=>[id(a),id(b)]).filter(([a,b])=>!pair[[a,b].sort((x,y)=>x-y).join()]);
const W=JSON.parse(fs.readFileSync('geo/world.json')).features;let land='';
for(const f of W)for(const p of polys(f.geometry)){const r=p[0];if(!r.some(q=>q[0]>-40&&q[0]<75&&q[1]>15&&q[1]<78))continue;if(r.some(q=>q[0]>150||q[0]<-120||q[1]<-20)&&f.properties.name!=='Russia')continue;
  const c=r.filter(q=>q[0]>-60&&q[0]<110&&q[1]>-5);if(c.length<4)continue;const z=c.map(q=>pr(...q));let o=[z[0]];for(const q of z)if(Math.hypot(q[0]-o.at(-1)[0],q[1]-o.at(-1)[1])>15)o.push(q);if(o.length>3&&area(o)>260)land+=path(o,1)}
const out=pg(tc.feature(topo,tc.mergeArcs(topo,G)).geometry,45);
fs.writeFileSync('js/map-europe.js',`/* Avrupa haritası. Sınırlar gerçek idari birimlerden (Natural Earth admin-1, kamu malı) en yakın büyük şehre göre birleştirildi.\n   tools/build_europe.js ile üretildi. Lambert eşit alan izdüşümü. */\nwindow.TH=window.TH||{};\nTH.MAP2={w:4000,h:${H},\nprovinces:[\n${prov.map(p=>JSON.stringify(p)).join(',\n')}],\nborders:[\n${bord.map(p=>JSON.stringify(p)).join(',\n')}],\n/* deniz yolları */\nsea:${JSON.stringify(sea)},\noutline:${JSON.stringify(out)},\nland:${JSON.stringify(land)}};\n`);
fs.writeFileSync('geo/proj.json',JSON.stringify({K,OX,OY,H}));
const nb={};[...bord,...sea].forEach(([a,b])=>{(nb[a]??=[]).push(b);(nb[b]??=[]).push(a)});
console.log(H,prov.length,bord.length,fs.statSync('js/map-europe.js').size,'land',land.length);for(const c of C)console.log(c[1],(nb[c[0]]||[]).map(i=>C.find(x=>x[0]==i)[1]).join(','))})();
