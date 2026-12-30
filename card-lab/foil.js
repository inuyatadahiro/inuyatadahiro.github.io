'use strict';

// The reverse follows the indigo brush strokes. Both faces stop at rest.
function createPainter(canvas){
  const w=canvas.width,h=canvas.height,tau=Math.PI*2;
  const ctx=canvas.getContext('2d',{alpha:false});
  const frame=ctx.createImageData(w,h);
  const output=frame.data;
  for(let i=3;i<output.length;i+=4)output[i]=255;
  const fields=new Map();
  const fraction=n=>n-Math.floor(n);
  const saturate=n=>Math.min(1,Math.max(0,n));
  // Pack two families of groove coordinates, colour phase and foil coverage.
  function emboss(key,ink) {
    const count=w*h;
    const heights=new Float32Array(count);
    for(let i=0;i<count;i++){
      const k=i*4;
      heights[i]=(ink[k]*.26+ink[k+1]*.6+ink[k+2]*.14)/255;
    }
    // Differentiate the wash to emboss the original streaks and torn paper.
    // The packed film coordinates include the local surface slope, so no
    // texture reads or trigonometry per pixel are needed during a gesture.
    const field=new Uint8Array(count*4);
    const flakes=[];
    let seed=37129;
    function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
    for(let j=1;j<h-1;j++) {
      const v=(j/h-.5)*1.397;
      for(let i=1;i<w-1;i++) {
        const n=i+j*w,k=n*4;
        const u=i/w-.5;
        const tone=heights[n];
        const nx=heights[n+1]-heights[n-1],ny=heights[n+w]-heights[n-w];
        const bevel=Math.min(1,1.6*(Math.abs(nx)+Math.abs(ny)));
        const grain=random()-.5;
        let a,b,phase,exposure;
          // A curved grating follows the wash out from the moon.
          const r=Math.sqrt(u*u+v*v);
          const theta=Math.atan2(v,u)/tau;
          const spiral=theta+r*.38;
          const line=Math.sin(tau*(r*52+spiral*3+tone*.88));
          a=spiral+tone*.069+line*.006+grain*.012+nx*.11;
          b=theta-r*.12+ny*.16+line*.018;
          phase=r*1.54+spiral+tone*.31+bevel*.13+grain*.047;
          const wash=saturate((tone-.045)*7)*saturate((.76-tone)*5);
          exposure=(.48+line*.16+grain*.36+bevel)*wash;
        field[k]=fraction(a)*256;
        field[k+1]=fraction(b)*256;
        field[k+2]=fraction(phase)*256;
        field[k+3]=255*saturate(exposure);
        if(random()<.047 && exposure>.25)flakes.push(k,random()*256|0);
      }
    }
    fields.set(key,{field,flakes:new Uint32Array(flakes)});
  }
  const bandA=new Float32Array(256), bandB=new Float32Array(256);
  const glitter=new Float32Array(256);
  const red=new Float32Array(512),green=new Float32Array(512),blue=new Float32Array(512);
  for(let i=0;i<512;i++){
    const phase=tau*i/256;
    red[i]=.045+.89*(.5+.5*Math.cos(phase))**1.28;
    green[i]=.068+.87*(.5+.5*Math.cos(phase-tau/3))**1.22;
    blue[i]=.085+.91*(.5+.5*Math.cos(phase+tau/3))**1.2;
  }
  const beam=x=>Math.exp(-x*x);
  const wrap=x=>x-Math.round(x);
  // Sweep the two lobes at different velocities. Roll also turns the reverse
  // grating. Hue and reflection intensity change independently of position.
  function draw(key,x,y,amount){
    const {field,flakes}=fields.get(key);
    const tilt=Math.hypot(x,y);
    const turn=Math.atan2(y,x)/tau;
    const colourTurn=.41+.24*tilt+turn;
    const power=amount*1.06;
    for(let i=0;i<256;i++){
      const p=i/256;
      let f,g;
        const d=wrap((p-turn-.21-.086*tilt)*2);
        const e=wrap((p-turn+.08+.14*tilt)*2);
        f=.64*beam(d*5.9)+.26*beam((d-.107)*29)+.22*beam((d+.19)*23);
        g=.37*beam(e*6.9)+.135*beam((e-.124)*34);
      bandA[i]=power*f;bandB[i]=power*g;
      glitter[i]=beam(wrap(p-.34*x-.53*y)*19)*amount;
    }
    const shift=Math.round(256*colourTurn)&255;
    for(let i=0;i<field.length;i+=4) {
      const a=bandA[field[i]],b=bandB[field[i+1]];
      const hue=field[i+2]+shift,other=(hue+77)&255,weight=field[i+3];
      output[i]=weight*(a*red[hue]+b*red[other]);
      output[i+1]=weight*(a*green[hue]+b*green[other]);
      output[i+2]=weight*(a*blue[hue]+b*blue[other]);
    }
    for(let i=0;i<flakes.length;i+=2){
      const k=flakes[i];
      const spark=glitter[flakes[i+1]]*(bandA[field[k]]+bandB[field[k+1]]+.12)*360;
      output[k]+=spark;output[k+1]+=spark;output[k+2]+=spark*.93;
    }
    ctx.putImageData(frame,0,0);
  }
  return {emboss,draw};
}

