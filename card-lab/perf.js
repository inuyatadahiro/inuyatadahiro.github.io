/* Optional local frame pacing meter for the author's device test.
   No telemetry, no storage, no network requests. Off unless ?perf=1. */
(()=>{const params=new URLSearchParams(location.search);
if(params.get('stable')==='1')for(const a of document.querySelectorAll('.picker a')){const u=new URL(a.href,location.href);u.searchParams.set('stable','1');a.href=u.href}
if(params.get('perf')!=='1')return;
const stage=document.querySelector('#stage');if(!stage)return;
const output=document.createElement('output');
output.setAttribute('aria-live','off');output.style.cssText='position:fixed;z-index:20;right:8px;top:max(8px,env(safe-area-inset-top));max-width:60vw;color:#edf4f2;background:#12202cdd;border:1px solid #ffffff36;padding:6px 9px;border-radius:9px;font:12px/1.5 system-ui,sans-serif;pointer-events:none;box-shadow:0 2px 10px #0004';
output.textContent=(stage.classList.contains('touch-safe')?'兼容渲染 · ':'')+'帧间隔：拖动卡牌开始采样';document.body.append(output);
let frame=0,last=0,intervals=[],active=false,pointer=null;
function sample(t){if(!active)return;if(last>0)intervals.push(t-last);last=t;if(intervals.length>=900)intervals.shift();frame=requestAnimationFrame(sample)}
function stop(){if(!active)return;active=false;cancelAnimationFrame(frame);last=0;
if(intervals.length<4){output.textContent='滑动时间太短，请连续拖动几秒';return}
let sorted=intervals.slice().sort((a,b)=>a-b),mean=intervals.reduce((a,b)=>a+b,0)/intervals.length,p95=sorted[Math.ceil(sorted.length*.95)-1],slow=intervals.filter(v=>v>25).length;
output.textContent='约 '+Math.round(1000/mean)+' FPS · P95 '+p95.toFixed(1)+' ms · >25ms '+slow+'/'+intervals.length;pointer=null}
stage.addEventListener('pointerdown',e=>{if(active||e.button!==0)return;pointer=e.pointerId;active=true;intervals=[];last=0;output.textContent='采样中…';frame=requestAnimationFrame(sample)},{passive:true});
window.addEventListener('pointerup',e=>{if(e.pointerId===pointer)stop()},{passive:true});window.addEventListener('pointercancel',e=>{if(e.pointerId===pointer)stop()},{passive:true});document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});window.addEventListener('pagehide',stop);
for(const a of document.querySelectorAll('.picker a')){let u=new URL(a.href,location.href);u.searchParams.set('perf','1');a.href=u.href}
})();
