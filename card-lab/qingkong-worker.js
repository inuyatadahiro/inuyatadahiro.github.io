'use strict';
importScripts('prism-light.js?v=5');
let paint;
self.onmessage=({data})=>{
  try{
    if(data.canvas){
      paint=PrismLight.surface(data.canvas,data.map);
      data.map.close();
    }
    paint(data.pose);
    postMessage('drawn');
  }catch(e){postMessage('unavailable')}
};
