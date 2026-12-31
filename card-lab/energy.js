'use strict';
// Only the uncovered paper reflects the soft white light. No extra render loop.
function makeFilm(stage){
  const faces=['.front','.back'].map(face=>stage.querySelector(face+' .plain-gloss'));
  let previous=faces[0];
  return {render(back,x,y,amount){
    const current=faces[back?1:0];
    if(previous!==current)previous.style.opacity=0;
    previous=current;
    current.style.opacity=(.14*Math.min(1,amount)).toFixed(3);
    current.style.transform='translate3d('+((back?-x:x)*33-y*13).toFixed(2)+'%,0,0)';
  }};
}