// A single front light pass under the print. All three cards sample the
// same two gratings and the same gold streak, through their own alpha plates.
function makeUnderprint(surface, sources) {
  const w=surface.width,h=surface.height,full=w*88/63;
  const ctx=surface.getContext('2d',{alpha:false});
  if(!ctx)throw Error('Missing 2D surface');
  function plate(src) {
    const tile=new OffscreenCanvas(w,h);
    tile.getContext('2d').drawImage(src,0,0,w,full);
    src.close();
    return tile;
  }
  const [first,cross,texture,night,trim]=sources;
  const weave=plate(texture),skyMask=plate(night),accentMask=plate(trim);
  const width=Math.ceil(w*2.22),height=Math.ceil(full*1.84);
  const glint=new OffscreenCanvas(width,height);
  const g=glint.getContext('2d');
  const ang=122*Math.PI/180,dx=Math.sin(ang),dy=-Math.cos(ang);
  const span=width*Math.abs(dx)+height*Math.abs(dy);
  const ramp=g.createLinearGradient((width-span*dx)/2,(height-span*dy)/2,(width+span*dx)/2,(height+span*dy)/2);
  for(let i=0;i<=90;i+=18){
    for(const [at,tone] of [[4,'#ff9e2700'],[7,'#ff9e2744'],[9,'#fff9b5'],[9.6,'#fffef7'],[11,'#ffbb3d45'],[13,'#ffbb3d00']]){
      if(i+at<=100)ramp.addColorStop((i+at)/100,tone);
    }
  }
  g.fillStyle=ramp;g.fillRect(0,0,width,height);
  const base=new OffscreenCanvas(w,h),accent=new OffscreenCanvas(w,h);
  const b=base.getContext('2d'),a=accent.getContext('2d');
  function sweep(c,s,x,y){
    c.drawImage(s,(width*(x*.01-.5)+w*.5),(height*(y*.01-.5)+full*.5),width,height);
  }
  return ([dx,dy,out,side])=>{
    b.globalCompositeOperation='copy';
    b.drawImage(weave,0,0);
    b.globalCompositeOperation='screen';
    sweep(b,first,dx,dy);
    b.globalAlpha=.67;
    sweep(b,cross,out,side);
    b.globalAlpha=1;
    b.globalCompositeOperation='destination-in';
    b.drawImage(skyMask,0,0);
    a.globalCompositeOperation='copy';
    sweep(a,glint,out,dy);
    a.globalCompositeOperation='destination-in';
    a.drawImage(accentMask,0,0);
    ctx.globalCompositeOperation='source-over';
    ctx.globalAlpha=1;ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='screen';
    ctx.globalAlpha=.94;ctx.drawImage(base,0,0);
    ctx.globalAlpha=.9;ctx.drawImage(accent,0,0);
  };
}

