import * as T from 'three'
const N=1024, r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}); r.setSize(N,N); document.body.append(r.domElement)
r.toneMapping=T.NoToneMapping; r.shadowMap.enabled=true; r.shadowMap.type=T.PCFSoftShadowMap
const V=window.V, s=new T.Scene(); s.background=new T.Color(V.bg)
{const e=new T.Scene();e.background=new T.Color('#4a505a');const box=(w,h,x,y,z,i)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(i,i,i*1.02),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);e.add(m)}
box(9,3.2,-1,6.5,6,9);box(2.5,9,-9,0,3,4);box(2,8,9,-1,2,2.5);box(14,5,0,-9,1,.15)
s.environment=new T.PMREMGenerator(r).fromScene(e,.02).texture;e.background=new T.Color('#b9c0ca');box(16,4,0,3.4,9,2.6);box(16,3,0,-4.5,9,.35);globalThis.bright=new T.PMREMGenerator(r).fromScene(e,.03).texture} s.environmentIntensity=V.env
const cam=new T.PerspectiveCamera(2*Math.atan(256/900)*180/Math.PI,1,1,3000); cam.position.set(0,0,900)
const sun=new T.DirectionalLight('#fff',V.sun); sun.position.set(-260,420,620); sun.castShadow=true; sun.shadow.mapSize.set(4096,4096); sun.shadow.radius=16; sun.shadow.blurSamples=25
Object.assign(sun.shadow.camera,{left:-320,right:320,top:320,bottom:-320,near:1,far:1500}); sun.shadow.bias=-.0006; sun.shadow.normalBias=1; s.add(sun)
const floor=new T.Mesh(new T.PlaneGeometry(900,900),new T.MeshStandardMaterial({color:V.bg,roughness:.95,envMapIntensity:.6})); floor.receiveShadow=true; s.add(floor)
const add=(g,m,z=0)=>{const o=new T.Mesh(g,m);o.position.z=z;o.castShadow=o.receiveShadow=true;s.add(o);return o}
const rubber=new T.MeshPhysicalMaterial({color:V.plate,roughness:.5,clearcoat:.5,clearcoatRoughness:.28}), steel=new T.MeshPhysicalMaterial({color:'#dfe3ea',metalness:1,roughness:.22,envMap:bright,envMapIntensity:V.steel})
// smooth profile of a bumper plate, turned around its middle
const lathe=(pts,m)=>{const c=[];for(let i=0;i<pts.length;i++){const p=pts[i],a=pts[i-1],b=pts[i+1];if(!a||!b||!p[2]){c.push(new T.Vector2(p[0],p[1]));continue}
 const P=new T.Vector2(p[0],p[1]),A=new T.Vector2(a[0],a[1]),B=new T.Vector2(b[0],b[1]),q=p[2],s1=P.clone().add(A.sub(P).setLength(q)),s2=P.clone().add(B.sub(P).setLength(q));for(let t=0;t<=10;t++){const u=t/10;c.push(new T.Vector2((1-u)**2*s1.x+2*u*(1-u)*P.x+u*u*s2.x,(1-u)**2*s1.y+2*u*(1-u)*P.y+u*u*s2.y))}}
 const g=new T.LatheGeometry(c,256);g.rotateX(Math.PI/2);return add(g,m)}
const R=V.R
lathe([[R,0],[R+1,28,7],[R-11,37,7],[R-33,33,9],[R-50,17,13],[66,17,8],[54,30,7],[40,30]],rubber)
lathe([[48,24],[47,39,7],[32,35,5],[25,37,4],[23,10],[23,0]],steel)
{const d=new T.Mesh(new T.CircleGeometry(24,64),new T.MeshBasicMaterial({color:'#0b0d10'}));d.position.z=1;s.add(d)}
const ext=(sh,d,b)=>{const g=new T.ExtrudeGeometry(sh,{depth:d,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelOffset:-b,bevelSegments:12,curveSegments:48});return g}
const F=new T.Shape(),t=(x0,x1,y0,y1)=>0
// fork, centred on x=0, y up
F.moveTo(-10,-150);F.quadraticCurveTo(0,-164,10,-150);F.bezierCurveTo(13,-90,7,-30,8,18);F.bezierCurveTo(9,40,34,40,34,74);F.lineTo(32,150);F.quadraticCurveTo(26.5,162,21,150);F.lineTo(20,88);F.quadraticCurveTo(13,78,6.5,88);F.lineTo(6,150);F.quadraticCurveTo(0,162,-6,150);F.lineTo(-6.5,88);F.quadraticCurveTo(-13,78,-20,88);F.lineTo(-21,150);F.quadraticCurveTo(-26.5,162,-32,150);F.lineTo(-34,74);F.bezierCurveTo(-34,40,-9,40,-8,18);F.bezierCurveTo(-7,-30,-13,-90,-10,-150)
const K=new T.Shape(),K0=new T.Shape();K.moveTo(-10,-150);K.quadraticCurveTo(0,-164,10,-150);K.bezierCurveTo(13,-90,8,-50,8,-14);K.bezierCurveTo(8,-4,22,2,24,22);K.bezierCurveTo(30,80,20,136,0,157);K.quadraticCurveTo(-11,166,-13,150);K.bezierCurveTo(-15,90,-14,20,-9,-14);K.bezierCurveTo(-8,-50,-13,-90,-10,-150)
for(const[sh,x]of[[F,-V.x],[K,V.x+(-4)]]){const o=add(ext(sh,5,6),steel,9);o.position.x=x;o.scale.set(V.k,V.k,1)}
const fill=new T.DirectionalLight('#fff',.35);fill.position.set(300,-120,400);s.add(fill)
r.render(s,cam); window.done=1
