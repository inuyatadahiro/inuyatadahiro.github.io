'use strict';
// The drawing, the print and the lighting are separate. Loss of a graphics
// context cannot blank the drawing or any of the rule / identity labels.
function makeQingKong(stage){
  const canvas=stage.querySelector('.diffraction');
  const rail=stage.querySelector('.rail i');
  const fall=stage.querySelector('.fall');
  const stars=stage.querySelector('.flash');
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
      gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,powerPreference:'low-power',preserveDrawingBuffer:false});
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
  map.src='assets/qingkong/prism-plate.webp?v=6';
  function draw(x,y,a){
    if(ready){
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,PrismLight.SIZE,PrismLight.ROWS,gl.RGBA,gl.UNSIGNED_BYTE,light(x,y));
      gl.uniform1f(uniform,.74+.26*Math.min(1,a));
      gl.drawArrays(gl.TRIANGLES,0,3);
    }else if(cpu)cpuDraw();
    else if(manual)manual(latest);
  }
  // The most visible glints share the high points of the painting and the die.
  const pts=[[49,145,.48,.19],[211,179,.39,.13],[181,342,.26,.09],[78,459,.38,.11],[320,506,.41,.14],
             [389,397,.39,.1],[466,446,.51,.32],[339,602,.85,.31],[590,121,.68,.33],[798,121,.51,.19],
             [921,220,.39,.17],[960,324,.54,.13],[825,628,.62,.18],[49,926,.63,.09],[912,1151,.64,.41],
             [50,1151,.49,.32],[761,1381,.59,.23],[925,1323,1.08,.59],[147,43,.57,.42],[481,103,.57,.21]];
  const tint=['#ffce87','#a4f9ff','#ffc1a1','#aaf2ff'];
  let seed=1829;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  for(let i=0;i<24;i++){
    const t=i<15;
    pts.push([t?rand()*310:400+rand()*579,t?153+537*rand():116+rand()*29,.04+.13*rand(),.07+.26*rand()]);
  }
  // Keep the foreground glints on one lightweight sheet instead of
  // invalidating the typeset SVG or updating each glint's style per frame.
  stars.width=max;stars.height=canvas.height;
  const starCtx=stars.getContext('2d');
  const star=new Path2D('M0 -43 C3 -7 5 -4 31 0 C5 4 3 7 0 43 C-3 7 -5 4 -31 0 C-5 -4 -3 -7 0 -43Z');
  const flashes=pts.map(([x,y,size,idle],index)=>{
    const angle=(index%3===0?27:-9)*Math.PI/180;
    const m=size*max/1000;
    return {x,y,sin:m*Math.sin(angle),cos:m*Math.cos(angle),idle,phase:rand()*6.28,color:tint[index%4]};
  });
  function glints(x,y,a){
    const c=starCtx;if(!c)return;
    c.resetTransform();c.clearRect(0,0,stars.width,stars.height);
    for(const f of flashes){
      const h=Math.cos(f.phase+x*4.77+y*2.52+f.x*.007-f.y*.005);
      const flash=Math.pow(Math.max(0,h),7);
      const alpha=Math.min(1,f.idle*(1-.58*a)+flash*a*1.3+.05*a);
      if(alpha<.055)continue;
      c.setTransform(f.cos,f.sin,-f.sin,f.cos,f.x*max/1000,f.y*max/1000);
      c.globalAlpha=.53*alpha;c.fillStyle=f.color;c.fill(star);
      c.scale(.56,.84);c.globalAlpha=alpha;c.fillStyle='#fff';c.fill(star);
      c.scale(.56,.32);c.rotate(.79);c.fill(star);
    }
  }
  const layer=selector=>stage.querySelector(selector).style;
  const sun=makeSunlight(stage.querySelector('.sky-optics'),max);
  const outline=CharacterFoil.mount(stage,false,max);
  const fur=layer('.fur-light');
  const leaf=layer('.leaf-light'),rim=layer('.edge-light'),cords=layer('.collar-light');
  const sword=layer('.sword-light'),silk=layer('.brocade');
  const inset=layer('.under-frame'),edge=layer('.moving-rim');
  const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
  const glancing=(x,center,width)=>smooth(1-Math.abs(x-center)/width);
  // Separate angular windows. At centre the sleeve reads as plain cloth.
  // A lit surface does not imply that the other surfaces are lit.
  function reveal(x,y,a){
    sun(x,y);
    const {forward,top,power}=outline(x,y,a);
    // The legacy pearlescent washes stay below the new fine engraving.
    const under=power*smooth((-top-.28)/.68);
    const upper=power*smooth((.61*forward+.79*top-.4)/.6);
    leaf.opacity=(.12+.88*glancing(x+.22*y,-.65,.63)).toFixed(3);
    rim.opacity=(.10+.23*upper).toFixed(3);
    cords.opacity=(.07+.35*under*glancing(x-.62*y,.13,.7)).toFixed(3);
    silk.opacity=(.98*smooth((x-.13)/.5)*(1-.52*smooth((y-.32)/.63))).toFixed(3);
    fur.opacity=(.43*under*glancing(y-.14*x,-.21,1.15)).toFixed(3);
    sword.opacity=(.15+.85*under*glancing(y+.25*x,-.66,.54)).toFixed(3);
    inset.transform='translate('+(-12*x).toFixed(2)+'px,'+(-9*y).toFixed(2)+'px)';
    edge.transform='translateX('+(-583*x+352*y).toFixed(2)+'px)';
  }
  function render(x,y,a){
    if(reduce.matches){x=y=a=0}
    latest=[x,y,a];
    draw(x,y,a);
    reveal(x,y,Math.min(1,a));
    fall.style.transform='translate3d('+(x*5.2).toFixed(2)+'px,'+(y*4.7).toFixed(2)+'px,0)';
    fall.style.setProperty('--incidence',((x*.54-y*.46)*83+50).toFixed(1)+'%');
    rail.style.setProperty('--shineX',((-x*.32+y*.22)*100).toFixed(1)+'%');
    rail.style.setProperty('--shine',Math.min(.82,a*.68+.11).toFixed(2));
    glints(x,y,a);
  }
  render(0,0,0);
  return {render};
}

