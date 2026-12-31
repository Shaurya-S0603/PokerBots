async function loadActor(bytes){
 const t=THREE,L=new DataView(bytes).getUint32(12,true),base=28+L
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,L)))
 const view=i=>doc.bufferViews[i],offset=i=>base+view(i).byteOffset
 const image=doc.images[0],i=image.bufferView
 const url=URL.createObjectURL(new Blob([new Uint8Array(bytes,offset(i),view(i).byteLength)],{type:image.mimeType}))
 const map=await new t.TextureLoader().loadAsync(url);URL.revokeObjectURL(url)
 map.flipY=false;map.colorSpace=t.SRGBColorSpace
 function attr(i){
  const a=doc.accessors[i],k=a.type==='SCALAR'?1:+a.type.slice(-1)
  return new t.BufferAttribute(new (a.componentType===5125?Uint32Array:Float32Array)(bytes,offset(a.bufferView),a.count*k),k)
 }
 const root=new t.Group()
 for(const [index,m] of doc.meshes.entries()){
  const group=new t.Group();root.add(group)
  group.name=index?'Head':'Armour'
  if(index)group.position.set(0,.645,.093)
  for(const p of m.primitives){
   const g=new t.BufferGeometry(),a=p.attributes,d=doc.materials[p.material],s=d.pbrMetallicRoughness
   g.setAttribute('position',attr(a.POSITION));g.setAttribute('normal',attr(a.NORMAL));g.setIndex(attr(p.indices))
   if(!index)g.setAttribute('uv',attr(a.TEXCOORD_0))
   const mat=new t.MeshPhongMaterial({color:new t.Color(...s.baseColorFactor.slice(0,3)),map:index?null:map,emissive:new t.Color(...(d.emissiveFactor||[0,0,0])),specular:s.roughnessFactor<.5?0x57505e:0x191315,shininess:36,side:t.DoubleSide})
   let obj=new t.Mesh(g,mat);obj.name=d.name;group.add(obj);obj.position.copy(group.position).negate()
  }
 }
 return root
}
// Midnight Room. All surfaces are generated once per component instance.
function seatAngle(i,n){
 if(n>6)return i*2*Math.PI/n
 // Preserve the primary opponent directly across from the human.
 return Math.PI*([[],[],[0,1],[0,1,1.5],[0,1,.5,1.5],[0,1,.36,.68,1.5],[0,1,.34,.66,1.34,1.66]][n][i])
}
function createRoom(canvas,fail,painted){
 const T=THREE, world=new T.Scene(), cam=new T.OrthographicCamera(-7,7,3.8,-3.8,.1,60)
 const gl=new T.WebGLRenderer({canvas,antialias:false,alpha:false})
 const ctx=gl.getContext(),ext=ctx.getExtension('WEBGL_debug_renderer_info')
 const software=navigator.hardwareConcurrency<=2||!!(ext&&/swiftshader|llvmpipe/i.test(ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL)))
 canvas.addEventListener('webglcontextlost',fail)
 cam.position.set(0,11.5,17);cam.lookAt(0,.7,0);cam.updateMatrixWorld()
 const tex=(w,h,paint)=>{
   const c=document.createElement('canvas');c.width=w;c.height=h
   paint(c.getContext('2d'),w,h)
   const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
 }
 let seed=321
 const rnd=()=> (seed=seed*16807%2147483647)/2147483647
 function glow(c,x,y,r,rgb){
   const g=c.createRadialGradient(x,y,0,x,y,r)
   g.addColorStop(0,rgb);g.addColorStop(1,'transparent')
   c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
 }
 world.background=tex(1600,900,(c,w,h)=>{
   c.fillStyle='#170f15';c.fillRect(0,0,w,h)
   for(let x=0;x<w;x+=6){
     c.fillStyle='hsl(348,58%,'+(8+6*Math.sin(x/17)+rnd()*3)+'%)';c.fillRect(x,0,6,h)
   }
   for(const x of [100,535,970]){
     c.fillStyle='#160e0d';c.fillRect(x,-20,390,500)
     for(let i=0;i<3;i++){
       const y=92+i*105
       const grad=c.createLinearGradient(0,y-105,0,y)
       grad.addColorStop(0,'#231015');grad.addColorStop(1,'#d2762e')
       c.fillStyle=grad;c.fillRect(x,y-105,390,105)
       for(let j=x+9;j<x+360;j+=23+rnd()*10){
         const z=25+rnd()*31
         c.fillStyle=['#441b12','#132220','#28141a','#683212'][Math.floor(rnd()*4)]
         c.fillRect(j,y-z,19,z);c.fillRect(j+6,y-z-19,7,22)
         c.fillStyle='#ffcf885e';c.fillRect(j+2,y-z+4,3,z-8);c.fillRect(j,y-22,19,14)
       }
       c.fillStyle='#ffbc59';c.fillRect(x,y,390,4);c.fillStyle='#341818';c.fillRect(x,y+4,390,10)
     }
     for(const j of [x-6,x+390]){c.fillStyle='#9d5733';c.fillRect(j,0,5,350)}
   }
   for(let i=0;i<90;i++)glow(c,rnd()*w,rnd()*300,5+rnd()*25,'#ffbd6566')
   c.fillStyle='#281416';c.fillRect(0,312,w,200);c.fillStyle='#cb753a';c.fillRect(0,316,w,6)
   c.filter='blur(5px)';c.drawImage(c.canvas,0,0);c.filter='none'
   c.fillStyle='#0d061044';c.fillRect(0,0,w,h)
   for(const x of [360,1240])glow(c,x,110,180,'#ff9a314d')
 })
 const lit=(color,extra={})=>new T.MeshPhongMaterial({color,shininess:extra.metalness?45:12,specular:extra.metalness?0x886648:0x151016,map:extra.map||null})
 const plain=color=>new T.MeshBasicMaterial({color})
 const leather=lit(0x461d26,{roughness:.37}),dark=lit(0x170f19),gold=lit(0xd09248,{metalness:.46,roughness:.29}),ivory=lit(0xffecc7),suit=lit(0x202032),red=lit(0xb42239)
 function put(parent,obj,x=0,y=0,z=0){parent.add(obj);obj.position.set(x,y,z);return obj}
 const group=(p,...a)=>put(p,new T.Group(),...a)
 const mesh=(p,g,m,...a)=>put(p,new T.Mesh(g,m),...a)
 const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,18,12),disc=new T.CylinderGeometry(1,1,1,32)
 function form(p,g,m,x,y,z,w,h,d){const o=mesh(p,g,m,x,y,z);o.scale.set(w,h,d);return o}
 const box=(p,...a)=>form(p,cube,...a),ball=(p,...a)=>form(p,sphere,...a),cyl=(p,...a)=>form(p,disc,...a)
 function line(p,m,pts,r,loop=false){
   const path=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)),loop)
   return mesh(p,new T.TubeGeometry(path,loop?128:20,r,12,loop),m)
 }
 function ring(p,m,w,d,y,r){
   return line(p,m,Array.from({length:64},(_,i)=>[w*Math.cos(i*Math.PI/32),y,d*Math.sin(i*Math.PI/32)]),r,true)
 }
 world.add(new T.HemisphereLight(0xffeeee,0x80556a,1.6))
 put(world,new T.DirectionalLight(0xffe3bf,2.1),-4,9,6)
 put(world,new T.DirectionalLight(0x86aaff,1.6),4,4,-8)
 for(const x of [-4.15,4.15]){
   cyl(world,dark,x,2.8,-4.35,.026,2,.026)
   mesh(world,new T.CylinderGeometry(.12,.53,.41,32),gold,x,1.84,-4.35)
   ball(world,plain(0xffe09a),x,1.63,-4.35,.52,.1,.52)
   put(world,new T.PointLight(0xffae52,14,8),x,1.52,-4.25)
 }
 const focus=put(world,new T.SpotLight(0xffda92,55,12,.43,.8),0,6,1)
 world.add(focus.target)
 const felt=tex(1536,896,(c,w,h)=>{
   c.fillStyle='#063731';c.fillRect(0,0,w,h);glow(c,w/2,h/2,790,'#25786b')
   // Tile a small grain sample rather than drawing 80,000 separate paths.
   const tile=document.createElement('canvas')
   tile.width=tile.height=256
   const tc=tile.getContext('2d'),noise=tc.createImageData(256,256)
   for(let i=0;i<3900;i++){
     const light=rnd()<.5,pixel=Math.floor(rnd()*65280)*4
     for(const j of [pixel,pixel+1024]){
       noise.data[j]=noise.data[j+1]=noise.data[j+2]=light?255:0
       noise.data[j+3]=light?18:34
     }
   }
   tc.putImageData(noise,0,0)
   c.fillStyle=c.createPattern(tile,'repeat');c.fillRect(0,0,w,h)
   c.strokeStyle='#d4bd7866';c.lineWidth=3
   for(const k of [.74,.755,.97]){c.beginPath();c.ellipse(w/2,h/2,w*k/2,h*k/2,0,0,7);c.stroke()}
   c.fillStyle='#efe0a557';c.font='bold 30px Georgia';c.textAlign='center';c.fillText('A  S  H  W  I  N  G',768,638)
 })
 cyl(world,dark,0,-.46,0,6.39,.62,3.83)
 ring(world,gold,6.35,3.8,-.34,.042)
 felt.center.set(.5,.5);felt.rotation=Math.PI/2; cyl(world,lit(0xffffff,{map:felt}),0,-.09,0,6,.18,3.42)
 ring(world,gold,5.81,3.27,.045,.05)
 ring(world,leather,6.09,3.55,.03,.3)
 ring(world,gold,5.96,3.42,.295,.014)
 for(let j=0;j<24;j++){
   const a=j*Math.PI/12
   ball(world,gold,6.12*Math.cos(a),.33,3.58*Math.sin(a),.048,.018,.048)
 }
 const shadowMap=tex(128,128,c=>glow(c,64,64,64,'#000000da'))
 const pool=mesh(world,new T.PlaneGeometry(3.9,3),new T.MeshBasicMaterial({
   map:tex(128,128,c=>glow(c,64,64,64,'#ffce6680')),transparent:true,depthWrite:false,blending:T.AdditiveBlending
 }))
 pool.rotation.x=-Math.PI/2
 const shadowMat=new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false})
 function shadow(p,x,z,w,h){mesh(p,new T.PlaneGeometry(w,h),shadowMat,x,.018,z).rotation.x=-Math.PI/2}
 const chipMats=[red,lit(0x12345a),gold,lit(0x16796d)].map(m=>{
   const t=tex(128,128,(c,w)=>{
     c.fillStyle='#'+m.color.getHexString();c.fillRect(0,0,w,w);c.translate(64,64)
     c.strokeStyle=c.fillStyle='#ffedcd';c.lineWidth=4;c.beginPath();c.arc(0,0,41,0,7);c.stroke()
     for(let i=0;i<8;i++){c.rotate(Math.PI/4);c.fillRect(-7,47,14,20)}
     c.font='bold 44px Georgia';c.fillText('♠',-17,15)
   })
   return [m,lit(0xffffff,{map:t}),m]
 })
 function pile(p,x,z,k,n){
   const g=group(p,x,0,z);shadow(g,0,0,.72,.64)
   const chips=put(g,new T.InstancedMesh(disc,chipMats[k%4],n))
   const transform=new T.Object3D()
   transform.scale.set(.19,.067,.19)
   for(let j=0;j<n;j++){
     transform.position.y=.058+j*.075;transform.rotation.y=j*.53
     transform.updateMatrix();chips.setMatrixAt(j,transform.matrix)
   }
   return g
 }
 box(world,gold,-3.94,.014,-.02,1.41,.06,.81)
 box(world,dark,-3.94,.05,-.02,1.34,.04,.74)
 for(let j=0;j<3;j++)pile(world,-4.37+.43*j,-.05,j,3+j).position.y=.07
 function chair(x,z,a){
   const g=group(world,x,-.32,z);g.rotation.y=a
   ball(g,dark,0,-.4,0,1,.27,.87)
   ball(g,gold,0,.6,-.53,1,1.25,.26)
   ball(g,leather,0,.6,-.48,.98,1.23,.32)
   for(let j=-2;j<=2;j++)ball(g,leather,j*.31,.63,-.29,.225,.91-Math.abs(j)*.06,.18)
   for(const s of [-1,1])ball(g,leather,s*.83,.02,.14,.18,.16,.7)
   return g
 }
 for(const s of [-1,1])chair(s*6.7,0,-s*Math.PI/2)
 chair(0,-3.91,0)
 const actor=group(world,0,-2.12,-4.09)
 actor.scale.setScalar(5.02)
 let skull,firstFrame=true,opening=0
 async function loadAshwing(){
   const response=await fetch(window.ashwingSource||'Ashwing.glb')
   if(!response.ok)throw Error('Actor unavailable')
   const figure=await loadActor(await response.arrayBuffer())
   const body=figure.children[0].children[0].geometry
   const idx=body.index.array,xyz=body.attributes.position,keep=[]
   for(let i=0;i<idx.length;i+=3){
     if(Math.max(xyz.getY(idx[i]),xyz.getY(idx[i+1]),xyz.getY(idx[i+2]))>.32)
       keep.push(idx[i],idx[i+1],idx[i+2])
   }
   body.setIndex(keep)
   skull=figure.getObjectByName('Head')
   if(gl.getContext().isContextLost())return
   actor.add(figure)
   dirty=true
 }

 const materials=new Map()
 function paper(card){
   const key=String(card)
   if(!materials.has(key))materials.set(key,new T.MeshBasicMaterial({map:tex(256,352,c=>{
     c.fillStyle=card?'#fffaeb':'#60162c';c.beginPath();c.roundRect(1,1,254,350,17);c.fill()
     if(card){
       const [rank,raw]=card,s=raw[0]
       c.fillStyle='♥♦'.includes(s)?'#c02137':'#141926';c.textAlign='center'
       c.font='bold 94px Georgia';c.fillText(rank,65,91)
       c.font='72px Georgia';c.fillText(s,60,157)
       c.font='176px Georgia';c.fillText(s,146,295)
     }else{
       c.strokeStyle='#edc583';c.lineWidth=7;c.strokeRect(12,12,232,328)
       c.lineWidth=2;c.strokeRect(22,22,212,308)
       c.translate(128,176);c.rotate(Math.PI/4)
       for(let j=0;j<6;j++)c.strokeRect(-70+j*6,-70+j*6,140-j*12,140-j*12)
       c.rotate(-Math.PI/4);c.font='75px Georgia';c.fillStyle='#ffe3ad';c.fillText('♠',-29,25)
     }
   }),transparent:true,alphaTest:.5}))
   return materials.get(key)
 }
 const plane=new T.PlaneGeometry(1,1.375),cards=new Map(),stacks=[],flights=[],seatGroups=[]
 const pot=[pile(world,1.34,-1.26,0,4),pile(world,1.78,-1.23,2,3),pile(world,1.55,-1.65,1,6)]
 const flying=Array.from({length:6},(_,i)=>pile(world,0,0,i,3))
 flying.forEach(g=>g.visible=false)
 let game,positions=[],target=new T.Vector3(),reduce=false,dirty=true
 function set(g){
   if(game?.token===g.token){
     const next=g.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches
     if(next!==reduce){reduce=next;dirty=true}
     return
   }
   const old=game;game=g;reduce=g.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches
   const now=performance.now(),n=g.players.length
   const dealAt=now+(old&&old.hand!==g.hand?320:0)
   if(!old)opening=now
   positions=g.players.map((p,i)=>{
     const a=seatAngle(i,n)
     return [Math.abs(Math.sin(a))<.001?0:Math.sin(a)*5,Math.cos(a)*2.54]
   })
   if(g.local && old){
     // Never leave a prior seat's face visible during a fold or seat rotation.
     conceal()
   }
   if(!old){
     if(!g.local)loadAshwing().catch(e=>{console.warn(e);fail()})
     positions.forEach(([x,z],i)=>{
       if(i&&Math.abs(x)>1&&Math.abs(z)>1)seatGroups.push(chair(x*1.31,z*1.56,seatAngle(i,n)+Math.PI))
       stacks.push([0,1,2].map(j=>pile(world,x*.8+(x?0:(i?-1:1)*(1.49+j*.42)),z*.83+(x?(j-1)*.42:0),j,4+j*2)))
     })
   }
   const live=new Set()
   function deal(id,value,x,z,size,angle,delay){
     const key=g.hand+'-'+id;live.add(key)
     let obj=cards.get(key)
     if(!obj){
       const root=group(world),pivot=group(root)
       const face=mesh(pivot,plane,paper(value),0,0,.012)
       mesh(pivot,plane,paper(null),0,0,-.012).rotation.y=Math.PI
       box(pivot,ivory,0,0,0,.953,1.34,.021)
       pivot.scale.setScalar(size);root.rotation.order='YXZ';root.rotation.y=angle
       obj={root,pivot,face,x,z,privateCard:!id.startsWith('board'),start:dealAt+delay,flip:dealAt+delay+185,up:!!value}
       cards.set(key,obj)
     }else{
       obj.fold=0
       if(value&&!obj.up){obj.face.material=paper(value);obj.up=true;obj.flip=now}
     }
   }
   g.board.forEach((v,i)=>deal('board'+i,v,(i-2)*.96,0,.87,0,85*i))
   g.players.forEach((p,i)=>{
     const [x,z]=positions[i]
     if(p.id===g.active)target.set(x,0,z)
     stacks[i].forEach((o,j)=>{o.visible=p.chips>j*150;o.scale.y=.42+Math.min(1,p.chips/1300)})
     if(!p.out)for(const s of [-1,1])deal(i+'-'+s,p.cards[(s+1)/2],x+s*(i?.33:.44),z,i?(n>2?.55:.72):1.05,-s*.12,75*(2*i+s+1))
     if(!g.local&&old?.hand===g.hand&&old.players[i].spent<p.spent){
       flights[i]={x,z,start:now};flying[i].visible=true
     }
   })
   for(const [id,o] of cards)if(!live.has(id)&&!o.fold)o.fold=now
   pot.forEach((o,i)=>{o.visible=g.pot>i*30;o.scale.y=Math.min(2,.6+g.pot/300)})
   dirty=true
 }
 function conceal(){
   for(const o of cards.values()){
     if(!o.privateCard)continue
     o.up=false
     o.face.material=paper(null)
     o.pivot.rotation.y=Math.PI
   }
   dirty=true
 }
 let width=0,height=0,ratio=0,pendingSize=null
 function resize(){
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h)return
   const scale=software?Math.min(1,800/w):Math.min(1.5,devicePixelRatio,Math.sqrt(1900000/(w*h)))
   if(w===width&&h===height&&scale===ratio)return
   width=w;height=h;ratio=scale
   pendingSize=[w,h,scale]
   cam.left=w<=650?-5.8:-7;cam.right=-cam.left;cam.updateProjectionMatrix()
   dirty=true
 }
 function project(x,y,z){
   const a=new T.Vector3(x,y,z).project(cam)
   return [50+50*a.x,50-50*a.y]
 }
 const clamp=x=>Math.min(1,Math.max(0,x))
 const ease=x=>1-(1-clamp(x))**3
 let last=-100,deadline=0
 function tick(t){
   if(!canvas.isConnected||gl.getContext().isContextLost())return
   requestAnimationFrame(tick)
   if(!game||document.hidden||(!dirty&&(reduce||t<deadline-1)))return
   // Keep a stable cadence even when a refresh arrives a fraction early.
   const interval=1000/(software?30:60)
   deadline=(Math.abs(t-deadline)<interval*.75?deadline:t)+interval
   const dt=Math.max(0,Math.min(120,t-last))
   last=t;dirty=false
   if(pendingSize){
     // Resizing clears the backing buffer. Paint in the same callback.
     gl.setDrawingBufferSize(...pendingSize)
     pendingSize=null
   }
   const time=reduce?0:t*.001
   actor.position.y=-2.12+.022*Math.sin(time*2)
   if(skull){
     skull.rotation.y=.16*Math.sin(time*.87)
     skull.rotation.x=-.39+.055*Math.sin(time*1.34)+(game.active===2&&!reduce?.085:0)
   }
   focus.target.position.lerp(target,reduce||firstFrame?1:1-Math.exp(-dt/165))
   pool.position.set(focus.target.position.x,.025,focus.target.position.z)
   pool.visible=!!game.active
   focus.position.x=focus.target.position.x*.8;focus.position.z=focus.target.position.z*.83
   for(const [id,o] of cards){
     const u=reduce?1:ease((t-o.start)/470),f=o.fold?(reduce?1:ease((t-o.fold)/440)):0
     if(f>=1){world.remove(o.root);cards.delete(id);continue}
     o.root.visible=u>0
     o.root.position.set(o.x*u*(1-f),.32+Math.sin(u*Math.PI)*.62+(o.x>0?.021:0)+.26*Math.sin(f*Math.PI),-2*(1-u)+o.z*u*(1-f)-f*1.4)
     o.root.rotation.x=-1.21
     o.pivot.rotation.y=Math.PI*(1-(o.up?(reduce?1:ease((t-o.flip)/370)):0)*(1-f))
     o.root.scale.setScalar(1-f)
   }
   flights.forEach((a,i)=>{
     if(!a)return
     const u=reduce?1:clamp((t-a.start)/560),o=flying[i]
     o.position.set(a.x*(1-u)+1.4*u,Math.sin(u*Math.PI)*.9,a.z*(1-u)-1.25*u)
     if(u===1){o.visible=false;flights[i]=null}
   })
   gl.render(world,cam)
   if(firstFrame&&(game.local||skull||performance.now()-opening>=1400)){
     firstFrame=false
     painted()
   }else if(firstFrame&&reduce){
     // Reduced motion has no continuous render loop while the model loads.
     setTimeout(()=>{if(firstFrame)dirty=true},1450)
   }
 }
 resize();requestAnimationFrame(tick)
 return {set,resize,project,conceal}
}
