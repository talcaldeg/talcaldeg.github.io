'use strict';
const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('es-CL');
const fields=[
 ['size','H','Alto del bastidor',4500,1500,10000],
 ['size','W','Luz de viga',2700,1000,4500],
 ['size','D','Fondo del bastidor',1100,600,1600],
 ['levels','N','Niveles de vigas',3,1,10],
 ['levels','S','Pallets por nivel',2,1,4],
 ['cargo','C','Pallet cargado (mm)',1100,300,2500]
];
for(const [group,id,label,val,min,max] of fields)
 $(group).insertAdjacentHTML('beforeend','<label>'+label+'<input type="number" required id="'+id+'" min="'+min+'" max="'+max+'" value="'+val+'"></label>');
const stage=$('stage'),V=(...a)=>new T.Vector3(...a),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,80000);
let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('model'),alpha:true,antialias:true})}
catch(e){$('warning').textContent='Se necesita WebGL 2. Abra el archivo en Chrome o Edge con aceleración gráfica habilitada.';throw e}
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;
const env=new T.RoomEnvironment(),pm=new T.PMREMGenerator(renderer);
scene.environment=pm.fromScene(env,.04).texture;
scene.environmentIntensity=.50;scene.environmentRotation.y=.85;pm.dispose();env.dispose();
const sun=new T.DirectionalLight(0xfff6e9,1.94);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=2;sun.shadow.bias=-.00012;
scene.add(sun,sun.target,new T.HemisphereLight(0xf3f8ff,0xd4def0,.86));
const ground=new T.Mesh(new T.PlaneGeometry(80000,80000),new T.ShadowMaterial({opacity:.17,color:0x24415b}));
ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
const rim=new T.DirectionalLight(0xe5efff,1.25);
rim.position.set(2,2,-3);scene.add(rim);
const controls=new T.OrbitControls(camera,renderer.domElement);
controls.minZoom=.35;controls.maxZoom=32;controls.maxPolarAngle=Math.PI/2;
let rack,d,view='iso',span,w,h,dims=true,ready=false;
const signs=[-1,1],cache=new Map(),materials=new Map(),batches=new Map();
// Textura fina del recubrimiento y sombra difusa en la base de cada puntal.
function texture(size,paint){
 const c=document.createElement('canvas');c.width=c.height=size;paint(c.getContext('2d'),size);
 return new T.CanvasTexture(c)
}
const grain=texture(256,(ctx,n)=>{
 let seed=735;
 for(let i=0;i<n*n;i++){
 seed=seed*16807%2147483647;
 const v=105+Math.floor(seed/2147483647*48);
 ctx.fillStyle='rgb('+[v,v,v]+')';ctx.fillRect(i%n,Math.floor(i/n),1,1)
 }
});
const ao=texture(128,(ctx,n)=>{
 const g=ctx.createRadialGradient(64,64,0,64,64,64);
 for(const [t,a] of [[0,.75],[.28,.48],[.52,.15],[1,0]])g.addColorStop(t,'rgba(16,34,49,'+a+')');
 ctx.fillStyle=g;ctx.fillRect(0,0,n,n)
});
const contactMat=new T.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false});
function contact(x,z,width,length){
 part(geometry('shadow'+[width,length],()=>new T.PlaneGeometry(width,length)),contactMat,x,.6,z,-Math.PI/2)
}