// The painted sun sits just outside the left trim. Only its reflection moves.
// Coordinates below refer to the 1440 x 1434 painting, including in art view.
function makeSunlight(canvas,plateWidth){
  const c=canvas.getContext('2d');
  if(!c)return ()=>{};
  const W=704,H=800,k=Math.max(.5,Math.min(1,plateWidth/1440));
  canvas.width=Math.round(W*k);canvas.height=Math.round(H*k);
  const cx=56,cy=92;
  const stops=(gradient,list)=>{
    for(const [t,color] of list)gradient.addColorStop(t,color);
    return gradient;
  };
  // Cache a short, feathered section of each lens surface. The high-energy
  // white reflection and its broad displaced colours can turn separately.
  function arc(radius,reach,palette){
    const tile=document.createElement('canvas');
    const width=Math.ceil(radius*1.24),height=2*Math.ceil(radius*reach);
    tile.width=width;tile.height=height;
    const p=tile.getContext('2d');
    const spectrum=p.createRadialGradient(0,height/2,radius*.74,0,height/2,radius*1.22);
    p.fillStyle=stops(spectrum,palette);
    p.fillRect(0,0,width,height);
    p.globalCompositeOperation='destination-in';
    const fade=p.createRadialGradient(radius,height/2,0,radius,height/2,height/2);
    p.fillStyle=stops(fade,[[0,'#fff'],[.38,'#ffffffce'],[.76,'#ffffff40'],[1,'#ffffff00']]);
    p.fillRect(0,0,width,height);
    return (angle,scale,alpha)=>{
      c.save();c.translate(cx,cy);c.rotate(angle);c.scale(scale,scale);
      c.globalAlpha=alpha;c.drawImage(tile,0,-height/2);c.restore();
    };
  }
  const inner=arc(192,.88,[
    [0,'#9edbff00'],[.21,'#72e5ff25'],[.34,'#9693ff54'],[.415,'#6fe4ff75'],
    [.47,'#a0fff599'],[.515,'#e6ffb286'],[.536,'#fffbeecd'],[.562,'#ffeb9c86'],
    [.63,'#ff907868'],[.75,'#f891e825'],[1,'#d573ee00']
  ]);
  const corona=arc(289,.92,[
    [0,'#926afe00'],[.22,'#9b5aff22'],[.34,'#5c8dff5e'],[.43,'#50fbff89'],
    [.515,'#95ffcf75'],[.55,'#feffae90'],[.629,'#ffb07794'],[.735,'#ff6b9873'],
    [.82,'#e68fff40'],[1,'#b398ff00']
  ]);
  const rim=arc(287,.62,[
    [0,'#f9ffff00'],[.49,'#92faff00'],[.53,'#b3fdf7ad'],[.54,'#fffef5ee'],
    [.55,'#fffddaa8'],[.579,'#ffcc8900'],[1,'#ffcc8900']
  ]);
  const echo=arc(519,.63,[
    [0,'#d488ff00'],[.25,'#8687ff0a'],[.39,'#7bcfff50'],[.48,'#78ffe074'],
    [.55,'#ffeea37a'],[.64,'#ffa97560'],[.74,'#ff97bf1b'],[1,'#ea93ff00']
  ]);
  // Unit discs are softened in the original drawing's peach, mint and violet.
  // A coloured rim stays a little out of focus relative to its own centre.
  function disc(stopsList,mask=0){
    const sprite=document.createElement('canvas');
    sprite.width=sprite.height=224;
    const p=sprite.getContext('2d');
    p.fillStyle=stops(p.createRadialGradient(112,112,0,112,112,112),stopsList);
    p.fillRect(0,0,224,224);
    if(mask){
      // Off-axis caustics have one bright lip and an open, defocused side.
      p.globalCompositeOperation='destination-in';
      const falloff=p.createRadialGradient(112+47*mask,112+78*mask,9,112+47*mask,112+78*mask,158);
      p.fillStyle=stops(falloff,[[0,'#fff'],[.30,'#ffffffc0'],[.73,'#ffffff26'],[1,'#ffffff00']]);
      p.fillRect(0,0,224,224);
    }
    return (x,y,rx,ry,rotation,opacity)=>{
      if(opacity<.006)return;
      c.save();c.translate(x,y);c.rotate(rotation);c.globalAlpha=Math.min(opacity,1);
      c.drawImage(sprite,-rx,-ry,2*rx,2*ry);c.restore();
    };
  }
  const gold=disc([[0,'#fffef7'],[.13,'#fffee8f9'],[.33,'#ffecb6bb'],[.56,'#ffaf8d72'],[.83,'#ff84bc16'],[1,'#ff70bc00']]);
  const milk=disc([[0,'#fffff9'],[.21,'#fffefbcc'],[.62,'#fffff742'],[1,'#fff9d200']]);
  const mint=disc([[0,'#f9fff9e0'],[.37,'#adffdfcf'],[.57,'#63ffea8b'],[.75,'#77d6ff55'],[1,'#6abfff00']]);
  const rose=disc([[0,'#ffc5d231'],[.53,'#ff9ea541'],[.69,'#ffd5b772'],[.76,'#fff8a095'],[.85,'#f994c241'],[1,'#ed83e900']],-1);
  const ice=disc([[0,'#b2fdf04b'],[.4,'#9ef9ff6e'],[.65,'#ac9dff67'],[.73,'#76f2ffaa'],[.79,'#fdffbc89'],[.87,'#ff98bf44'],[1,'#ff78ad00']],1);
  const catchlight=disc([[0,'#ffffff'],[.38,'#fffef1f0'],[.62,'#fff5bec0'],[.87,'#ffe49230'],[1,'#ffc28500']]);
  const peach=disc([[0,'#fffabbf2'],[.33,'#ffe591d3'],[.54,'#ffbf8d78'],[.8,'#fc829832'],[1,'#fd75be00']]);
  const lilac=disc([[0,'#f9edffa3'],[.22,'#d2e6ff8d'],[.49,'#dbb6ff77'],[.82,'#b987ff33'],[1,'#ada3ff00']]);
  const bell=(t,w)=>Math.exp(-t*t/(w*w));
  const spike=new Path2D('M-100 0Q-4 -2 0 -6Q5 -2 100 0Q5 2 0 6Q-5 2 -100 0Z');
  const paint=(x,y)=>{
    const toward=-.63*x-.77*y,across=.77*x-.63*y;
    const sunward=bell(toward-.83,.66)*bell(across,.72);
    const direct=bell(toward-.78,.47)*bell(across,.39);
    const silver=.48+.49*sunward+.03*Math.cos(3*across);
    const angle=.74+.28*across;
    const incidence=1+.062*toward;
    const sx=cx+190*incidence*Math.cos(angle),sy=cy+190*incidence*Math.sin(angle);
    c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    c.clearRect(0,0,W,H);
    // Soft shafts extend into clear air; their origin stays on the painted halo.
    const light=.68+.32*sunward;
    const near=bell(across-.38,.53),far=bell(across+.66,.52);
    const shaft=1.14+.12*across;
    // Wide shafts are broken by the same scattering that tints the far ring.
    for(const [offset,focus,len,r,opacity] of [
      [-.22,277,241,22,.13],[-.1,295,308,87,.12],[.012,317,290,28,.24],
      [.082,304,295,9,.11],[.129,270,285,21,.22],[.22,286,272,63,.15]
    ]){
      const d=shaft+offset;
      milk(cx+focus*Math.cos(d),cy+focus*Math.sin(d),len,r,d,opacity*(.59+near*.75));
    }
    gold(cx+46,cy+36,228,203,0,.57*light);
    milk(cx+150,cy+237,320,67,1.02+.055*across,.28*light);
    milk(cx+108,cy+295,306,20,1.22+.062*across,.22*light);
    mint(cx+83,cy+261,277,45,1.26+.065*across,.24*light);
    inner(angle+.075,incidence,.74+.23*sunward);
    corona(1.03+.36*across,1+.082*toward,.72+.22*sunward);
    rim(1.13+.49*across,1+.065*toward,.55+.42*bell(across-.16,.41));
    echo(1.255-.36*across,1-.093*toward,.38+.52*far);
    rim(1.28-.35*across,1.788-.166*toward,.11+.21*far);
    const caustic=1.21-.46*across,delta=518-48*toward;
    gold(cx+delta*Math.cos(caustic),cy+delta*Math.sin(caustic),74,27,caustic-1.57,.04+.26*far);

    // Camera ghosts track the line joining the original green and cyan flares.
    // Each spans a different range of motion rather than riding the sun as one.
    function ghost(brush,px,py,depth,r,stretch,energy){
      const d=depth*toward,skew=across*depth;
      const dx=d+skew*.64,dy=d-skew*.54;
      const size=r*(1+.17*toward+.16*across);
      brush(px+dx,py+dy,size,size*stretch,-.31+.13*across,energy);
    }
    ghost(rose,260,313,14,69,.91,.33+.58*sunward);
    ghost(peach,248,303,13,42,.79,.43+.55*near);
    ghost(mint,266,321,17,36,.82,.17+.6*far);
    ghost(catchlight,289,349,18,7,.91,.48+.42*sunward);
    ghost(ice,331,371,31,59,.83,.44+.45*near);
    ghost(mint,337,375,28,58,.77,.73+.23*far);
    ghost(milk,336,377,31,26,.53,.58+.34*sunward);
    ghost(rose,413,461,48,29,.82,.57+.25*near);
    ghost(lilac,415,467,49,40,.79,.54+.3*far);
    ghost(catchlight,438,481,50,6,.9,.52+.41*sunward);
    ghost(ice,484,532,39,104,.89,.28+.4*sunward);
    ghost(peach,491,548,42,41,.9,.27+.38*sunward);
    // The sun glances off the near lip, so the bright point can travel along it.
    gold(sx,sy,114,109,angle,silver*.92);
    milk(sx,sy,71,63,angle,.98);
    const roll=.17+.23*across;
    milk(sx,sy,134+direct*53,4.4,roll,silver*.97);
    gold(sx,sy,102,9.7,roll,silver*.58);
    milk(sx,sy,88+direct*49,4.5,roll+1.57,silver);
    milk(sx,sy,57+direct*21,2.2,roll-.77,.48+.5*direct);
    milk(sx,sy,44+direct*42,2.8,roll+.8,.58+.37*direct);
    catchlight(sx,sy,15+direct*10,15+direct*10,0,1);
    // A fine diffraction spike follows the tangent of the near ring.
    c.save();c.translate(sx,sy);c.rotate(roll);c.globalAlpha=.49+sunward*.5;
    const extent=91+66*direct;
    c.fillStyle=stops(c.createLinearGradient(-extent,0,extent,0),
      [[0,'#ffabe300'],[.31,'#fffddd77'],[.48,'#fffef9'],[.56,'#fffef9'],[.73,'#fff1d6a0'],[1,'#88e2ff00']]);
    c.scale(extent/100,1);c.fill(spike);
    c.rotate(Math.PI/2);c.scale(.66,.58);c.fill(spike);
    c.restore();
  };
  return paint;
}
