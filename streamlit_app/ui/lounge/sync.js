const $=id=>document.getElementById(id)
const send=(type,data={})=>parent.postMessage({isStreamlitMessage:true,type:'streamlit:'+type,...data},'*')
const fmt=n=>n.toLocaleString('en-US')
let room,state,end,locked=false,booted=false,lastHeight=0
function painted(){
 document.body.classList.add('painted')
 controls()
}
function measure(){
 const height=Math.ceil(document.querySelector('main').getBoundingClientRect().height)
 if(height>0&&height!==lastHeight){lastHeight=height;send('setFrameHeight',{height})}
}
function fallback(){
 room=null;$('flat').hidden=false;$('scene').hidden=true
 if(state)layout()
 painted()
}
function boot(){
 try{
   room=createRoom($('scene'),fallback,painted)
   room.set(state)
   layout()
 }catch(e){console.warn('Using compact table',e);fallback()}
}
function place(el,x,y){el.style.left=x+'%';el.style.top=y+'%'}
const tags=[]
function layout(){
 if(!state)return
 const n=state.players.length,mobile=$('view').clientWidth<=650
 if(!room&&booted){
   $('flat').replaceChildren()
   for(const cards of [state.board,state.players[0].out?[]:state.players[0].cards]){
     const row=document.createElement('div')
     for(const [r,s] of cards){
       const el=document.createElement('i');el.textContent=r+s[0]
       if('♥♦'.includes(s[0]))el.style.color='#a32732'
       row.append(el)
     }
     $('flat').append(row)
   }
 }
 while(tags.length>n)tags.pop().remove()
 state.players.forEach((p,i)=>{
   if(!tags[i]){
     const el=document.createElement('div')
     el.append(document.createElement('b'),document.createElement('span'))
     $('hud').append(el)
     tags.push(el)
   }
   const tag=tags[i]
   tag.querySelector('small')?.remove()
   tag.className='tag'+(state.active===p.id?' hot':'')+(p.out?' dim':'')
   const [name,chips]=tag.children
   name.textContent=(state.dealer===p.id?'Ⓓ ':'')+p.name;chips.textContent=fmt(p.chips)
   if(!room&&i&&p.cards.length){
     const hand=document.createElement('small');hand.textContent=p.cards.map(([r,s])=>r+s[0]).join(' ');tag.append(hand)
   }
   if(p.id===state.active&&p.id===(state.local?state.viewer:1)){const clock=document.createElement('small');clock.id='clock';tag.append(clock)}
   const a=seatAngle(i,n)
   let [x,y]=room?room.project(Math.sin(a)*5,0,Math.cos(a)*2.54):[50+38*Math.sin(a),50+38*Math.cos(a)]
   if(!i){x=mobile?21:31;y=n>2?92:81}
   else if(Math.abs(Math.sin(a))<.01){x=mobile?25:35;y=23}
   else {x=Math.max(12,Math.min(88,x));y+=Math.cos(a)>.01?16:-13}
   if(n>6){
     x=50+39*Math.sin(a);y=50+39*Math.cos(a)
     if(!i){x=45;y=94}
     if(i===n-1){x=17;y=86}
   }
   place(tag,x,y)
 })
 place($("bank"),room&&!state.local?72:50,room?35:26);$('bank').textContent='POT  '+fmt(state.pot)
 const b=$('bubble');if(b.textContent!==state.speech)b.textContent=state.speech;b.hidden=!state.speech
 place(b,mobile?81:72,Math.max(12,52*b.offsetHeight/$('view').clientHeight))
 countdown()
}
function controls(){
 const l=state.legal
 $('match').textContent=l.check?'Check':l.call?'Call '+fmt(l.call_amount):'Call'
 for(const [id,allowed] of Object.entries({fold:l.fold,match:l.check||l.call,raise:l.raise,slider:l.raise,amount:l.raise,jam:l.all_in})){
   $(id).disabled=!document.body.classList.contains('painted')||locked||!allowed
 }
}
function countdown(){
 if(!$('clock'))return
 const seconds=Math.max(0,Math.ceil((end-performance.now())/1000))
 $('clock').textContent=seconds+'s'
 if(!seconds&&!locked){locked=true;controls()}
}
function render(g){
 const changed=state?.token!==g.token
 const refresh=changed||state?.speech!==g.speech
 document.body.classList.toggle('reduced',!!g.reduced)
 document.body.classList.toggle('local',!!g.local)
 document.querySelector('footer').classList.toggle('private',!!g.local&&!g.viewer)
 state=g;end=performance.now()+g.seconds*1000
 if(changed){
   locked=false
   for(const el of [$('slider'),$('amount')]){
     el.min=Math.min(g.legal.min_raise_total||0,g.legal.max_raise_total||0)
     el.max=g.legal.max_raise_total||0;el.value=el.min
   }
 }
 if(!booted){
   booted=true
   measure()
   requestAnimationFrame(()=>requestAnimationFrame(boot))
 }
 room?.set(g)
 if(refresh)layout()
 controls()
}
$('slider').oninput=()=>{$('amount').value=$('slider').value}
$('amount').oninput=()=>{$('slider').value=$('amount').value}
function act(move){
 if(locked||state.active!==(state.local?state.viewer:1)||!state.legal[move])return
 if(move==='raise'&&(!$('amount').value||!$('amount').reportValidity()))return
 locked=true;controls()
 if(state.local){
   room?.conceal()
   $('flat').replaceChildren()
 }
 const value={token:state.token,move,total:+$('amount').value}
 if(window.previewAction)window.previewAction(value)
 else send('setComponentValue',{value,dataType:'json'})
}
$('fold').onclick=()=>act('fold')
$('match').onclick=()=>act(state.legal.check?'check':'call')
$('raise').onclick=()=>act('raise')
$('jam').onclick=()=>act('all_in')
setInterval(countdown,250)
let lastWidth=0
new ResizeObserver(([entry])=>{
 const w=entry.contentRect.width
 if(w>0&&w!==lastWidth){lastWidth=w;room?.resize();layout()}
 measure()
}).observe(document.querySelector('main'))
window.addEventListener('message',e=>{
 if(e.source===parent&&e.data?.type==='streamlit:render'&&e.data.args?.game)render(e.data.args.game)
})
send('componentReady',{apiVersion:1})
