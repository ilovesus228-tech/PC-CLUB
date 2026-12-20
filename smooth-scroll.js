/* Native page scrolling with gentle, time-based wheel inertia. */
(() => {
  'use strict';
  const desktop=matchMedia('(hover: hover) and (pointer: fine)');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const root=document.scrollingElement||document.documentElement;
  let frame=0, target=0, position=0, expected=0, last=0;
  const limit=()=>Math.max(0,root.scrollHeight-window.innerHeight);
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
  const enabled=()=>desktop.matches&&!reduced.matches&&!document.hidden;
  function cancel(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;last=0;
  }
  function tick(now){
    if(!enabled()||document.body.classList.contains('spec-modal-open')){
      cancel();return;
    }
    // A native scrollbar drag, focus jump or anchor can take over.
    if(Math.abs(window.scrollY-expected)>2){cancel();return}
    const dt=last?clamp(now-last,1,50):16.67;
    last=now;
    target=clamp(target,0,limit());
    position=clamp(position,0,limit());
    const distance=target-position;
    if(Math.abs(distance)<.55){
      window.scrollTo({top:target,behavior:'instant'});
      expected=window.scrollY;
      frame=0;last=0;return;
    }
    // Frame-rate independent ease-out; approximately 400 ms tail.
    position+=distance*(1-Math.exp(-dt/86));
    window.scrollTo({top:position,behavior:'instant'});
    expected=window.scrollY;
    frame=requestAnimationFrame(tick);
  }
  function nestedScroll(target){
    let el=target instanceof Element?target:null;
    while(el&&el!==document.body&&el!==root){
      if(el.matches('dialog,textarea,select,[contenteditable="true"]'))return true;
      if(el.scrollHeight>el.clientHeight+1&&/auto|scroll|overlay/.test(getComputedStyle(el).overflowY))return true;
      el=el.parentElement;
    }
    return false;
  }
  window.addEventListener('wheel',e=>{
    if(!enabled()||e.defaultPrevented||!e.cancelable||e.ctrlKey||e.metaKey||e.shiftKey||
       Math.abs(e.deltaX)>=Math.abs(e.deltaY)||document.body.classList.contains('spec-modal-open')||
       nestedScroll(e.target)){
      cancel();return;
    }
    const max=limit();
    if(!max)return;
    const mode=e.deltaMode;
    const delta=clamp(e.deltaY*(mode===1?16:mode===2?window.innerHeight:1),-window.innerHeight,window.innerHeight);
    if(!delta)return;
    if(!frame||Math.abs(window.scrollY-expected)>2){
      cancel();position=target=expected=window.scrollY;
      window.scrollTo({top:position,behavior:'instant'});
    }
    // Reverse direction immediately rather than travelling out the old tail.
    if(Math.sign(delta)!==Math.sign(target-position)&&Math.abs(target-position)>1)target=position;
    const lead=Math.max(240,window.innerHeight*.85);
    target=clamp(target+delta,Math.max(0,position-lead),Math.min(max,position+lead));
    e.preventDefault();
    if(!frame&&Math.abs(target-position)>.5)frame=requestAnimationFrame(tick);
  },{passive:false});
  // Cancel pending wheel travel when other forms of navigation take control.
  window.addEventListener('pointerdown',cancel,{passive:true});
  window.addEventListener('touchstart',cancel,{passive:true});
  window.addEventListener('keydown',e=>{
    if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' ','Tab','Escape'].includes(e.key))cancel();
  });
  document.addEventListener('click',cancel,true);
  window.addEventListener('hashchange',cancel);
  window.addEventListener('resize',cancel,{passive:true});
  window.addEventListener('blur',cancel);
  document.addEventListener('visibilitychange',cancel);
  desktop.addEventListener('change',cancel);
  reduced.addEventListener('change',cancel);
})();