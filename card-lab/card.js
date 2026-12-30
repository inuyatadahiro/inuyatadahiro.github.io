'use strict';
// The scale proof and the interactive view share the same two faces.
const sheetMode = new URLSearchParams(location.search).get('proof') === '1';
if(sheetMode){
  document.documentElement.classList.add('sheet');
  document.title=document.querySelector('.sheet-title h1').firstChild.textContent+' · 尺寸校样 V13';
  const reverse = document.querySelector('.back');
  reverse.inert=false;
  reverse.removeAttribute('aria-hidden');
  const printButton = document.getElementById('print-sheet');
  printButton.onclick=()=>window.print();
} else {
  window.addEventListener('beforeprint',()=>document.documentElement.classList.add('sheet'));
  window.addEventListener('afterprint',()=>document.documentElement.classList.remove('sheet'));
  interactiveCard();
}

function interactiveCard(){
const byId = id => document.getElementById(id);
const stage=byId('stage'), flip=byId('flip'), foil=byId('foil'), portrait=byId('portrait'), zoom=byId('zoom'), viewer=byId('viewer');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
// One rigid outer plane, flattened print layers on touch.
const fullArt=stage.dataset.rarity==="prismatic";
const touchSafe=matchMedia('(any-pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  new URLSearchParams(location.search).get('stable')==='1';
if(touchSafe)stage.classList.add('touch-safe');
const rotator=stage.querySelector('.rotator');
const faces=[...stage.querySelectorAll('.face')];
const style=stage.style, cutout=stage.querySelector('.portrait');
const portraits=[...stage.querySelectorAll('.portrait')];
let cachedInkReady=false;
const depths=[...stage.querySelectorAll('.depth-plate')].map(el=>({style:el.style, gain:el.dataset.depth==='near'?2.65:1.32}));
const tilt=stage.querySelector('.tilt').style, reverse=stage.querySelector('.back').style;
const film=typeof makeFilm==='function' ? makeFilm(stage) : null;
const turnMS=720;
style.setProperty('--turn-duration',turnMS+'ms');
let flipRaf=0,when=0;
let x=0,y=0,tx=0,ty=0,raf=0,light=true,rear=false,large=false,turning=false,hover=false;
let turnTimer, prev=0, releasedAt=0, releaseX=0, releaseY=0, flipTarget=null;
if(touchSafe&&!fullArt){
 const raster=[...stage.querySelectorAll('.touch-portrait,.touch-relief')];
 Promise.all(raster.map(img=>img.decode())).then(()=>{cachedInkReady=true;if(!hover&&!turning&&!raf)stage.classList.add('touch-raster')}).catch(()=>{});
}
const frameProps=['--spot','--spotY','--prism-x','--prism-strength'];
let bounds;
function invalidate(){bounds=null}
window.addEventListener('resize',invalidate,{passive:true});
window.addEventListener('scroll',invalidate,{passive:true,capture:true});
if(window.ResizeObserver)new ResizeObserver(invalidate).observe(stage);
function reset(force=false){
  if(hover){releasedAt=performance.now();releaseX=x;releaseY=y}
  tx=ty=0;hover=false;
  if(force || (!x && !y)){
    cancelAnimationFrame(raf);raf=x=y=prev=0;
    stage.classList.remove('tracking');
    film?.render(false,0,0,0);
    tilt.removeProperty('transform');
    for(const img of portraits)img.style.removeProperty('transform');
    if(cachedInkReady && !turning)stage.classList.add('touch-raster');
    for(const {style} of depths)style.removeProperty('transform');
    bounds=null;
    frameProps.forEach(k=>reverse.removeProperty(k))
  }
  else wake();
}
function wake(){if(!raf)raf=requestAnimationFrame(paint)}
function paint(now){
  raf=0;
  if(hover){
    // Give the first contact more weight than subsequent fine adjustments.
    const k=prev?1-Math.exp(-Math.max(0,now-prev)/31):.72;
    x+=(tx-x)*k;y+=(ty-y)*k;
  }else{
    const t=Math.max(0,(now-releasedAt)/440);
    if(t>=1)return reset(true);
    const decay=(1-t)**3;
    x=releaseX*decay;y=releaseY*decay;
  }
  prev=now;
  const local=rear?-x:x;
  const strength=Math.min(1,Math.hypot(x,y));
  tilt.transform=(touchSafe?'perspective(1150px) ':'')+'rotateX('+(-y*8.25).toFixed(3)+'deg) rotateY('+(x*10.3).toFixed(3)+'deg)';
  if(rear && light){
    reverse.setProperty('--spot',50+local*50+'%');
    reverse.setProperty('--spotY',50+y*50+'%');
    reverse.setProperty('--prism-x',(x*54+y*32).toFixed(2)+'%');
    reverse.setProperty('--prism-strength',Math.min(.83,1.23*strength).toFixed(3));
  }else if(!rear&&!fullArt){
    for(const img of portraits)img.style.transform=(touchSafe?'translate(':'translate3d(')+(x*.7).toFixed(3)+'%,'+(y*.358).toFixed(3)+'%'+(touchSafe?')':',0)');
    // Match the existing smoothed pose. Near relief moves farther than the
    // paper cutout; each local foil mask moves with the same plane.
    for(const {style,gain} of depths){
      style.transform=(touchSafe?'translate(':'translate3d(')+(x*gain).toFixed(3)+'%,'+(y*gain*.67).toFixed(3)+'%'+(touchSafe?')':',0)');
    }
  }
  if(light)film?.render(rear,x,y,Math.min(1,strength*(rear?1.52:2.2)));
  if(Math.abs(tx-x)+Math.abs(ty-y)>.001)wake();
  else{prev=0;if(!hover)reset(true)}
}
const visible=new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)reset(true)});
visible.observe(stage);
function point(e){
 if(turning || large || !e.isPrimary || reduced.matches || (e.pointerType==='touch' && !e.buttons))return;
 if(e.type==='pointerdown'&&e.pointerType!=='mouse')stage.setPointerCapture(e.pointerId);
 const b=bounds||(bounds=stage.getBoundingClientRect());
 const clamp=n=>Math.max(-1,Math.min(1,n));
 tx=clamp(2*(e.clientX-b.left)/b.width-1);
 ty=clamp(2*(e.clientY-b.top)/b.height-1);
 if(!hover){
   stage.classList.add('tracking');
   prev=0;
 }
 hover=true;wake();
}
stage.addEventListener('pointerdown',point,{passive:true});
stage.addEventListener('pointermove',point,{passive:true});
stage.addEventListener('pointerleave',e=>{if(hover&&!stage.hasPointerCapture(e.pointerId))reset()});
stage.addEventListener('pointercancel',()=>reset());
stage.addEventListener('lostpointercapture',()=>{if(hover)reset()});
stage.addEventListener('pointerup',e=>{if(e.isPrimary&&e.pointerType!=='mouse')reset()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){reset(true);if(turning)settle()}});
reduced.addEventListener('change',()=>{reset(true);if(turning)settle()});
window.addEventListener('blur',()=>{reset(true);if(turning)settle()});
// At t=.32 the bevel is edge-on. Light the face that is currently visible.
function glint(now) {
 flipRaf=0;
 if(!turning || !light || reduced.matches || document.hidden)return;
 if(!when)when=now;
 const t=Math.max(0,Math.min(1,(now-when)/turnMS));
 const visibleBack=t<.32?!rear:rear;
 const p=t<.32?t/.32:(t-.32)/.68;
 const dir=rear?1:-1;
 const gain=Math.sin(Math.PI*p);
 film.render(visibleBack,dir*(p*2.6-1.3),dir*(visibleBack ? .56-p*.24 : .46-p*.69),gain*1.2);
 reverse.setProperty('--spot',100*(dir===1?p:1-p)+'%');
 reverse.setProperty('--spotY',(30+38*p)+'%');
 if(t<1)flipRaf=requestAnimationFrame(glint);
}
function activateFace(back){
 rear=back;
 stage.classList.toggle('is-back',rear);
 flip.setAttribute('aria-pressed',rear);flip.querySelector('span').textContent=rear?'查看正面':'查看卡背';
 portrait.disabled=rear;
 for(const face of faces){
   const hide=face.classList.contains('back')!==rear;face.inert=hide;face.setAttribute('aria-hidden',hide)
 }
}
function flatTurn(now){
 flipRaf=0;
 if(!turning)return;
 if(!when)when=now;
 const t=Math.min(1,Math.max(0,(now-when)/turnMS));
 const ease=t*t*(3-2*t);
 // The printed side swaps only at the narrowest point; never stack faces.
 if(t>=.5 && rear!==flipTarget)activateFace(flipTarget);
 const angle=(t<.5?ease:ease-1)*(flipTarget?179:-179);
 rotator.style.transform='perspective(1150px) rotateY('+angle.toFixed(3)+'deg)';
 if(light)film?.render(rear,(t-.5)*1.7,.22,Math.sin(Math.PI*t)*.68);
 if(t<1)flipRaf=requestAnimationFrame(flatTurn);else settle();
}
function settle(){
 cancelAnimationFrame(flipRaf);flipRaf=0;
 if(touchSafe && flipTarget!==null){activateFace(flipTarget);rotator.style.removeProperty('transform');flipTarget=null;}
 reverse.removeProperty('--spot');reverse.removeProperty('--spotY');
 film?.render(false,0,0,0);
 clearTimeout(turnTimer);turning=false;stage.classList.remove('turning');if(cachedInkReady)stage.classList.add('touch-raster')
}
stage.querySelector('.rotator').addEventListener('transitionend',e=>{if(e.target===e.currentTarget && e.propertyName==='transform')settle()});
function showFace(back, animate=true){
 reset(true);
 turning=animate && !reduced.matches;
 stage.classList.toggle('turning',turning);
 clearTimeout(turnTimer);cancelAnimationFrame(flipRaf);
 if(touchSafe && turning){
   flipTarget=back;when=0;
   flipRaf=requestAnimationFrame(flatTurn);
   turnTimer=setTimeout(settle,turnMS+140);
   return;
 }
 activateFace(back);
 if(turning){
   if(film && light){
     when=0;flipRaf=requestAnimationFrame(glint);
   }
   turnTimer=setTimeout(settle,turnMS+100);
 }
}
// A direct link to the reverse opens at rest. Regular visits start on the front.
if(location.hash==='#back')showFace(true,false);
flip.onclick=()=>{if(!turning)showFace(!rear)};
portrait.onclick=()=>{
 if(fullArt){
   const clean=stage.classList.toggle('art-only');
   portrait.setAttribute('aria-pressed',clean);
   portrait.querySelector('span').textContent=clean?'恢复卡面':'欣赏插画';
   return;
 }
 const hidden=stage.classList.toggle('without');
 portrait.setAttribute('aria-pressed',hidden);
 portrait.querySelector('span').textContent=hidden?'显示立绘':'隐藏立绘';
 cutout.setAttribute('aria-hidden',hidden);
};
foil.onclick=()=>{light=!light;reset(true);stage.classList.toggle('matte',!light);foil.setAttribute('aria-checked',light)};
zoom.onclick=()=>{
 reset(true);large=!large;document.body.classList.toggle('zoomed',large);
 zoom.setAttribute('aria-pressed',large);zoom.title=large?'还原尺寸':'放大卡牌';
 zoom.setAttribute('aria-label',zoom.title);
 zoom.querySelector('path').setAttribute('d',large?'M5 5l14 14M19 5L5 19':'M9 4H4v5M15 4h5v5M4 15v5h5m11-5v5h-5');
 viewer.scrollTop=0;viewer.scrollLeft=large ? Math.max(0,(viewer.scrollWidth-viewer.clientWidth)/2) : 0;
};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&large)zoom.click()});
}
