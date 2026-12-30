'use strict';
// Packed facets: 256 pitches, 32 groove directions per metal, eight metals.
// WebGL and the software path share both the response table and the signed dies.
const CrownOptics=(()=>{
 const tau=2*Math.PI;
 function curve(d,s){d=(d-Math.round(d))/s;return 1/(1+d*d*d*d)}
 // Two unused rows of the atlas hold the moving gilding and its refracted
 // shoulder. Four different groove directions catch the same incident light.
 const GOLD=240,PRISM=241;
 const angles=[[.57,.33],[-.45,.66],[.205,-.293],[-.61,-.35]];
 const gems=[[255,128,93],[255,204,79],[92,211,158],[61,200,222],
             [85,131,249],[157,109,237],[220,106,188],[227,90,107]];
 // Each engraving catches a different azimuth. The first four numbers
 // locate the shallow and grazing ends of its highlight on the original
 // 1536px-wide painting. The last two are the soft radii of that reflection.
 const cuts=[
   [933,566,1052,423,203,174], // collar to ear
   [969,619,1069,800,275,227], // brocade in shadow
   [851,777,754,614,247,180],  // forearm to hand
   [673,720,302,863,263,183],  // sleeping dog
   [396,854,421,594,184,258],  // blade
   [305,256,271,218,266,228],  // moon
   [888,371,611,407,380,206],  // lower bough
   [901,335,1155,249,320,227]  // high needles
 ];
 const unit=a=>Math.max(0,Math.min(1,a));
 const ease=a=>a*a*(3-2*a);
 function exposure(x,y){
   const azimuth=(Math.atan2(y,x)/tau+1)*cuts.length;
   const index=Math.floor(azimuth),t=azimuth-index;
   const slope=Math.hypot(x,y),travel=unit((slope-.09)/1.09);
   const lift=ease(unit((slope-.014)/.275));
   function lobe(i,side){
     const [x0,y0,x1,y1,w,h]=cuts[i%cuts.length];
     // Motion across the grain deflects a highlight along the tangent.
     const px=x0+(x1-x0)*travel-(y1-y0)*side*.41;
     const py=y0+(y1-y0)*travel+(x1-x0)*side*.41;
     return {px,py,sx:1/w,sy:1/h,weight:lift*ease(1-Math.abs(side))};
   }
   return [lobe(index,t),lobe(index+1,t-1)];
 }
 const focus=v=>1-(1-v)*(1-v)*(1-v);
 function incident(pair,x,y){
   let sum=0;
   for(const r of pair){
     const dx=(x-r.px)*r.sx,dy=(y-r.py)*r.sy;
     sum+=r.weight*ease(Math.max(0,1-dx*dx-dy*dy));
   }
   return focus(sum);
 }
 // The software renderer only needs to visit the two illuminated patches.
 // Store one value for all three passes (print, displaced foil and relief).
 function illuminate(field,w,h,pair){
   field.fill(0);
   const dx=1180/w,dy=1536/h;
   for(const r of pair){
     if(!r.weight)continue;
     const x0=Math.max(0,Math.floor((r.px-1/r.sx-160)/dx)),x1=Math.min(w,Math.ceil((r.px+1/r.sx-160)/dx));
     const y0=Math.max(0,Math.floor((r.py-1/r.sy)/dy)),y1=Math.min(field.length/w,Math.ceil((r.py+1/r.sy)/dy));
     for(let j=y0;j<y1;j++){
       const v=((j+.5)*dy-r.py)*r.sy,rsq=1-v*v;
       for(let i=x0;i<x1;i++){
         const u=(160+(i+.5)*dx-r.px)*r.sx;
         field[w*j+i]+=r.weight*ease(Math.max(0,rsq-u*u));
       }
     }
   }
 }
 function reliefTable(out,x,y){
   // Split colour is only visible at an oblique angle. The narrow bright
   // ridge and the softer interference shoulder travel at different rates.
   const slope=Math.hypot(x,y);
   const fire=ease(unit((slope-.11)/.37));
   // Keep the collar, light fur and hand in warm metal. The colour
   // shoulder is polished most strongly into the shadowed fabric.
   const lustre=[.62,.82,.88,.93];
   for(let family=0;family<4;family++){
     const [u,v]=angles[family],dot=x*u+y*v,cross=x*v-y*u;
     const silver=family===2;
     const width=[.15,.148,.096,.166][family];
     for(let i=0;i<64;i++){
       const p=i/64,phase=p+dot;
       const band=curve(phase-.27,width),glint=curve(phase-.259,.051);
       const echo=curve(phase-.78,width*.56);
       const j=((GOLD<<8)+64*family+i)*4,k=j+1024;
       out[j]=Math.min(255,245+band*24+echo*16);
       out[j+1]=Math.min(255,175+61*band+45*echo+47*glint);
       out[j+2]=Math.min(255,43+55*band+41*echo+131*glint);
       out[j+3]=Math.min(255,(silver?27:71)+207*band+155*echo+72*glint);
       const hue=(p-cross*.74-dot*.38+.19*family+2.2)*8;
       const a=gems[Math.floor(hue)&7],b=gems[(Math.floor(hue)+1)&7],frac=hue-Math.floor(hue);
       const arc=curve(p-.28+cross*.83,.164),line=curve(p-.66+cross*.83,.076);
       for(let ch=0;ch<3;ch++){
         const colour=silver?[123+76*line,154+51*arc,251][ch]:a[ch]+(b[ch]-a[ch])*frac;
         out[k+ch]=Math.min(255,colour*(.82+.25*arc)+66*line+22*glint);
       }
       out[k+3]=lustre[family]*Math.min(255,fire*(44+210*arc+218*line+85*glint));
     }
   }
 }
 function tables(night){
   const stock=new Uint8ClampedArray(8*2048),out=new Uint8Array(256*256*4);
   const motion=new Float32Array(512);
   for(let i=0;i<256;i++){
     const t=i/256,a=curve(t-.28,.13),b=curve(t-.51,.12),c=curve(t-.68,.13),f=curve(t-.87,.05),u=curve(t-.05,.13),k=curve(t-.24,.05);
     const white=curve(t-.85,.038)+curve(t-.38,.017);
     // One light source on three finishes. The night diffractor peaks in
     // ink blue, oxidised copper and plum. Only the gilding reflects white.
     const spectrum=night?
       [42+92*a+124*f+119*u,47+115*b+68*u+58*curve(t-.4,.125),82+153*c+87*f+75*b]:
       [170+113*a+95*f+90*u,76+117*b+96*u+106*curve(t-.4,.125),38+97*c+80*f+69*b];
     const oro=[186+109*a+74*c+31*b,84+141*a+60*b+88*c,19+100*a+41*b+35*c];
     const cold=[94+101*a+51*c,144+73*b+42*f,172+70*c];
     const moonGold=[137+122*a+85*c,83+125*a+71*c,48+105*a+52*c];
     function coat(id,alpha,colour,mix,diffraction,light){
       const j=id*2048+i*4;
       for(let channel=0;channel<3;channel++)stock[j+channel]=colour[channel]*(1-mix)+diffraction[channel]*mix+light;
       stock[j+3]=255*alpha;stock.copyWithin(j+1024,j,j+4)
     }
     // canopy, gilded leaves, hairline stamp, pine, folds, sky, foil flecks, offset foil
     coat(0,.37+.70*white+.50*a+.23*c,oro,night?.72:.42*(b+f),spectrum,164*white);
     coat(1,.39+.44*a+.64*white+.26*c,oro,.52,spectrum,35+180*white);
     coat(2,.31+.61*white+.48*a+.19*b,night?moonGold:oro,night?.17:.07,spectrum,(night?31:18)+162*white);
     coat(3,.37+.60*white+.31*b+.26*c,moonGold,.89-.67*k,spectrum,(night?131:47)*white);
     coat(4,.32+.64*white+.37*k+.30*c,oro,night?.83-.37*k:.34,spectrum,night?139*white:20+181*white);
     coat(5,.31+.49*white+.31*c+.17*k,cold,.70,spectrum,49*white);
     coat(6,.19+.91*k+.72*white+.37*b,oro,night?.53:.38,spectrum,21+142*k+165*white);
     const deep=night?[61+109*a+129*f+133*u,62+122*b+75*u+55*curve(t-.4,.125),93+135*c+86*f+46*b]:spectrum;
     coat(7,.48+.37*a+.43*white,night?moonGold:oro,night?.96-.4*a-.25*f:.32,deep,(night?72:139)*white)
   }
   for(let j=0;j<256;j++){
     const a=(j%32)*tau/32;
     const amp=[.63,.43,.7,.59,.86,.37,1.34,.7][j>>5]*256;
     motion[2*j]=amp*Math.cos(a);motion[2*j+1]=amp*Math.sin(a);
   }
   return (x,y)=>{
     for(let j=0;j<256;j++){
       const p=(j>>5)*2048+4*(Math.round(motion[2*j]*x+motion[2*j+1]*y)&255);
       out.set(stock.subarray(p,p+1024),j*1024);
     }
     if(night)reliefTable(out,x,y);
     return out
   }
 }
 const fs=`
 precision highp float;
 varying vec2 v;
 uniform sampler2D printMap,layerMap,lut,relief;
 uniform vec2 tilt,spotA,spotB,scaleA,scaleB,weights;
 uniform float night,gain;
 float highlight(vec2 coord,vec2 center,vec2 scale){
   vec2 r=(coord-center)*scale;
   return smoothstep(0.,1.,1.-dot(r,r));
 }
 void main(){
   vec3 plate=texture2D(printMap,v).rgb;
   vec4 spec=texture2D(lut,(floor(plate.rg*255.+.5)+.5)/256.);
   float power=min(length(tilt)*1.64,1.);
   float a=spec.a*plate.b*(.76+gain*.49);
   bool pine=night>.5 && v.y<.6666667;
   float light=1.;
   if(pine){
     vec2 pos=v*vec2(1180.,1536.)+vec2(160.,0.);
     light=dot(weights,vec2(highlight(pos,spotA,scaleA),highlight(pos,spotB,scaleB)));
     light=1.-(1.-light)*(1.-light)*(1.-light);
     // The underprint retains its own angle-dependent glints even when
     // the engraved rim is facing away. Only the sharp crest is bright.
     float crest=spec.a*spec.a;
     // Front-on, a few steep facets still return a pinprick of light.
     float silk=.47+(.48+.61*(1.-gain))*crest*crest;
     a*=mix(silk,1.28,light);
   }
   vec3 color=spec.rgb;
   if(power>.002 && (!pine || light>.001)){
     vec3 mask=texture2D(layerMap,v).rgb;
     vec2 offset=tilt*vec2(.016,.011)*(.92-.59*night);
     vec2 tree=offset*(.38+.49*v.x);
     vec3 human=texture2D(layerMap,v+offset).rgb;
     vec3 leaves=texture2D(layerMap,v-tree).rgb;
     float he=human.r*(1.-mask.r);
     float te=leaves.g*(1.-mask.g)*(1.-max(mask.r,human.r));
     float edge=he*human.b+te*leaves.b;
     float lambda=fract(.61*v.x+1.16*v.y+tilt.x*.23-tilt.y*.21+edge*.046);
     vec4 foil=texture2D(lut,vec2(lambda,224.5/256.));
     float ghost=clamp((.30*he+.21*te+.56*edge)*power*foil.a,0.,.76);
     if(pine)ghost*=.77*light;
     vec3 tint=foil.rgb;
     color=mix(color,tint,clamp(ghost/max(.012,ghost+a*(1.-ghost)),0.,1.));
     a=ghost+a*(1.-ghost);
   }
   a=clamp(a,0.,.99);
   vec4 layer=vec4(color*a,a);
   if(pine && light>.001){
     vec3 emboss=texture2D(relief,vec2(v.x,v.y*1.5)).rgb;
     if(max(emboss.r,emboss.g)<.05)emboss.rg=vec2(0.);
     float phase=(floor(emboss.b*255.+.5)+.5)/256.;
     vec4 metal=texture2D(lut,vec2(phase,${GOLD}.5/256.));
     vec4 split=texture2D(lut,vec2(phase,${PRISM}.5/256.));
     // The bevel is very thin: preserve a bright core at phone scale.
     float ga=min(1.,metal.a*emboss.r*light*1.38);
     float pa=min(.84,split.a*emboss.g*light*1.35);
     layer=mix(layer,vec4(split.rgb,1.),pa);
     layer=mix(layer,vec4(metal.rgb,1.),ga);
   }
   gl_FragColor=layer;
 }`;
 function gpu(canvas,plates,night){
   const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,powerPreference:'low-power',preserveDrawingBuffer:true});
   if(!gl)return;
   const program=gl.createProgram();
   function compile(type,src){
     const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
     if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));
     gl.attachShader(program,s);gl.deleteShader(s);
   }
   compile(gl.VERTEX_SHADER,'attribute vec2 pos;varying vec2 v;void main(){gl_Position=vec4(pos,0.,1.);v=vec2(.5+.5*pos.x,.5-.5*pos.y);}');
   compile(gl.FRAGMENT_SHADER,fs);
   gl.linkProgram(program);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
   gl.useProgram(program);
   const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
   const pos=gl.getAttribLocation(program,'pos');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
   const loc=name=>gl.getUniformLocation(program,name);
   gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
   const slots=['printMap','layerMap','lut','relief'];
   const lutUnit=gl.TEXTURE0+slots.indexOf('lut');
   slots.forEach((name,i)=>{
     if(i===3&&!night){gl.uniform1i(loc(name),1);return}
     gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
     for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
     for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,i===1?gl.LINEAR:gl.NEAREST);
     if(i===3)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,plates[2]);
     else if(i<2)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,plates[i]);
     else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
     gl.uniform1i(loc(name),i);
   });
   const tilt=loc('tilt'),gain=loc('gain'),lookup=tables(night);
   const [spotA,spotB,scaleA,scaleB,weights]=['spotA','spotB','scaleA','scaleB','weights'].map(loc);
   gl.uniform1f(loc('night'),+night);gl.viewport(0,0,canvas.width,canvas.height);
   return (x,y,a)=>{
     // The pine plate binds relief last. Keep the static dies intact and
     // always address the light table explicitly, including the first draw.
     gl.activeTexture(lutUnit);
     gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,lookup(x,y));
     if(night){
       const [first,second]=exposure(x,y);
       gl.uniform2f(spotA,first.px,first.py);gl.uniform2f(spotB,second.px,second.py);
       gl.uniform2f(scaleA,first.sx,first.sy);gl.uniform2f(scaleB,second.sx,second.sy);
       gl.uniform2f(weights,first.weight,second.weight);
     }
     gl.uniform2f(tilt,x,y);gl.uniform1f(gain,a);gl.drawArrays(gl.TRIANGLES,0,3);
   }
 }
 function cpu(canvas,plates,night){
   const ctx=canvas.getContext('2d',{willReadFrequently:true}),w=canvas.width,h=canvas.height;
   ctx.imageSmoothingEnabled=false;
   function read(image){ctx.drawImage(image,0,0,w,h);return ctx.getImageData(0,0,w,h).data}
   const p=read(plates[0]),d=read(plates[1]),lookup=tables(night),im=ctx.createImageData(w,h),o=im.data;
   // Follow fractional-pixel motion even on the smaller software plate.
   // Compile a sparse list of active pixels once. Software compositing uses
   // the same angular table as the shader without scanning the rules area.
   const rows=Math.round(h*2/3);
   const field=night?new Float32Array(w*rows):null;
   let reliefMap=null,points=null;
   if(night&&plates[2]){
     ctx.drawImage(plates[2],0,0,w,rows);
     reliefMap=ctx.getImageData(0,0,w,rows).data;
     const list=new Uint32Array(w*rows);
     let count=0;
     for(let k=0;k<reliefMap.length;k+=4)if((reliefMap[k]|reliefMap[k+1])>=16)list[count++]=k;
     points=list.slice(0,count);
   }
   const shifts=new Int32Array(w),fx=new Float32Array(w),fy=new Float32Array(w);
   const row=w*4;
   function sample(k,s,t){
     return ((d[k]*(1-s)+d[k+4]*s)*(1-t)+(d[k+row]*(1-s)+d[k+row+4]*s)*t)/255;
   }
   return (x,y,a)=>{
     const tab=lookup(x,y),gain=.76+.49*a,power=Math.min(1,Math.hypot(x,y)*1.64);
     if(night)illuminate(field,w,h,exposure(x,y));
     const dx=x*w*.016*(.92-.59*night),dy=y*h*.011*(.92-.59*night);
     const shift=(Math.floor(dx)+Math.floor(dy)*w)*4;
     const sx=dx-Math.floor(dx),sy=dy-Math.floor(dy);
     const marginX=Math.ceil(Math.abs(dx))+1,marginY=Math.ceil(Math.abs(dy))+1;
     for(let i=0;i<w;i++){
       const t=-.38-.49*i/w,tx=t*dx,ty=t*dy;
       fx[i]=tx-Math.floor(tx);fy[i]=ty-Math.floor(ty);
       shifts[i]=4*(Math.floor(tx)+Math.floor(ty)*w);
     }
     for(let j=0,k=0;j<h;j++){
       for(let i=0;i<w;i++,k+=4){
         let p0=(p[k]+256*p[k+1])*4,alpha=tab[p0+3]*p[k+2]*gain/255;
         const light=night&&j<rows?focus(field[k>>2]):1;
         if(night&&j<rows){
           const t=tab[p0+3]/255,crest=t*t,silk=.47+(.48+.61*(1-a))*crest*crest;
           alpha=Math.min(252,alpha*(silk+(1.28-silk)*light));
         }
         if(power>.002&&light>.001&&j<h*.66&&d[k]<255&&i>=marginX&&i<w-marginX&&j>=marginY){
           const hu=k+shift,tr=k+shifts[i];
           const person=sample(hu,sx,sy);
           const leaves=d[k+1]===255?0:sample(tr+1,fx[i],fy[i]);
           if(person>0||leaves>0){
             const he=person*(1-d[k]/255);
             const te=leaves*(1-d[k+1]/255)*(1-Math.max(d[k]/255,person));
             const e=he*sample(hu+2,sx,sy)+te*sample(tr+2,fx[i],fy[i]);
             const q=(224*256+((256*(.61*i/w+1.16*j/h+.23*x-.21*y+.046*e))&255))*4;
             const g=Math.min(.76,(.30*he+.21*te+.56*e)*power*tab[q+3]/255)*(night?.77*light:1);
             if(g>.012){
               alpha=255*g+alpha*(1-g);const f=g*255/alpha;
               o[k]=tab[p0]*(1-f)+tab[q]*f;o[k+1]=tab[p0+1]*(1-f)+tab[q+1]*f;o[k+2]=tab[p0+2]*(1-f)+tab[q+2]*f;o[k+3]=alpha;
               continue;
             }
           }
         }
         o[k]=tab[p0];o[k+1]=tab[p0+1];o[k+2]=tab[p0+2];o[k+3]=alpha;
       }
     }
     if(points){
       for(let n=0;n<points.length;n++){
         const k=points[n],light=focus(field[k>>2]);
         if(light<=.001)continue;
         const m=(GOLD*256+reliefMap[k+2])*4,l=m+1024;
         const ga=Math.min(1,tab[m+3]*reliefMap[k]*light*1.38/65025);
         const pa=Math.min(.84,tab[l+3]*reliefMap[k+1]*light*1.35/65025);
         if(!ga&&!pa)continue;
         const pg=(1-ga)*pa,old=(1-ga)*(1-pa)*o[k+3]/255;
         const alpha=old+pg+ga,scale=1/alpha;
         o[k]=(old*o[k]+tab[l]*pg+tab[m]*ga)*scale;
         o[k+1]=(old*o[k+1]+tab[l+1]*pg+tab[m+1]*ga)*scale;
         o[k+2]=(old*o[k+2]+tab[l+2]*pg+tab[m+2]*ga)*scale;
         o[k+3]=255*alpha;
       }
     }
     ctx.putImageData(im,0,0)
   }
 }
 return {gpu,cpu,exposure,incident}
})();
