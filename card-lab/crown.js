'use strict';
// Only the visible card is instantiated. At rest the canvas retains one frame.
function makeFilm(stage){
 const scene=stage.dataset.plate,night=scene==='pine',touch=matchMedia('(pointer:coarse)').matches;
 let canvas=stage.querySelector('canvas.sunprint'),renderer,pose=[0,0,0],worker,sequence=0;
 const chrome=stage.querySelector('.strike i');
 const [blade,palm,needles,moon,fur,dog]=stage.querySelectorAll('.reflectors i');
 function catches(x,y,strength){
   const spot=(angle,aperture)=>1/(1+(angle/aperture)**4);
   const pair=night?CrownOptics.exposure(x,y):null;
   const hit=(px,py)=>CrownOptics.incident(pair,px,py);
   if(night){
     // Keep the point of light registered to the moving crest of the moon ring.
     const arc=2*Math.PI*(.114-.205*x+.293*y),radius=38/(1100*.054);
     const X=100*(Math.cos(arc)*radius-.5),Y=100*(Math.sin(arc)*radius-.5);
     moon.style.transform='translate('+X.toFixed(2)+'%,'+Y.toFixed(2)+'%)';
     moon.style.opacity=(.47+.53*hit(289,237)).toFixed(2);
     fur.style.opacity=(1.08*hit(1021,405)*spot(.57*x+.33*y-.52,.22)).toFixed(2);
     dog.style.opacity=(hit(583,756)*spot(-.45*x+.66*y-.43,.22)).toFixed(2);
   }
   // Anchor the sword glint to the same rake that lights the blade.
   const progress=night?Math.min(1,Math.max(0,.88+.86*x+.30*y))*strength
                       :Math.min(1,Math.max(0,.45+.44*y-.22*x))*strength;
   // Signed distances measured on the original red blade, from the guard to its tip.
   const glintWidth=1100*.079;
   const dx=-31*progress/glintWidth,dy=242*progress/glintWidth;
   const bladeFlash=night?hit(406-31*progress,676+242*progress):spot(.54*x+.26*y+.13,.34);
   blade.style.transform='translate('+(-50+100*dx).toFixed(2)+'%,'+(-50+100*dy).toFixed(2)+'%) rotate(7deg) scale('+(1+strength*.34*bladeFlash).toFixed(2)+')';
   if(night){
     blade.style.opacity=(.49+.51*bladeFlash).toFixed(2);
     palm.style.opacity=(.61+.39*hit(738,600)).toFixed(2);
     needles.style.opacity=(.96*hit(832,380)).toFixed(2);
     return;
   }
   blade.style.opacity=(.78+strength*(.82*bladeFlash-.55)).toFixed(2);
   palm.style.opacity=(.68+strength*(.85*spot(x-.35*y-.42,.42)-.52)).toFixed(2);
   needles.style.opacity=(.52+strength*(.82*spot(.61*x+y+.51,.39)-.39)).toFixed(2);
 }
 if(night)catches(0,0,0);
 const width=Math.max(384,Math.min(touch?890:1180,Math.ceil(stage.clientWidth*Math.min(2.35,devicePixelRatio+.25))));
 const plates=(night?['print','layers','relief']:['print','layers']).map(type=>{
   const img=new Image();img.src='assets/crown/'+scene+'-'+type+'.webp'+(type==='relief'?'?v=29':'');return img;
 });
 const size=(c,w)=>{c.width=w;c.height=Math.round(w*1536/1180)};
 function swap(){
   const el=canvas.cloneNode(false);canvas.replaceWith(el);canvas=el;
 }
 function local(){
   ++sequence;worker?.terminate();worker=null;swap();size(canvas,Math.min(width,420));
   stage.dataset.optics='cpu';renderer=CrownOptics.cpu(canvas,plates,night);renderer(...pose);
 }
 async function software(){
   if(!window.Worker||!window.OffscreenCanvas||!canvas.transferControlToOffscreen||!window.createImageBitmap)return local();
   const ticket=++sequence;renderer=null;
   try{
     const images=await Promise.all(plates.map(img=>createImageBitmap(img)));
     if(ticket!==sequence)return;
     swap();size(canvas,Math.min(width,touch?460:590));
     worker=new Worker('crown-worker.js?v=29');
     let active=true,pending=false;
     const offscreen=canvas.transferControlToOffscreen();
     renderer=()=>{if(active)pending=true;else{active=true;worker.postMessage({pose})}};
     worker.onmessage=({data})=>{
       if(ticket!==sequence)return;
       if(data==='fallback')return local();
       active=false;
       if(pending){pending=false;renderer(...pose)}
     };
     worker.onerror=()=>{if(ticket===sequence)local()};
     worker.postMessage({canvas:offscreen,images,night,pose},[offscreen,...images]);stage.dataset.optics='worker';
   }catch{local()}
 }
 function setup(){
   size(canvas,width);
   try{
     renderer=night&&!plates[2]?null:CrownOptics.gpu(canvas,plates,night);
     if(!renderer)return software();
     stage.dataset.optics='gpu';renderer(...pose);
     canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();software()},{once:true});
   }catch{software()}
 }
 Promise.all(plates.map((img,i)=>i===2?img.decode().catch(()=>{plates.length=2}):img.decode())).then(setup).catch(()=>{stage.dataset.optics='fixed'});
 return {render(back,x,y,amount){
   if(back||stage.classList.contains('art-only'))return;
   if(x===pose[0]&&y===pose[1]&&amount===pose[2])return;
   catches(x,y,amount);
   chrome.style.transform='translateX('+(-5+37*x+22*y).toFixed(2)+'%)';
   chrome.style.opacity=(.38+amount*.53).toFixed(2);
   pose=[x,y,amount];renderer?.(...pose);
 }};
}
