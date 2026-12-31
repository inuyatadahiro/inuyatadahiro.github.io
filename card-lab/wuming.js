'use strict';
// The drawing, the print and the lighting are separate. Loss of a graphics
// context cannot blank the drawing or any of the rule / identity labels.
function makeQingKong(stage){
  const canvas=stage.querySelector('.diffraction');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const touch=matchMedia('(pointer:coarse)').matches;
  const max=Math.min(touch?900:1130,Math.ceil(stage.querySelector('.landscape').clientWidth*Math.min(devicePixelRatio+0.2,2.15)));
  canvas.width=max;canvas.height=Math.round(max*88/63);
  const fragment=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D printing;
    uniform sampler2D reflectance;
    uniform float gain;
    void main(){
      vec3 code=floor(texture2D(printing,uv).rgb*255.+.5);
      vec4 reflection=texture2D(reflectance,(code.rg+.5)/vec2(256.,128.));
      float opacity=reflection.a*code.b*gain/255.;
      gl_FragColor=vec4(reflection.rgb*opacity,opacity);
    }`;
  const vertex='attribute vec2 pos;varying vec2 uv;void main(){gl_Position=vec4(pos,0.,1.);uv=vec2(.5+.5*pos.x,.5-.5*pos.y);}';
  const light=PrismLight.makeLight();
  let gl,uniform,manual,ready=false,latest=[0,0,0];
  const map=new Image();
  const foil=stage.querySelector('.refraction');
  const failed=()=>{ready=false;foil.classList.remove('is-lit','gpu-ready','worker-lit')};
  let cpu=null,inFlight=false,queued=false;
  function cpuDraw(){
    if(!cpu)return;
    if(inFlight){queued=true;return}
    inFlight=true;
    cpu.postMessage({pose:latest});
  }
  function releaseWorker(){
    cpu?.terminate();cpu=null;
    foil.querySelector('.cpu-light')?.remove();manual=null;
    inFlight=queued=false;
  }
  function localPlate(){
    releaseWorker();failed();
    try{
      const tile=document.createElement('canvas');
      tile.width=Math.min(420,max);tile.height=Math.round(tile.width*1.4);
      tile.className='cpu-light';
      manual=PrismLight.surface(tile,map);manual(latest);
      foil.append(tile);foil.classList.add('is-lit','local-lit');
    }catch{manual=null} // The static facet proof remains visible.
  }
  async function workerPlate(){
    if(cpu||manual)return;
    if(!window.Worker||!window.createImageBitmap||!canvas.transferControlToOffscreen)return localPlate();
    try{
      const image=await createImageBitmap(map);
      if(ready||cpu||manual){image.close();return}
      const tile=document.createElement('canvas');
      tile.width=Math.min(touch?560:760,max);tile.height=Math.round(tile.width*1.4);
      tile.className='cpu-light';
      cpu=new Worker('qingkong-worker.js?v=5');
      const abort=()=>{if(!ready)localPlate()};
      const active=cpu;
      cpu.onmessage=({data})=>{
        if(active!==cpu)return;
        if(data!=='drawn')return abort();
        if(!tile.isConnected){
          foil.append(tile);foil.classList.add('is-lit','worker-lit');
        }
        inFlight=false;
        if(queued){queued=false;cpuDraw()}
      };
      cpu.onerror=abort;
      const surface=tile.transferControlToOffscreen();
      inFlight=true;
      cpu.postMessage({canvas:surface,map:image,pose:latest},[surface,image]);
    }catch{if(!ready)localPlate()}
  }

  function prepare(){
    if(!map.naturalWidth)return;
    try{
      gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,powerPreference:'low-power',preserveDrawingBuffer:true});
      if(!gl)return workerPlate();
      const program=gl.createProgram();
      for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
        const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
        gl.attachShader(program,s);gl.deleteShader(s);
      }
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const position=gl.getAttribLocation(program,'pos');
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,-1,3,3,-1]),gl.STATIC_DRAW);
      gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
      for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
      for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map);
      gl.uniform1i(gl.getUniformLocation(program,'printing'),0);
      gl.activeTexture(gl.TEXTURE1);
      const lut=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,lut);
      for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
      for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,PrismLight.SIZE,PrismLight.ROWS,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.uniform1i(gl.getUniformLocation(program,'reflectance'),1);
      uniform=gl.getUniformLocation(program,'gain');
      gl.viewport(0,0,canvas.width,canvas.height);
      releaseWorker();ready=true;foil.classList.remove('worker-lit','local-lit');foil.classList.add('is-lit','gpu-ready');draw(...latest);
    }catch(err){console.warn('Using masked foil',err);failed();workerPlate()}
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed();workerPlate()});
  canvas.addEventListener('webglcontextrestored',prepare);
  map.onload=prepare;
  map.src='assets/wuming/prism-plate.webp?v=1';
  function draw(x,y,a){
    if(ready){
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,PrismLight.SIZE,PrismLight.ROWS,gl.RGBA,gl.UNSIGNED_BYTE,light(x,y));
      gl.uniform1f(uniform,.74+.26*Math.min(1,a));
      gl.drawArrays(gl.TRIANGLES,0,3);
    }else if(cpu)cpuDraw();
    else if(manual)manual(latest);
  }
  const cast=makeBlackOptics(stage,max);
  const outline=CharacterFoil.mount(stage,true,max);
  function render(x,y,a){
    if(reduce.matches)x=y=a=0;
    latest=[x,y,a];draw(x,y,a);cast(x,y,a);outline(x,y,a);
  }
  render(0,0,0);return {render};
}

function makeBlackOptics(stage,max){
 const pi=Math.PI,tau=pi*2,clamp=x=>Math.min(1,Math.max(0,x));
 const chrome=stage.querySelector('.chrome-glint i');
 const cv=stage.querySelector('.moonfire'),spark=stage.querySelector('.sparks'),petals=stage.querySelector('.petals');
 const c=cv.getContext('2d'),s=spark.getContext('2d');
 const w=Math.min(680,max),h=Math.round(w*1.4);
 for(const a of [cv,spark]){a.width=w;a.height=h}
 function begin(g){g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.setTransform(w/1060,0,0,h/1484,0,0)}
 function arc(cx,cy,r,at,rng,width,col,alpha){
   c.save();c.globalAlpha=alpha;
   const g=c.createRadialGradient(cx,cy,r-width,cx,cy,r+width);
   g.addColorStop(0,'#0000');g.addColorStop(.42,col+'00');g.addColorStop(.50,col+'bc');g.addColorStop(.57,col+'43');g.addColorStop(1,'#0000');
   c.strokeStyle=g;c.lineWidth=width*2;c.beginPath();c.arc(cx,cy,r,at-rng,at+rng);c.stroke();c.restore();
 }
 function spot(g,x,y,r,col,a){
   const p=g.createRadialGradient(x,y,0,x,y,r);p.addColorStop(0,col);p.addColorStop(.17,col+'b0');p.addColorStop(.55,col+'21');p.addColorStop(1,col+'00');
   g.globalAlpha=a;g.fillStyle=p;g.fillRect(x-r,y-r,r*2,r*2);g.globalAlpha=1;
 }
 function star(g,x,y,n,col,a,theta){
   g.save();g.translate(x,y);g.rotate(theta);g.globalAlpha=a;g.fillStyle=col;g.beginPath();g.moveTo(0,-n);g.quadraticCurveTo(2,-2,n*.7,0);g.quadraticCurveTo(2,2,0,n);g.quadraticCurveTo(-2,2,-n*.7,0);g.quadraticCurveTo(-2,-2,0,-n);g.fill();g.restore();
 }
 // The coloured glints take their angle from the same pose, with separate bearings.
 function render(x,y,a){
  if(!c||!s)return;
  begin(c);begin(s);
  const ang=-1.5+x*1.4+y*.56;
  // Interference along the illuminated lunar rim, not across the entire sky.
  const tones=['#92b8fa','#b1f0ef','#ffe6b3','#f194b1','#977ddb'];
  for(let i=0;i<5;i++){
    arc(178,244,125+i*1.9,ang+i*.14,.9-i*.07,2.5,tones[i],.18+a*.56);
    arc(178,244,146+i*2.5,ang+2.5-i*.16,.65,3.5,tones[(i+2)%5],a*.33);
  }
  // Faint concentric etched marks on the moon. Avoid hard artificial polygons.
  for(let i=0;i<16;i++){
    const q=i*tau/16,di=Math.cos(q-ang);
    if(di<.24)continue;
    arc(178,244,117-i%3*2.2,q,.13,1.6,'#e1e9fd',(.04+.19*a)*di);
  }
  // A small specular sweep confined to the painted red edge.
  c.save();
  c.beginPath();c.moveTo(63,485);c.bezierCurveTo(109,448,260,416,840,386);c.lineTo(843,411);c.bezierCurveTo(480,429,222,462,63,485);c.clip();
  let ray=280+430*x-125*y,g=c.createLinearGradient(ray-145,0,ray+145,0);
  g.addColorStop(0,'#fff0');g.addColorStop(.22,'#ed3f3d11');g.addColorStop(.45,'#ff6b34c0');g.addColorStop(.5,'#fff6cb');g.addColorStop(.58,'#fda17b6e');g.addColorStop(1,'#fff0');
  c.globalAlpha=.24+.62*a;c.fillStyle=g;c.fillRect(0,345,880,155);c.restore();
  spot(s,Math.max(78,Math.min(799,ray)),450-(Math.max(78,Math.min(799,ray))-78)*.08,16,'#ffdf9b',.12+a*.38);
  for(const [i,px,py,n] of [[0,71,477,14],[1,493,410,9],[2,854,387,15],[3,82,173,10],[4,561,208,9],[5,1018,435,12],[6,969,1329,13],[7,161,70,12]]){
    const on=Math.pow(clamp((Math.cos(i*2.75+x*4.6+y*3.9)+1)*.5),8);
    star(s,px,py,n,'#fff6de',.05+on*a*.82,.2+i*.18);
  }
  // Fine leaf-print appears on black silk only at a shallow angle.
  const v=clamp((x-.06)*1.6)*clamp((1-y)*.83);
  if(v>.015){
    c.save();c.globalAlpha=v*.62;c.strokeStyle='#a4bad8';c.lineWidth=.9;
    c.beginPath();c.moveTo(542,600);c.bezierCurveTo(646,571,729,537,809,491);c.stroke();
    for(let j=0;j<6;j++){
      const t=j/6,xx=542+267*t,yy=600-109*t;
      c.beginPath();c.moveTo(xx,yy);c.quadraticCurveTo(xx-35,yy-14,xx-39,yy-41);c.quadraticCurveTo(xx+8,yy-24,xx,yy);
      c.moveTo(xx,yy);c.quadraticCurveTo(xx+32,yy+27,xx+61,yy+12);c.quadraticCurveTo(xx+22,yy-10,xx,yy);c.stroke();
    }
    c.restore();
  }
  chrome.style.setProperty('--chrome-x',(x*28-y*11).toFixed(2)+'%');
  chrome.style.setProperty('--chrome-y',(y*18+x*6).toFixed(2)+'%');
  chrome.style.setProperty('--chrome-alpha',(.12+.82*a).toFixed(3));
  petals.style.transform='translate('+(-x*7).toFixed(2)+'px,'+(-y*6).toFixed(2)+'px)';
  // Accent foil is a local reflection on the black chrome, not a global sheen.
  stage.querySelector('.scene-frame').style.opacity=(1-.07*a).toFixed(3);
 }
 return render;
}
