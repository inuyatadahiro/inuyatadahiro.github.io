'use strict';
importScripts('crown-optics.js?v=29');
let draw;
onmessage=({data})=>{
 try{
   if(data.canvas)draw=CrownOptics.cpu(data.canvas,data.images,data.night);
   draw(...data.pose);
   postMessage('ready');
 }catch{postMessage('fallback')}
};