// This file doubles as a same-origin worker, without a blob URL or a dependency.
if(typeof document==='undefined'){
  let painter,underprint;
  self.onmessage=({data})=>{
    if(data.front||data.pose){
      try{
        if(data.front){
          underprint=makeUnderprint(data.front,data.sources);
          underprint([0,0,0,0]);
          self.postMessage('primed');
        }else{
          underprint(data.pose);self.postMessage('painted');
        }
      }catch{underprint=null;self.postMessage('unavailable')}
      return;
    }
    if(data.canvas)painter=createPainter(data.canvas);
    if(data.ink)painter.emboss(data.key,data.ink);
    if(data.frame){
      painter.draw(...data.frame);
      self.postMessage(data.frame[0]);
    }
  };
}

function makeFilm(stage) {
  const compact=matchMedia('(pointer:coarse)').matches || stage.classList.contains('touch-safe');
  const touchSafe=stage.classList.contains('touch-safe');
  const w=Math.min(compact?420:504,Math.round(stage.clientWidth*Math.min(1.27,devicePixelRatio)));
  const h=Math.round(w*88/63);
  const fields=new Set();
  let worker,canvas,painter,busy=false,latest=null,ready=false,failed=false;
  function newSheet(){
    const sheet=document.createElement('canvas');
    sheet.width=w;sheet.height=h;
    sheet.setAttribute('aria-hidden','true');
    return sheet;
  }
  function local(){
    worker?.terminate();worker=null;
    canvas?.remove();canvas=newSheet();
    fields.clear();busy=false;latest=null;
    stage.classList.remove('has-film');
    try{painter=createPainter(canvas)}catch{failed=true}
  }
  function send(frame){
    busy=true;
    worker.postMessage({frame});
  }
  function show(key){
    const host=stage.querySelector('.back .prism');
    if(canvas.parentNode!==host){
      host.append(canvas);
      stage.classList.add('has-film');
    }
  }
  canvas=newSheet();
  if(window.Worker && canvas.transferControlToOffscreen){
    try {
      worker=new Worker('foil.js?v=20.1');
      worker.onerror=()=>{fallback();local()};
      worker.onmessage=({data:key})=>{
        if(key!=='vortex')return receive(key);
        busy=false;
        show(key);
        // Keep only the latest pointer pose when the display outruns the film.
        if(latest){send(latest);latest=null}
      };
      const surface=canvas.transferControlToOffscreen();
      worker.postMessage({canvas:surface},[surface]);
    }catch{local()}
  }else local();

  async function readArt(part) {
    const img=new Image();
    img.src=stage.querySelector('image[href*="'+part+'"]').getAttribute('href');
    await img.decode();
    return img;
  }
  let water;

  function prepare(){
    if(!ready||failed)return;
    const key='vortex';
    if(fields.has(key))return;
    try{
      const mat=document.createElement('canvas');
      mat.width=w;mat.height=h;
      const c=mat.getContext('2d',{willReadFrequently:true});
      c.drawImage(water,0,0,w,h);
      const ink=c.getImageData(0,0,w,h).data;
      mat.width=mat.height=1;
      if(worker)worker.postMessage({key,ink},[ink.buffer]);
      else painter.emboss(key,ink);
      fields.add(key);
    }catch{
      failed=true;
      fallback();
      stage.classList.remove('has-film');
      worker?.terminate();
    }
  }
  readArt('indigo.').then(img=>{
    water=img;ready=true;
    if(stage.classList.contains('is-back'))prepare();
  }).catch(()=>{failed=true});
  // Write only compositor properties on the moving elements. No
  // inherited light coordinates or dynamic gradients on the SVG tree.
  const obverse=stage.dataset.rarity==='prismatic'?makeQingKong(stage):null;
  let active=false,inFlight=false,pending=null,veil=null,lastStrength=-1;
  if(obverse)return {render};
  const layer=name=>stage.querySelector('.'+name).style;
  const primary=layer('ray-a'),cross=layer('ray-b'),gold=layer('ray-gold');
  const rims=[...stage.querySelectorAll('.ray-rim')].map(el=>el.style);
  const skyLayer=layer('sky'),goldLayer=layer('gilt');
  const trims=[...stage.querySelectorAll('.trim')].map(el=>el.style);
  const shift=(sx,sy)=>(touchSafe?'translate(':'translate3d(')+sx.toFixed(2)+'%,'+sy.toFixed(2)+'%'+(touchSafe?')':',0)');

  // The background pass and the back share a worker. Do not enqueue
  // obsolete touch poses. The DOM only needs one small screen layer.
  veil=document.createElement('canvas');
  veil.className='finish veil';
  veil.width=Math.min(448,w);veil.height=Math.round(veil.width*88/63*.70);
  veil.setAttribute('aria-hidden','true');

  function fallback(){
    active=inFlight=false;pending=null;
    veil?.remove();stage.classList.remove('has-underprint');
    lastStrength=-1;
  }
  function submit(data){
    if(inFlight){pending=data;return}
    inFlight=true;
    worker.postMessage({pose:data});
  }
  function receive(status){
    if(status==='unavailable')return fallback();
    if(status==='primed'){
      active=true;
      // Allocate at rest, outside the first drag. During a gesture defer
      // the switch until a new pose is available to avoid a sudden flash.
      if(!stage.matches('.tracking,.turning')){
        stage.classList.add('has-underprint');
        illuminate(0,0,0);
      }
    }
    inFlight=false;
    if(pending){const data=pending;pending=null;submit(data)}
  }
  async function startFront(){
    if(!worker||!window.createImageBitmap||!veil.transferControlToOffscreen||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    try{
      const e=stage.dataset.element,prefix=e==='fire'?'':e+'-';
      const files=['spectrum-a','spectrum-b','foil-weave','mask-'+prefix+'sky','mask-'+prefix+'gilt'];
      const sources=await Promise.all(files.map(async f=>{
        const img=new Image();img.src='assets/'+f+'.webp';
        await img.decode();return createImageBitmap(img);
      }));
      if(!worker){sources.forEach(x=>x.close());return}
      const front=veil.transferControlToOffscreen();
      stage.querySelector('.sky').before(veil);
      worker.postMessage({front,sources},[front,...sources]);
    }catch{fallback()}
  }
  startFront();

  function illuminate(x,y,amount) {
    const a=Math.min(1,amount);
    // A worker completing setup mid-drag must not replace the active layers.
    if(active&&worker && !stage.matches('.tracking,.turning') && !stage.classList.contains('has-underprint')){
      stage.classList.add('has-underprint');lastStrength=-1;
    }
    if(active&&worker&&stage.classList.contains('has-underprint')){
      if(lastStrength!==a){
        veil.style.opacity=a.toFixed(3);
        for(const trim of trims)trim.opacity=(.62*a).toFixed(3);
        lastStrength=a;
      }
      if(!a){pending=null;return}
      const dx=x*16-y*8,dy=y*14+x*7,out=y*6-x*18,side=y*15-x*6;
      submit([dx,dy,out,side]);
      for(const rim of rims)rim.transform=shift(dx,side);
      return;
    }
    if(lastStrength!==a){
      skyLayer.opacity=(.94*a).toFixed(3);
      goldLayer.opacity=(.9*a).toFixed(3);
      for(const trim of trims)trim.opacity=(.62*a).toFixed(3);
      lastStrength=a;
    }
    if(!a)return;
    const dx=x*16-y*8,dy=y*14+x*7,out=y*6-x*18,side=y*15-x*6;
    primary.transform=shift(dx,dy);
    cross.transform=shift(out,side);
    gold.transform=shift(out,dy);
    for(const rim of rims)rim.transform=shift(dx,side);
  }
  function render(back,x,y,amount){
    if(!back)return obverse?obverse.render(x,y,amount):illuminate(x,y,amount);
    pending=null;
    if(!ready||failed)return;
    const key='vortex';
    if(!fields.has(key))prepare();
    if(failed)return;
    const frame=[key,x,y,amount];
    if(!worker){
      painter.draw(...frame);show(key);
    }else if(busy)latest=frame;
    else send(frame);
  }
  return {render};
}
