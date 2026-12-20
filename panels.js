/* Shared panel motion: keep the native dialog open until its exit ends. */
(() => {
  'use strict';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const states=new Map();
  function reset(dialog,state){
    clearTimeout(state.timer);state.timer=0;state.closing=false;
    dialog.classList.remove('panel-visible','panel-closing','panel-motion');
    if(![...states.keys()].some(d=>d.open))document.body.classList.remove('spec-modal-open');
    const opener=state.opener;state.opener=null;
    if(opener?.isConnected)opener.focus({preventScroll:true});
  }
  function finish(dialog,state){
    if(!state.closing)return;
    clearTimeout(state.timer);state.timer=0;state.closing=false;
    if(typeof dialog.close==='function')dialog.close();
    else{dialog.removeAttribute('open');reset(dialog,state)}
  }
  function close(dialog){
    const state=states.get(dialog);
    if(!dialog?.open||!state||state.closing)return;
    state.closing=true;
    if(reduced.matches){finish(dialog,state);return}
    dialog.classList.add('panel-closing');
    dialog.classList.remove('panel-visible');
    // Fallback for an interrupted transition, or a backgrounded tab.
    state.timer=setTimeout(()=>finish(dialog,state),310);
  }
  function show(dialog,opener){
    const state=states.get(dialog);
    if(!dialog||!state||dialog.open)return;
    state.opener=opener;state.closing=false;
    dialog.classList.add('panel-motion');
    dialog.classList.remove('panel-closing','panel-visible');
    if(typeof dialog.showModal==='function')dialog.showModal();
    else dialog.setAttribute('open','');
    document.body.classList.add('spec-modal-open');
    if(!reduced.matches)void dialog.offsetWidth;
    dialog.classList.add('panel-visible');
  }
  for(const dialog of document.querySelectorAll('dialog.spec-dialog')){
    const state={opener:null,closing:false,timer:0,outside:false};
    states.set(dialog,state);
    dialog.querySelectorAll('.spec-close,.demo-close').forEach(button=>{
      button.addEventListener('click',()=>close(dialog));
    });
    dialog.addEventListener('cancel',e=>{e.preventDefault();close(dialog)});
    dialog.addEventListener('close',()=>reset(dialog,state));
    dialog.addEventListener('transitionend',e=>{
      if(e.target===dialog&&e.propertyName==='opacity'&&state.closing)finish(dialog,state);
    });
    function outside(e){
      if(e.target!==dialog)return false;
      const r=dialog.getBoundingClientRect();
      return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;
    }
    dialog.addEventListener('pointerdown',e=>{state.outside=outside(e)});
    dialog.addEventListener('click',e=>{if(state.outside&&outside(e))close(dialog);state.outside=false});
  }
  window.stationPanels={show,close};

  // Measure each real FAQ panel so line wrapping and responsive height
  // are respected. Rapid clicks reverse from the current animated height.
  const faqs=[];
  for(const details of document.querySelectorAll('.faq-list details')){
    const summary=details.querySelector('summary');
    if(!summary||typeof details.animate!=='function')continue;
    let animation=null,desired=details.open;
    function finishFAQ(){
      const old=animation;animation=null;
      details.open=desired;details.style.removeProperty('overflow');
      details.removeAttribute('data-panel-expanded');
      if(old){old.onfinish=null;old.cancel()}
    }
    function toggle(e){
      if(reduced.matches){if(animation)finishFAQ();return}
      e.preventDefault();
      const from=details.getBoundingClientRect().height;
      const old=animation;animation=null;
      if(old){old.onfinish=null;old.cancel()}
      desired=!desired;
      details.style.removeProperty('overflow');
      // Momentarily measure natural end geometry in the same rendering task.
      details.open=desired;
      const to=details.getBoundingClientRect().height;
      details.open=true;
      details.dataset.panelExpanded=String(desired);
      if(Math.abs(to-from)<1){finishFAQ();return}
      details.style.overflow='hidden';
      animation=details.animate([{height:from+'px'},{height:to+'px'}],{
        duration:desired?320:260,easing:'cubic-bezier(.22,.7,.25,1)',fill:'forwards'
      });
      animation.onfinish=finishFAQ;
    }
    summary.addEventListener('click',toggle);
    details.addEventListener('toggle',()=>{if(!animation)desired=details.open});
    faqs.push(()=>{if(animation)finishFAQ()});
  }
  reduced.addEventListener('change',()=>{
    if(!reduced.matches)return;
    for(const [dialog,state] of states)if(state.closing)finish(dialog,state);
    faqs.forEach(f=>f());
  });
  window.addEventListener('resize',()=>faqs.forEach(f=>f()),{passive:true});
})();