function material(color,metal=.46,rough=.29){
 const key=[color,metal,rough].join();
 if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color,metalness:metal,roughness:rough,bumpMap:grain,bumpScale:metal ? .12 : .28}));
 return materials.get(key)
}
function geometry(key,fn){if(!cache.has(key))cache.set(key,fn());return cache.get(key)}
function part(g,m,x,y,z,rx=0,ry=0,rz=0){
 const key=g.uuid+m.uuid;
 if(!batches.has(key))batches.set(key,{g,m,matrices:[]});
 const o=new T.Object3D();o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.updateMatrix();
 batches.get(key).matrices.push(o.matrix)
}
function box(m,x,y,z,a,b,c,r=1.6,rx=0){
 const g=geometry('b'+[a,b,c,r],()=>r?new T.RoundedBoxGeometry(a,b,c,1,r):new T.BoxGeometry(a,b,c));
 part(g,m,x,y,z,rx)
}
function bolt(x,y,z,axis,sign=1){
 const metal=material(0xc5ccd0,.72,.26);
 for(const [radius,len,offset,n] of [[15,3,1.5,24],[10.8,10,8,6],[6,4,15,18]]){
 const g=geometry('bolt'+radius,()=>new T.CylinderGeometry(radius,radius,len,n));
 part(g,metal,x+(axis==='x'?offset*sign:0),y+(axis==='y'?offset:0),z+(axis==='z'?offset*sign:0),axis==='z'?Math.PI/2:0,0,axis==='x'?Math.PI/2:0)
 }
}
// Placas perforadas repetidas en un paso ilustrativo de 50 mm.
function plate(width,front){
 return geometry('p'+[width,front],()=>{
 const s=new T.Shape();s.moveTo(-width/2,0);s.lineTo(width/2,0);s.lineTo(width/2,50);s.lineTo(-width/2,50);s.closePath();
 for(const x of front?[-width*.24,width*.24]:[0]){
 const hole=new T.Path();
 if(front){hole.moveTo(x-5,14);hole.lineTo(x-5,23);hole.lineTo(x-9,28);hole.lineTo(x-9,36);hole.lineTo(x+9,36);hole.lineTo(x+9,28);hole.lineTo(x+5,23);hole.lineTo(x+5,14);hole.closePath()}
 else hole.absarc(x,25,6.5,0,Math.PI*2,true);
 s.holes.push(hole)
 }
 return new T.ExtrudeGeometry(s,{depth:2.5,bevelEnabled:false,curveSegments:8})
 })
}
function build(){
 if(rack){scene.remove(rack);rack.children.forEach(o=>o.dispose());cache.forEach(g=>g.dispose());cache.clear();materials.forEach(m=>m.dispose());materials.clear();batches.clear()}
 rack=new T.Group();scene.add(rack);
 const {H,W,D,N,P,B,S,C,ys}=d,blue=material($('color').value),orange=material($('finish').value),steel=material(0x96a4ae,.7),dark=material(0x253346),safety=material(0xffc328);
 const X=(W+P)/2,Z=D/2;
 for(const a of signs){
 const x=X*a;
 for(const b of signs){
 const z=b*Z;
 contact(x,z-b*40,450,450);
 box(steel,x,5,z-b*40,P+85,10,178,3);
 box(blue,x,14,z-b*40,P+12,8,98);
 for(const i of signs)for(const j of signs)bolt(x+i*(P/2+20),10,z-b*40+j*57,'y');
 const rows=Math.floor((H-18)/50);
 for(let k=0;k<rows;k++){
 const y=18+50*k;
 part(plate(P,true),blue,x,y,z-b*2.5,0,b<0?Math.PI:0);
 for(const i of signs)part(plate(80,false),blue,x+i*(P/2-2.5),y,z-b*40,0,i*Math.PI/2)
 }
 const rem=H-18-rows*50;
 if(rem)box(blue,x,H-rem/2,z-b*1.25,P,rem,2.5,0);
 for(const i of signs){
 if(rem)box(blue,x+i*(P/2-1.25),H-rem/2,z-b*40,2.5,rem,80,0);
 box(blue,x+i*(P/2-9),9+H/2,z-b*79,18,H-18,3,1);
 box(blue,x+i*(P/2-17),9+H/2,z-b*72,3,H-18,15,1);
 }
 for(const y of ys){
 // Escuadra envolvente y seguro visible.
 box(orange,x-a*P*.15,y-B/2,z+b*3,P*.76,B+112,6,2);
 box(orange,x-a*(P/2+3),y-B/2,z-b*31,6,B+112,72);
 for(const i of signs)bolt(x-a*P*.24,y-B/2+i*(B/2+25),z+b*6,'z',b);
 box(safety,x+a*8,y-B/2+6,z+b*10,12,38,8,2);
 for(const dir of signs){
 const tabY=y-B/2+dir*(B/2+25);
 box(orange,x-a*P*.24,tabY,z-b*8,9,15,20,1);
 box(orange,x-a*P*.24,tabY-7,z-b*15,9,22,6,1)
 }
 box(steel,x+a*8,y-B/2+25,z+b*11,19,5,10);
 }
 }
 const low=143,high=H-157,n=Math.ceil((high-low)/900),run=D-80;
 for(const y of [low,high])box(blue,x,y,0,34,38,run,3);
 for(let k=0;k<=n;k++){
 const y=low+(high-low)*k/n,b=k%2?1:-1;
 for(const i of signs)if(i===b||k===0||k===n)bolt(x+a*P/2,y,i*run/2,'x',a);
 if(k<n){
 const rise=(high-low)/n,angle=b*Math.atan2(rise,run);
 box(blue,x+a*(P/2-20),y+rise/2,0,32,44,Math.hypot(rise,run),3,angle);
 }
 }
 }
 for(const y of ys)for(const b of signs){
 const z=b*(Z-31);
 box(orange,0,y-B/2,z,W-12,B,54,4);
 box(orange,0,y-B+11,z+b*27, W-16,4,2,1);
 for(const a of signs)box(orange,a*(W/2-8),y-B/2,z,7,B+4,57,3);
 }
 if(d.loaded)for(const y of [...ys,...(d.floor?[0]:[])])for(let i=0;i<S;i++)
 pallet((i-(S-1)/2)*W/S,y,Math.min(1200,W/S-80),D+90,C);
 for(const {g,m,matrices} of batches.values()){
 const mesh=new T.InstancedMesh(g,m,matrices.length);
 matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.castShadow=mesh.receiveShadow=m!==contactMat;rack.add(mesh)
 }
 const R=Math.max(d.total,W+2*P,D)*.95;
 sun.position.set(-R*.58,R*2,R*.9);sun.target.position.set(0,H*.4,0);
 Object.assign(sun.shadow.camera,{left:-R,right:R,top:R,bottom:-R,near:1,far:5*R});sun.shadow.camera.updateProjectionMatrix();
 renderer.shadowMap.needsUpdate=true
}
function pallet(x,y,w,l,h){
 if(!y)contact(x,0,w*1.55,l*1.55);
 const wood=material(0xc79961,0,.84),pine=material(0xe2bc85,0,.75),tape=material(0xb48753,0),paper=material(0xf3eee0,0),ink=material(0x39332e,0);
 for(const i of [-1,0,1]){
 box(wood,x+i*(w/2-62),y+10,0,120,20,l);
 for(const j of [-1,0,1])box(wood,x+i*(w/2-62),y+59,j*(l/2-65),120,78,125);
 box(pine,x,y+109,i*(l/2-65),w,22,130)
 }
 for(let i=-3;i<=3;i++)box(pine,x+i*w/7,y+131,0,w/8,22,l);
 const layers=Math.max(1,Math.round((h-142)/340)),bh=(h-142)/layers,bw=(w-25)/2,bl=(l-26)/2;
 for(let k=0;k<layers;k++)for(const i of signs)for(const j of signs){
 const X=x+i*bw/2,Y=y+142+(k+.5)*bh,Z=j*bl/2;
 box(material((i*j+k)%3?0xbd905b:0xad7e4d,0,.82),X,Y,Z,bw-4,bh-2,bl-4,5);
 box(tape,X,Y+bh/2-1,Z,44,1,bl-7,0);
 box(tape,X,Y+bh/2-35,j*(bl-2),44,69,1,0);
 if(j===1&&i===1){
 box(paper,X+bw*.24,Y,bl-1,104,68,2,1);
 for(let q=0;q<17;q++)box(ink,X+bw*.24-40+q*5,Y,bl+.5,q%3+1,34,1,0)
 }
 }
}
function update(){
 const data={};
 for(const [,id,label,,min,max] of fields){
 if(!$(id).validity.valid){$('warning').textContent=label+' requiere un entero entre '+fmt(min)+' y '+fmt(max)+'. Se mantiene la última vista válida.';$('png').disabled=true;return}
 data[id]=+$(id).value
 }
 const {H,W,D,N,S,C}=data,P=+$('post').value,B=+$('beam').value,floor=$('floor').checked;
 const pitch=Math.floor((H-200)/N/50)*50,ys=Array.from({length:N},(_,i)=>(i+1)*pitch);
 if(pitch<B+150){$('warning').textContent='Los conectores se superponen o quedan muy cerca de la base. Reduzca los niveles o aumente el alto. Se conserva la vista anterior.';$('png').disabled=true;return}
 
 const clash=(floor||N>1)&&pitch-B<C;
 const loaded=$('load').checked&&!clash;
 $('warning').textContent=clash?'La carga supera el espacio libre de '+fmt(pitch-B)+' mm. Se muestra solo la estructura. Reduzca la altura del pallet o los niveles.':'';
 if(!clash && W/S<880)$('warning').textContent='El pallet ilustrativo se ajustó a menos de 800 mm de ancho. Confirme las medidas reales de la carga.';
 $('png').disabled=false;
 d={...data,P,B,ys,floor,loaded,total:Math.max(H,ys[N-1]+(loaded?C:0))};
 $('pitch').textContent='Paso vertical de '+fmt(pitch)+' mm · '+fmt(pitch-B)+' mm libres bajo viga. Pallet ilustrativo de '+fmt(Math.min(1200,W/S-80))+' × '+fmt(D+90)+' mm.';
 $('stats').innerHTML=[['Posiciones',S*(N+Number(floor))],['Vigas',N*2],['Ancho sin placas',fmt(W+2*P)+' mm'],['Altura visible',fmt(d.total)+' mm']].map(([label,val])=>'<div><small>'+label+'</small><b>'+val+'</b></div>').join('');
 build();frame(view)
}
function frame(key){
 view=key;
 const {W,D,H,P,B,total,ys}=d;
 const detail=['joint','base'].includes(view);
 const target=detail?V(-(W+P)/2,view==='joint'?ys[0]-B/2:115,D/2-35):V(0,total/2,0);
 const vec={front:[0,0,1],iso:[.62,.34,1],side:[1,0,0],top:[0,1,.00001],joint:[.54,.34,1],base:[-.74,.77,1]}[view];
 controls.target.copy(target);camera.position.copy(target).add(V(...vec).normalize().multiplyScalar(33000));
 camera.zoom=1;controls.update();camera.updateMatrixWorld();
 let sx=0,sy=0;
 for(const a of signs)for(const b of signs)for(const c of signs){
 const v=V(a*(W/2+P+45),b*total/2,c*(D/2+53)).applyQuaternion(camera.quaternion.clone().invert());
 sx=Math.max(sx,Math.abs(v.x)*2);sy=Math.max(sy,Math.abs(v.y)*2)
 }
 span=detail?Math.max(600,700*h/w):Math.max(sx*w/Math.max(w-118,100)*h/w,sy*h/Math.max(h-95,100))*1.04;
 camera.left=-span*w/h/2;camera.right=-camera.left;camera.top=span/2;camera.bottom=-span/2;
 document.querySelectorAll('[data-v]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.v===view));
 ready=true;draw()
}
function draw(){
 if(!ready)return;
 camera.updateProjectionMatrix();
 ground.visible=Math.abs(camera.position.y-controls.target.y)<32500;
 renderer.render(scene,camera);
 const cv=$('dims'),ctx=cv.getContext('2d');
 ctx.setTransform(cv.width/w,0,0,cv.height/h,0,0);ctx.clearRect(0,0,w,h);
 if(!dims||view==='joint'||view==='base')return;
 const {W,H,D,P}=d,X=W/2+P,Z=D/2;
 function project(x,y,z){const p=V(x,y,z).project(camera);return [(p.x+1)*w/2,(1-p.y)*h/2]}
 function line(a,b,val,off){
 const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
 if(len<32)return;
 ctx.save();ctx.translate(...a);ctx.rotate(Math.atan2(dy,dx));ctx.strokeStyle='#58778e';ctx.lineWidth=1;ctx.beginPath();
 for(const x of [0,len]){ctx.moveTo(x,0);ctx.lineTo(x,off+Math.sign(off)*6);ctx.moveTo(x-3,off+3);ctx.lineTo(x+3,off-3)}
 ctx.moveTo(0,off);ctx.lineTo(len,off);ctx.stroke();
 ctx.translate(len/2,off);if(dx<-.1)ctx.rotate(Math.PI);
 ctx.font='600 12px Segoe UI,Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f5f9fc';ctx.fillRect(-20,-9,40,18);ctx.fillStyle='#25445f';ctx.fillText(fmt(val),0,0);ctx.restore()
 }
 const a=camera.position.x>=controls.target.x?1:-1,b=camera.position.z>=controls.target.z?1:-1;
 if(Math.abs(camera.position.y-controls.target.y)<32500)line(project(-a*X,0,b*Z),project(-a*X,H,b*Z),H,-30*a*b);
 line(project(-X,0,b*Z),project(X,0,b*Z),W+2*P,26*b);
 line(project(a*X,0,Z),project(a*X,0,-Z),D,26*a)
}
function resize(){
 w=stage.clientWidth;h=stage.clientHeight;
 const r=Math.min(2,Math.max(1.5,devicePixelRatio));
 renderer.setPixelRatio(r);renderer.setSize(w,h,false);$('dims').width=w*r;$('dims').height=h*r;
 if(d)frame(view)
}
controls.addEventListener('change',draw);
for(const el of document.querySelectorAll('aside input,aside select'))el.oninput=update;
for(const el of document.querySelectorAll('[data-v]'))el.onclick=()=>frame(el.dataset.v);
$('measure').onclick=()=>{$('measure').setAttribute('aria-pressed',dims=!dims);draw()};
$('present').onclick=()=>{$('present').textContent=document.body.classList.toggle('full')?'Volver':'Presentar'};
document.onkeydown=e=>{if(e.key==='Escape'&&document.body.classList.contains('full'))$('present').click()};
$('reset').onclick=()=>{
 for(const el of document.querySelectorAll('input')){el.value=el.defaultValue;el.checked=el.defaultChecked}
 for(const el of document.querySelectorAll('select'))el.selectedIndex=el.id==='beam'?1:0;
 view='iso';dims=true;$('measure').setAttribute('aria-pressed',true);update()
};
for(const [id,k] of [['plus',1.25],['minus',.8]])$(id).onclick=()=>{camera.zoom=Math.max(.35,Math.min(32,camera.zoom*k));draw()};
$('fit').onclick=()=>frame('iso');
$('png').onclick=()=>{
 const cv=document.createElement('canvas'),ctx=cv.getContext('2d'),r=renderer.getPixelRatio();
 renderer.setPixelRatio(Math.min(4,3200/Math.max(w,h)));draw();
 cv.width=$('model').width;cv.height=$('model').height;ctx.fillStyle='white';ctx.fillRect(0,0,cv.width,cv.height);
 for(const id of ['model','dims'])ctx.drawImage($(id),0,0,cv.width,cv.height);
 ctx.fillStyle='#435a70';ctx.font='500 '+Math.round(cv.width*.011)+'px Segoe UI,Arial';ctx.fillText('Rack selectivo   /   Medidas en mm   /   Modelo referencial',cv.width*.02,cv.height*.98);
 const a=$('download');a.download='Rack-'+d.W+'x'+d.D+'x'+d.H+'-'+view+'.png';cv.toBlob(blob=>{
 if(!blob){$('warning').textContent='No se generó la imagen. Intente reducir el tamaño de la ventana.';return}
 if(a.href)URL.revokeObjectURL(a.href);
 a.href=$('output').src=URL.createObjectURL(blob);
 $('preview').showModal()
 },'image/png');
 renderer.setPixelRatio(r);draw()
};
$('close').onclick=()=>$('preview').close();
resize();update();new ResizeObserver(resize).observe(stage);
