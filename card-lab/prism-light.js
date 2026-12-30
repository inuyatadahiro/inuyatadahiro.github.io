'use strict';
// All renderers use the same set of facet responses. Rows are azimuths;
// columns are the optical angle inside one cut. No view-space colour sweep.
const PrismLight=(()=>{
 const SIZE=256,BEARINGS=32,ROWS=4*BEARINGS;
 const sat=x=>Math.max(0,Math.min(1,x));
 function peak(x,at,width){
   const d=(x-at-Math.round(x-at))/width;
   return 1/(1+d*d*d*d);
 }
 // Dispersed highlights at different exit angles for red, green and blue.
 // Chrome edges, mineral flecks and the copper leaf use separate coatings.
 function coating(mode){
   const rgb=new Uint8ClampedArray(2*SIZE*4);
   for(let i=0;i<SIZE;i++){
     const f=i/SIZE;
     let r=peak(f,.34,.112)+.93*peak(f,.688,.066);
     let g=peak(f,.453,.109);
     let b=peak(f,.586,.134)+.56*peak(f,.238,.052);
     const white=peak(f,.903,.048),spark=peak(f,.506,.013);
     let a;
     if(mode===0){
       a=.036+.65*white+.56*Math.max(r,g,b)+.31*spark;
       const milk=.064+.96*white+.72*spark;
       r=milk+.97*r+.04*b;g=milk+g+.035*r;b=milk+b+.105;
     }else if(mode===1){
       const flash=peak(f,.9,.08)+peak(f,.49,.04);
       a=.16+.82*flash+.43*Math.max(r,g,b);
       r=.23+.99*flash+r;g=.24+.94*flash+g;b=.3+.84*flash+b;
     }else if(mode===2){
       const flash=peak(f,.47,.06)+peak(f,.92,.029);
       a=flash+.66*peak(f,.31,.04)+.75*peak(f,.6,.045);
       r=.31+r+.88*flash;g=.45+g+.82*flash;b=.44+b+.94*flash;
     }else{
       const flash=peak(f,.91,.068)+peak(f,.45,.028);
       a=.06+.79*flash+.54*Math.max(r,g,b);
       r=.96+flash;g=.19+.74*g+.54*r*flash;b=.05+.42*b+.72*flash;
     }
     const j=i*4;
     rgb[j]=255*sat(r);rgb[j+1]=255*sat(g);rgb[j+2]=255*sat(b);rgb[j+3]=255*sat(a);
   }
   rgb.set(rgb.subarray(0,SIZE*4),SIZE*4);
   return rgb;
 }
 const curves=[0,1,2,3].map(coating);
 const normals=Array.from({length:ROWS},(_,row)=>{
   const bearing=row*2*Math.PI/BEARINGS;
   const slope=[.62,.71,1.06,.52][row>>5];
   return [SIZE*slope*Math.cos(bearing),SIZE*slope*Math.sin(bearing)];
 });
 function makeLight(){
   const data=new Uint8Array(SIZE*ROWS*4);
   return function light(x,y){
     for(let j=0;j<ROWS;j++){
       const offset=(Math.round(normals[j][0]*x+normals[j][1]*y)&255)*4;
       data.set(curves[j>>5].subarray(offset,offset+1024),j*1024);
     }
     return data;
   };
 }
 // Store lookup offsets and a single coverage byte per pixel on software paths.
 function painter(src,w,h){
   const offsets=new Uint32Array(w*h),weights=new Uint8Array(w*h);
   for(let i=0,k=0;i<w*h;i++,k+=4){
     offsets[i]=(src[k]+(src[k+1]<<8))<<2;
     weights[i]=src[k+2];
   }
   const light=makeLight();
   return function paint(out,x,y,a){
     const rgb=light(x,y),gain=(.74+.26*sat(a))/255;
     for(let i=0,j=0;i<weights.length;i++,j+=4){
       const k=offsets[i];
       out[j]=rgb[k];out[j+1]=rgb[k+1];out[j+2]=rgb[k+2];
       out[j+3]=rgb[k+3]*weights[i]*gain;
     }
   };
 }
 function surface(canvas,map){
   const {width:w,height:h}=canvas;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   ctx.imageSmoothingEnabled=false;
   ctx.drawImage(map,0,0,w,h);
   const frame=ctx.getImageData(0,0,w,h);
   const render=painter(frame.data,w,h);
   return pose=>{render(frame.data,...pose);ctx.putImageData(frame,0,0)};
 }
 return {makeLight,painter,surface,ROWS,SIZE};
})();
if(typeof module!=='undefined')module.exports=PrismLight;
