/* A tiny same-origin version check, independent of the site's visual scripts. */
(() => {
  'use strict';
  if(!/^https?:$/.test(location.protocol))return;
  const current=document.querySelector('meta[name="station-build"]')?.content;
  if(!current)return;
  const manifest=new URL('version.json',location.href);
  const retryKey='station-update:'+location.origin+location.pathname;
  const scrollKey=retryKey+':scroll';
  const refreshParam='__station_build';
  let inFlight=false,nextAllowed=0,lastAttempt='',lastAt=0;
  let previous=null;
  try{
    previous=JSON.parse(sessionStorage.getItem(scrollKey)||'null');
    const saved=JSON.parse(sessionStorage.getItem(retryKey)||'null');
    if(saved){lastAttempt=saved.version;lastAt=saved.at}
  }catch{}
  const initialURL=new URL(location.href);
  if(initialURL.searchParams.has(refreshParam)){
    const marker=initialURL.searchParams.get(refreshParam);
    const split=marker.lastIndexOf('-');
    const attemptTime=parseInt(marker.slice(split+1),36);
    if(split>0&&Number.isFinite(attemptTime)&&attemptTime>lastAt){
      lastAttempt=marker.slice(0,split);lastAt=attemptTime;
    }
    // Only the update reload uses a cache-busting URL; restore the normal link.
    initialURL.searchParams.delete(refreshParam);
    history.replaceState(history.state,'',initialURL.href);
    if(previous&&previous.version===current&&Date.now()-previous.at<120000){
      try{sessionStorage.removeItem(scrollKey)}catch{}
      const restore=()=>requestAnimationFrame(()=>{
        window.scrollTo({top:previous.y,behavior:'instant'});
      });
      if(document.readyState==='complete')restore();
      else window.addEventListener('load',restore,{once:true});
    }
  }
  function canRefresh(){
    const active=document.activeElement;
    return !document.hidden&&!document.querySelector('dialog[open]')&&
      !active?.matches('input,textarea,select,[contenteditable="true"]');
  }
  async function check(){
    if(inFlight||!canRefresh()||Date.now()<nextAllowed)return;
    nextAllowed=Date.now()+4000;
    inFlight=true;
    try{
      const url=new URL(manifest);
      url.searchParams.set('_',Date.now().toString(36));
      const response=await fetch(url,{cache:'no-store',credentials:'same-origin'});
      if(!response.ok)return;
      const {version}=await response.json();
      if(typeof version!=='string'||!/^[a-zA-Z0-9_-]{1,90}$/.test(version)||version===current||!canRefresh())return;
      // CDN propagation may briefly expose the new manifest before its HTML.
      // Avoid reload loops, and retry after a minute if that happens.
      if(version===lastAttempt&&Date.now()-lastAt<60000)return;
      lastAttempt=version;lastAt=Date.now();
      try{
        sessionStorage.setItem(retryKey,JSON.stringify({version,at:lastAt}));
        sessionStorage.setItem(scrollKey,JSON.stringify({version,at:lastAt,y:window.scrollY}));
      }catch{}
      const fresh=new URL(location.href);
      fresh.searchParams.set(refreshParam,version+'-'+lastAt.toString(36));
      location.replace(fresh.href);
    }catch{
      // Offline or an unavailable manifest must never block the current site.
    }finally{inFlight=false}
  }
  check();
  setInterval(check,30000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
  window.addEventListener('focus',check);
  window.addEventListener('pageshow',check);
  document.addEventListener('close',check,true);
})();