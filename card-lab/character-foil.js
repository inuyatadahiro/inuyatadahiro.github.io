'use strict';
// The metal stays on the drawing. The direction of the stroke selects a
// facing, while the pose of the card moves the reflection along the bevel.
const CharacterFoil=(()=>{
 const saturate=t=>Math.max(0,Math.min(1,t));
 const ease=t=>{t=saturate(t);return t*t*(3-2*t)};
 const lamp=[-.64,-.768];  // upper left in screen space
 function gesture(stage){
   let last=null,dx=0,dy=0,held=false;
   function update(e){
     if(!e.isPrimary || (e.pointerType==='touch'&&!e.buttons))return;
     if(!last || e.type==='pointerdown'||last.pointerId!==e.pointerId){
       dx=dy=0;held=true;last=e;return;
     }
     const x=e.clientX-last.clientX,y=e.clientY-last.clientY;
     const distance=Math.hypot(x,y);
     if(distance<1.6)return;
     // Smooth over distance rather than event count (60 and 120 Hz).
     const k=1-Math.exp(-distance/11);
     dx+=k*(x/distance-dx);
     dy+=k*(y/distance-dy);
     last=e;
   }
   function end(){held=false;last=null}
   stage.addEventListener('pointerdown',update,{passive:true});
   stage.addEventListener('pointermove',update,{passive:true});
   stage.addEventListener('pointerleave',e=>{if(!stage.hasPointerCapture(e.pointerId))end()});
   stage.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')end()});
   stage.addEventListener('pointercancel',end);
   stage.addEventListener('lostpointercapture',end);
   window.addEventListener('blur',end);
   return amount=>{
     const length=Math.hypot(dx,dy);
     // Crossing the centre while dragging must not extinguish the line.
     const power=ease((length-.045)/.64)*(held?1:saturate(amount));
     return {forward:dx/(length||1),top:dy/(length||1),power};
   };
 }
 // In character space +X is the face and +Y the crown of the head.
 // Each open cut has a local normal, a position on the sweep, and a gauge.
 // Coordinates are relative to the uncropped original paintings.
 function daylight(cut){
   // Far ear, inner folds, forelock and forehead.
   cut(62,.09,1,'M691 308 Q637 248 658 161 L774 195');
   cut(35,.23,.71,'M728 282 Q692 277 678 261 L757 225 740 208 Q759 216 782 209');
   cut(98,.26,.84,'M770 176 L801 180 825 201');
   cut(19,.13,1,'M725 283 L672 337 705 326 Q690 356 699 389 L730 355 728 384 760 362');
   cut(5,.29,.72,'M708 381 L709 394 722 387 727 422 734 418 743 442');
   cut(57,.32,.64,'M797 375 Q780 331 889 310 L876 337 897 350');
   // Tall ear. The sharp rim, reflected inner cartilage and tufts catch in turn.
   cut(76,.46,1,'M837 217 Q813 145 827 84 Q837 46 862 57 Q938 89 992 160 L1020 199');
   cut(102,.57,.74,'M844 209 Q831 128 853 88 Q874 183 955 219');
   cut(45,.36,.66,'M838 218 L882 199 866 169 Q900 179 927 216 L929 245 909 235 896 258');
   cut(124,.76,.83,'M1028 172 L1076 149 1080 217 1121 216 1112 243 1153 231');
   cut(154,.82,.66,'M1060 184 L1069 232 1099 231 1081 275');
   // Back of head and tied hair.
   cut(162,.16,1,'M1152 231 L1167 288 1172 281 1184 307 1224 292 1229 354 1263 367 1240 432');
   cut(186,.26,.77,'M1229 355 Q1244 369 1306 344 L1356 330');
   cut(194,.39,.84,'M1285 411 L1289 442 1308 438 1296 459 Q1321 470 1346 469');
   cut(156,.32,.74,'M973 414 L1006 374 1007 390 1064 348 1059 386 1119 369 1120 424 1146 430 1130 452 1154 454 1131 495');
   // Muzzle, nose and jaw, stopping below the eyes.
   cut(2,.39,1,'M749 458 L764 475 755 479 C729 535 747 582 799 616 Q844 644 904 640');
   cut(15,.43,.63,'M749 532 Q750 509 790 501 Q828 491 824 511');
   cut(-34,.47,.68,'M771 591 Q810 639 900 638 Q969 632 1017 561');
   cut(-8,.62,.87,'M873 643 L851 651 880 653 848 675 866 671 852 694 869 691 828 705 853 709 855 722 872 714 863 733');
   // Pinching fingers and knuckles around the maple stem.
   cut(23,.65,1,'M497 741 Q488 705 517 688 Q539 633 608 624 L604 608 641 624');
   cut(42,.91,.76,'M499 737 Q488 709 515 690 Q546 665 583 676');
   cut(4,.77,.83,'M517 688 Q554 663 595 679 Q643 676 635 641');
   cut(-18,.84,.77,'M501 736 Q545 695 598 726 Q611 738 611 771');
   cut(-5,.86,1,'M499 738 Q478 765 497 786 Q480 801 510 851 L520 859 518 867 Q545 902 585 915');
   cut(-38,.72,.64,'M498 785 Q522 739 576 760 Q598 771 599 793');
   cut(-65,.18,.93,'M634 623 Q666 645 689 715 Q717 741 715 785 L731 765 739 805 Q757 853 758 935');
   cut(-89,.32,.83,'M492 811 L530 826 540 809 557 808 571 806 588 817 599 790');
   cut(-74,.45,1,'M547 894 Q561 904 585 915 Q622 977 650 1014');
   cut(-108,.47,.79,'M739 805 Q757 783 765 792 L788 815 793 833 Q814 823 830 847');
   // Ruff, chest ties and cloth on the shaded side.
   cut(-141,.54,.87,'M948 623 Q994 606 1017 561 L1020 578 1075 503 1068 541 Q1129 489 1209 463 L1200 453 1281 403');
   cut(189,.51,.89,'M1281 403 L1264 478 1306 441 1299 462 1357 472');
   cut(-172,.72,1,'M1086 697 L1113 625 1111 653 1156 623 1152 644 1179 606 1174 676 1184 646 1200 634 1209 661 1254 631 1256 652 1299 631');
   cut(-126,.38,.78,'M887 727 L917 701 926 713 935 689 938 706 987 672 973 704 Q1024 695 1058 670 L1071 686 1080 652 1086 697');
   cut(201,.91,.74,'M1295 656 L1270 690 1310 710 1302 743 1319 720 1310 769 1339 755');
   cut(-67,.59,.8,'M877 727 L914 745 958 711 M914 745 Q891 803 925 835 Q944 825 924 753');
   cut(-90,.76,.94,'M921 746 C973 729 1061 765 990 770 Q937 771 921 746 M928 760 Q951 806 1051 904');
   cut(-111,.83,.66,'M928 764 C946 801 1126 821 1138 866');
   cut(-99,.95,.72,'M866 743 Q815 885 797 936 L810 994 781 1051');
 }
 function midnight(cut){
   // Rear ear and fringe in the moonlight.
   cut(112,.12,.93,'M587 204 Q596 184 592 166 Q610 171 628 190');
   cut(79,.23,.84,'M564 206 Q573 212 604 200 L601 194 Q627 186 654 191 L641 171 Q668 179 688 188');
   cut(100,.39,.76,'M652 167 Q669 177 686 180 L679 171 704 182');
   cut(76,.56,1,'M648 225 Q723 168 728 146 Q752 158 753 206');
   cut(62,.68,.72,'M665 228 Q665 210 699 190 Q722 171 727 157');
   cut(35,.18,.8,'M743 164 Q762 223 742 252 L729 259');
   cut(105,.77,.86,'M752 202 L764 198 755 206 Q773 213 781 201 L775 214 Q804 227 809 222 Q806 236 787 241');
   cut(51,.93,.69,'M752 215 Q792 228 802 227 M784 243 Q797 247 802 265 L812 275 787 269');
   // Face looking to the right, separate from the blade.
   cut(8,.28,1,'M786 243 Q793 250 798 261 L811 275 785 270 788 289 776 280 Q781 305 788 316 L780 322 777 332');
   cut(20,.37,.62,'M759 291 Q776 304 783 318');
   cut(-8,.43,1,'M777 331 Q781 338 808 345 Q817 348 809 371 L803 382 798 386');
   cut(-23,.36,.65,'M678 328 L704 325 723 330 716 320 740 330');
   cut(-46,.11,.84,'M835 414 Q840 440 851 438 Q866 437 875 420 L883 395',true);
   cut(-1,.61,.85,'M845 382 C850 361 875 350 881 376 Q890 403 869 433 Q843 451 834 419');
   cut(24,.74,1,'M881 380 Q895 351 913 365 Q921 363 938 376 L946 378 957 385 971 389 Q986 397 976 436');
   cut(-6,.79,.76,'M884 387 Q909 362 975 404 M883 411 Q935 389 977 436');
   cut(-29,.9,.88,'M888 458 Q914 405 978 449 Q976 458 985 489 L974 485');
   cut(4,.94,.71,'M982 487 C1000 545 979 555 959 588 L949 595');
   // Windblown hair and crimson ribbons behind the head.
   cut(163,.11,.96,'M584 220 L563 239 574 246 547 279 566 274 557 299 565 294 559 311');
   cut(186,.23,.7,'M605 222 Q576 247 564 274 M581 216 L600 223 574 233');
   cut(151,.3,.87,'M436 281 C439 312 364 302 411 257 Q447 222 535 235',true);
   cut(171,.38,1,'M408 258 C477 193 736 267 634 337',true);
   cut(-166,.21,.69,'M487 235 C552 231 688 270 624 335',true);
   cut(189,.52,.95,'M472 365 C419 344 479 299 542 305 Q564 307 591 326 L621 336',true);
   cut(161,.65,.83,'M555 328 L536 315 542 323 516 316 527 330 Q506 330 481 346');
   cut(186,.73,1,'M471 364 L453 380 467 374 Q460 403 432 406 Q399 405 405 378');
   cut(200,.82,.78,'M424 405 Q446 412 477 381 L470 390 Q506 366 530 368');
   cut(167,.91,.87,'M563 432 Q537 455 489 452 L501 441 484 451 Q451 478 428 510');
   // The far white scarf, inner fold and the shaded back of the coat.
   cut(-149,.12,.95,'M420 501 C274 450 213 439 140 518 Q149 512 155 522 Q119 542 119 565');
   cut(-172,.91,.87,'M405 497 C314 471 229 427 152 513');
   cut(-137,.18,.78,'M118 564 C99 583 93 621 118 624 Q99 605 139 597 L168 579 199 568');
   cut(-190,.77,.75,'M416 524 Q383 571 376 609 L373 655');
   cut(-119,.33,.91,'M193 579 Q236 517 309 514 Q344 508 416 524 C495 545 524 503 589 463');
   cut(-131,.57,.79,'M379 588 Q329 604 304 646 L275 665 Q270 673 303 694');
   cut(-96,.41,.99,'M346 620 Q355 603 422 628 C466 616 521 576 565 552 Q639 540 682 500');
   cut(-82,.62,.81,'M397 613 C432 608 474 592 484 595 Q535 569 557 552 Q624 543 645 532');
   cut(-63,.35,.72,'M522 450 C602 482 645 495 789 457 L855 450');
   cut(-85,.73,.94,'M644 529 L691 479 Q710 480 752 473 Q820 474 865 458');
   cut(-58,.84,.9,'M863 465 Q920 461 959 490 L984 488');
   cut(-79,.92,.87,'M739 561 Q761 594 831 601 Q925 617 950 560');
   cut(-104,.82,1,'M768 590 Q771 662 821 655 C914 675 947 648 957 552');
   cut(-68,.64,.66,'M781 620 Q797 653 837 651 L887 654');
 }
 // The centre line and the two flanks have different dispersion.
 // Keep the dark print in moon silver except for reflected sword light.
 // Tiny specular returns on corners. With a fixed light, each tip has a
 // single angle of maximum return. No timer, no twinkle at rest.
 const dayTips=[
   [22,.13,672,337],[0,.42,749,532],[16,.64,608,624],[-12,.84,497,786],
   [82,.16,658,161],[73,.45,846,55],[99,.60,853,88],[122,.76,1076,149],
   [166,.21,1229,354],[174,.43,1119,369],[198,.7,1174,676],
   [-64,.21,731,765],[-90,.43,585,915],[-116,.60,975,703],[-83,.76,921,746]
 ];
 const nightTips=[
   [19,.24,786,315],[0,.43,809,347],[-7,.61,865,363],[18,.81,972,389],
   [102,.16,592,166],[81,.55,728,146],[95,.79,809,222],
   [159,.17,547,279],[172,.36,410,257],[185,.53,460,361],[199,.79,433,406],
   [-132,.24,118,623],[-94,.42,346,619],[-80,.64,691,479],[-99,.89,913,651]
 ];
 const sun=['#da4b71','#ff8945','#ffef54','#ffffff','#fff6ba','#ffac32','#ec6765'];
 const opal=['#da4974','#ff6367','#ff9f29','#ffed89','#27dcd0','#459bff','#ad64ed'];
 const ice=['#bd99ff','#81cfff','#c2f3ff','#fffbed','#e5f1ff','#b7c5ff','#ad90ec'];
 const dusk=['#8d81ff','#7eaeff','#95fcff','#fafaff','#ffdaee','#be8fff','#8689fc'];
 const ember=['#da435e','#ff5745','#ff9963','#fff1c6','#ff9266','#fa4853','#c45b88'];
 const stops=[0,.19,.39,.5,.61,.81,1];
 const core=['00','85','f6','ff','f9','88','00'], lip=['00','ad','df','84','e8','ac','00'];
 function mount(stage,night,plateWidth){
   const canvas=document.createElement('canvas');
   const ctx=canvas.getContext('2d');
   if(!ctx)return ()=>({forward:0,top:0,power:0});
   // Crop the transparent canvas to the engraved area. Scale by the same
   // transform as the art, including the 8.18% inset on the daylight sheet.
   const [left,top,width,height,full]=night?[82,125,922,580,1060]:[460,36,896,1030,1440];
   const scale=Math.min(1,Math.max(740,plateWidth)/full);
   canvas.width=Math.round(width*scale);
   canvas.height=Math.round(height*scale);
   canvas.className='character-foil';
   canvas.setAttribute('aria-hidden','true');
   Object.assign(canvas.style,{position:'absolute',pointerEvents:'none',left:left/full*100+'%',
     top:night?top/1484*100+'%':'calc(8.18% + '+(top/full*63/88*100)+'%)',
     width:width/full*100+'%',height:night?height/1484*100+'%':height/full*63/88*100+'%'});
   // A sibling of the optical canvases, always below the printed labels.
   if(night)stage.querySelector('.moonfire').after(canvas);
   else stage.querySelector('.lit-figure').append(canvas);
   ctx.setTransform(canvas.width/width,0,0,canvas.height/height,-left*canvas.width/width,-top*canvas.height/height);
   ctx.lineJoin=ctx.lineCap='round';
   const ridges=[];
   (night?midnight:daylight)((degrees,arrival,gauge,d,red=false)=>{
     const a=degrees*Math.PI/180,nx=Math.cos(a),ny=Math.sin(a);
     // Mirror the plan of the die, not the lamp, for the right-facing figure.
     const incidence=lamp[0]*nx*(night?1:-1)-lamp[1]*ny;
     const points=d.match(/-?[\d.]+/g).map(Number);
     const x=points[0],y=points[1],u=points.at(-2)-x,v=points.at(-1)-y;
     const length=Math.hypot(u,v);
     ridges.push({path:new Path2D(d),nx,ny,arrival,x,y,u,v,incidence,
       spread:Math.max(.43,Math.min(1,129*full/1180/length)),
       width:full/1180*(1.5+.98*gauge),gain:(.8+.2*gauge)*(.95+.05*incidence),
       base:red?ember:night?ice:sun,edge:red?ember:night?dusk:opal});
   });
   const tips=(night?nightTips:dayTips).map(([degrees,p,x,y])=>{
     const a=degrees*Math.PI/180;
     return {nx:Math.cos(a),ny:Math.sin(a),p,x,y};
   });
   const spike=new Path2D('M-1 0 Q-.07 -.04 0 -.72 Q.07 -.04 1 0 Q.07 .04 0 .72 Q-.07 .04 -1 0');
   function sparkle(tip,intensity,cross){
     const r=(night?16:24)*Math.sqrt(intensity);
     ctx.save();
     ctx.translate(tip.x,tip.y);
     ctx.rotate(-.37+.42*cross);
     ctx.scale(r,r);
     const glow=ctx.createRadialGradient(0,0,0,0,0,1);
     glow.addColorStop(0,'#ffffff');
     glow.addColorStop(.21,night?'#b6e6ff9f':'#fffbbadf');
     glow.addColorStop(1,night?'#777cff00':'#ff802000');
     ctx.globalAlpha=intensity;
     ctx.fillStyle=glow;
     ctx.fillRect(-1,-1,2,2);
     ctx.fillStyle='#fffef4';
     ctx.fill(spike);
     ctx.restore();
   }
   const read=gesture(stage);
   let dirty=false;
   function stroke(c,centre,radius,colors,alpha,w,opacity){
     const a=centre-radius,b=centre+radius;
     const ramp=ctx.createLinearGradient(c.x+a*c.u,c.y+a*c.v,c.x+b*c.u,c.y+b*c.v);
     for(let i=0;i<stops.length;i++)ramp.addColorStop(stops[i],colors[i]+alpha[i]);
     ctx.strokeStyle=ramp;ctx.globalAlpha=opacity;ctx.lineWidth=w;ctx.stroke(c.path);
   }
   return function render(x,y,amount){
     const pose=read(amount);
     if(dirty){ctx.clearRect(left,top,width,height);dirty=false}
     if(!stage.classList.contains('tracking') || stage.classList.contains('art-only') ||
        stage.classList.contains('matte') || stage.classList.contains('is-back'))pose.power=0;
     if(pose.power<.01)return pose;
     const {forward,top:up,power}=pose;
     // Project the full card length onto the stroke so a diagonal keeps
     // travelling all the way to the corner.
     const span=Math.abs(forward)+Math.abs(up);
     const progress=saturate(.5+.49*(x*forward+y*up)/span);
     for(const cut of ridges){
       const dot=cut.nx*forward+cut.ny*up;
       if(dot<=.39)continue;
       const cross=cut.nx*up-cut.ny*forward;
       const delta=progress-cut.arrival+.13*cross+.042*cut.incidence;
       const intensity=power*cut.gain*ease((dot-.39)/.51)*ease(1-Math.abs(delta)/.57);
       if(intensity<.014)continue;
       const centre=.5+delta*1.52+.19*cross;
       const r=cut.spread;
       stroke(cut,centre-.11*r*cut.incidence+.18*cross,r*1.15,cut.edge,lip,cut.width*2.24,intensity*(night?.72:1));
       stroke(cut,centre,r,cut.base,core,cut.width,intensity);
       dirty=true;
     }
     for(const tip of tips){
       const dot=tip.nx*forward+tip.ny*up;
       if(dot<.76)continue;
       const cross=tip.nx*up-tip.ny*forward;
       const peak=power*ease((dot-.76)/.2)*ease(1-Math.abs(progress-tip.p+.13*cross)/.155);
       if(peak>.04){sparkle(tip,peak,cross);dirty=true}
     }
     return pose;
   };
 }
 return {mount};
})();
