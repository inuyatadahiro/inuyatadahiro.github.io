'use strict';
// The scale proof and the interactive view share the same two faces.
const sheetMode = new URLSearchParams(location.search).get('proof') === '1';
if(sheetMode){
  document.documentElement.classList.add('sheet');
  document.title=document.querySelector('.sheet-title h1').firstChild.textContent+' · 尺寸校样';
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
const style=stage.style, cutout=stage.querySelector('.portrait');
const tilt=stage.querySelector('.tilt').style, reverse=stage.querySelector('.back').style;
const rotator=stage.querySelector('.rotator');
const separateArt=['crown','common'].includes(stage.dataset.rarity);
const fullArt=stage.dataset.rarity==='prismatic'||separateArt;
const film=typeof makeFilm==='function' ? makeFilm(stage) : null;
const turnMS=720;
style.setProperty('--turn-duration',turnMS+'ms');
let flipRaf=0,when=0;
let x=0,y=0,tx=0,ty=0,raf=0,light=true,rear=false,large=false,turning=false,hover=false;
let turnTimer, prev=0, releasedAt=0, releaseX=0, releaseY=0;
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
    if(!fullArt)cutout.style.removeProperty('transform');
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
  tilt.transform='perspective(1150px) rotateX('+(-y*8.25).toFixed(3)+'deg) rotateY('+(x*10.3).toFixed(3)+'deg)';
  if(rear){
    reverse.setProperty('--spot',50+local*50+'%');
    reverse.setProperty('--spotY',50+y*50+'%');
    reverse.setProperty('--prism-x',(x*54+y*32).toFixed(2)+'%');
    reverse.setProperty('--prism-strength',Math.min(.83,1.23*strength).toFixed(3));
  }else if(!fullArt){
    cutout.style.transform='translate3d('+(x*.7).toFixed(3)+'%,'+(y*.358).toFixed(3)+'%,0)';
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
stage.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')reset()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)reset(true)});
reduced.addEventListener('change',()=>reset(true));
window.addEventListener('blur',()=>reset(true));
let target=false;
function activate(back){
 rear=back;stage.classList.toggle('is-back',rear);
 flip.setAttribute('aria-pressed',rear);flip.querySelector('span').textContent=rear?'查看正面':'查看卡背';portrait.disabled=rear;
 for(const face of stage.querySelectorAll('.face')){
  const hide=face.classList.contains('back')!==rear;face.inert=hide;face.setAttribute('aria-hidden',hide);
 }
}
function settle(){
 cancelAnimationFrame(flipRaf);flipRaf=0;activate(target);rotator.style.removeProperty('transform');
 film?.render(false,0,0,0);clearTimeout(turnTimer);turning=false;stage.classList.remove('turning');
}
function turn(now){
 if(!turning)return;
 if(!when)when=now;
 const t=Math.min(1,(now-when)/turnMS),u=t*t*(3-2*t);
 if(t>=.5&&rear!==target)activate(target);
 rotator.style.transform='perspective(1150px) rotateY('+((t<.5?u:u-1)*(target?179:-179)).toFixed(2)+'deg)';
 if(light)film?.render(rear,(t-.5)*1.7,.22,Math.sin(Math.PI*t)*.6);
 if(t<1)flipRaf=requestAnimationFrame(turn);else settle();
}
function showFace(back,animate=true){
 reset(true);target=back;turning=animate&&!reduced.matches;
 stage.classList.toggle('turning',turning);when=0;
 if(turning){flipRaf=requestAnimationFrame(turn);turnTimer=setTimeout(settle,turnMS+150)}else settle();
}
// A direct link to the reverse opens at rest. Regular visits start on the front.
if(location.hash==='#back')showFace(true,false);
flip.onclick=()=>{
 if(turning)return;
 if(separateArt && stage.classList.contains('art-only'))portrait.click();
 showFace(!rear)
};
portrait.onclick=()=>{
 if(fullArt){
   const clean=stage.classList.toggle('art-only');
   if(separateArt){reset(true);invalidate()}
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
