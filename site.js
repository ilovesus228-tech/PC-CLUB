(() => {
  "use strict";
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const nodes=[...document.querySelectorAll('[data-reveal]')];
  let observer;
  const showAll=()=>{observer?.disconnect();nodes.forEach(n=>n.classList.remove('is-pending'));document.documentElement.classList.remove('reveal-ready');};
  if(!reduce.matches&&'IntersectionObserver'in window){
    observer=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){entry.target.classList.remove('is-pending');observer.unobserve(entry.target);}}},{threshold:0,rootMargin:'0px 0px 32px 0px'});
    nodes.forEach(n=>{if(n.getBoundingClientRect().top>innerHeight+32){n.classList.add('is-pending');observer.observe(n);}});
    document.documentElement.classList.add('reveal-ready');
    document.addEventListener('focusin',e=>{const el=e.target.closest('[data-reveal]');if(el){el.classList.remove('is-pending');observer.unobserve(el);}});
    reduce.addEventListener('change',e=>{if(e.matches)showAll();});
  }
})();

/* Dock navigation: one persistent element, with current section and scroll progress. */
(() => {
  const header=document.querySelector('.site-header');
  const nav=header?.querySelector('.site-nav');
  const home=header?.querySelector('.brand');
  if(!header||!nav||!home)return;
  const links=[...nav.querySelectorAll('a[href^="#"]')];
  const sections=links.map(link=>({link,section:document.getElementById(link.hash.slice(1))})).filter(item=>item.section);
  let current=home, hover=null, frame=0, compact=false, destination=null, settleTimer=0;
  function paintLens(){
    const focused=nav.querySelector('a:focus-visible');
    const link=destination ? (nav.contains(destination)?destination:null) : (hover||focused||(nav.contains(current)?current:null));
    if(!link){nav.classList.remove('glass-hover');return}
    nav.style.setProperty('--pill-x',link.offsetLeft+'px');
    nav.style.setProperty('--pill-y',link.offsetTop+'px');
    nav.style.setProperty('--pill-w',link.offsetWidth+'px');
    nav.style.setProperty('--pill-h',link.offsetHeight+'px');
    nav.classList.add('glass-hover');
  }
  function select(link){
    if(link===current && link.hasAttribute('aria-current'))return;
    [home,...links].forEach(a=>a.removeAttribute('aria-current'));
    current=link;current.setAttribute('aria-current','location');
    paintLens();
  }
  function update(){
    frame=0;
    const y=window.scrollY, max=Math.max(0,document.documentElement.scrollHeight-innerHeight);
    const nextCompact=y>65;
    if(nextCompact!==compact){compact=nextCompact;header.classList.toggle('is-docked',compact)}
    header.style.setProperty('--page-progress',String(max?Math.min(1,Math.max(0,y/max)):0));
    const marker=header.getBoundingClientRect().bottom+Math.min(120,innerHeight*.17);
    let next=home;
    for(const item of sections)if(item.section.getBoundingClientRect().top<=marker)next=item.link;
    if(max>0&&y>=max-4&&sections.length)next=sections[sections.length-1].link;
    select(destination||next);paintLens();
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(update)}
  nav.addEventListener('pointerover',e=>{
    if(e.pointerType==='mouse'&&!destination){hover=e.target.closest('a');paintLens()}
  });
  nav.addEventListener('pointerleave',()=>{hover=null;paintLens()});
  nav.addEventListener('focusin',paintLens);
  nav.addEventListener('focusout',()=>requestAnimationFrame(paintLens));
  // While native smooth scrolling is moving toward an explicit link, keep
  // the lens on that destination instead of highlighting intermediate sections.
  function releaseDestination(){
    clearTimeout(settleTimer);
    destination=null;
    schedule();
  }
  function waitForScrollToSettle(){
    clearTimeout(settleTimer);
    settleTimer=setTimeout(releaseDestination,220);
  }
  document.addEventListener('click',e=>{
    const anchor=e.target.closest('a[href^="#"]');
    if(!anchor||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    const link=anchor.hash===home.hash?home:links.find(a=>a.hash===anchor.hash);
    if(link){
      destination=link;
      hover=null;
      select(link);
      paintLens();
      waitForScrollToSettle();
    }
  });
  window.addEventListener('scroll',()=>{
    if(destination)waitForScrollToSettle();
    schedule();
  },{passive:true});
  // Manual scrolling cancels the destination lock immediately.
  for(const type of ['wheel','touchstart'])window.addEventListener(type,()=>{
    if(destination)releaseDestination();
  },{passive:true});
  window.addEventListener('keydown',e=>{
    if(destination&&['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key))releaseDestination();
  });
  window.addEventListener('resize',schedule,{passive:true});
  window.addEventListener('load',schedule);
  window.addEventListener('hashchange',schedule);
  header.addEventListener('transitionend',paintLens);
  if('ResizeObserver'in window)new ResizeObserver(()=>{paintLens();schedule()}).observe(nav);
  update();
})();
