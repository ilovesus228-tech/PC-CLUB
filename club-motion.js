(() => {
  'use strict';
  const stage=document.querySelector('.club-stage');
  const canvas=stage?.querySelector('canvas'), ctx=canvas?.getContext('2d',{alpha:true});
  const mask=document.createElement('canvas'), ink=mask.getContext('2d');
  const video=document.querySelector('.club-video');
  if(!stage||!ctx||!ink||!video)return;
  const poster=new Image(); poster.src='assets/club-concept.jpg';
  let width=0,height=0,ratio=1,spacing=0,frame=0,elapsed=0;
  let titles=[['STATION 24'],['ИГРАЙ НА СВОЁМ','УРОВНЕ']];
  const period=3900,startedAt=performance.now();
  video.defaultMuted=true;video.muted=true;
  function setFont(lines){
    const size=Math.min(width*(lines.length===1?.193:.15),height*(lines.length===1?.48:.40));
    ink.font='900 '+size+'px Impact, "Arial Black", Arial, sans-serif';
    ink.textBaseline='middle';
    return size;
  }
  function halfHeight(lines){
    const size=setFont(lines);
    return Math.max(...lines.map((line,i)=>{
      const m=ink.measureText(line),offset=(i-(lines.length-1)/2)*size*.88;
      return Math.max((m.actualBoundingBoxAscent||size*.45)-offset,(m.actualBoundingBoxDescent||size*.45)+offset);
    }));
  }
  function textMask(lines,y,alpha){
    const size=setFont(lines);
    ink.fillStyle='#fff';ink.globalAlpha=alpha;
    lines.forEach((line,i)=>{
      const measured=ink.measureText(line).width;
      const stretch=Math.min(1,width*.975/measured);
      ink.save();ink.scale(stretch,1);
      ink.fillText(line,(width/stretch-measured)/2,y+(i-(lines.length-1)/2)*size*.88);
      ink.restore();
    });
  }
  function paint(){
    if(!width||!height)return;
    const phase=elapsed/period,index=Math.floor(phase)%titles.length;
    const move=(elapsed%period)/period;
    ink.setTransform(ratio,0,0,ratio,0,0);ink.clearRect(0,0,width,height);
    for(let i=-1;i<=2;i++){
      const p=i-move;
      if(Math.abs(p)>=1.5)continue;
      const emphasis=(1+Math.cos(Math.PI*Math.min(1,Math.abs(p))))/2;
      const edgeFade=Math.min(1,(1.5-Math.abs(p))*2);
      textMask(titles[(index+i+titles.length)%titles.length],height/2+spacing*p,(.14+.86*emphasis)*edgeFade);
    }
    ink.globalAlpha=1;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,width,height);ctx.globalCompositeOperation='source-over';
    ctx.drawImage(mask,0,0,width,height);
    ctx.globalCompositeOperation='source-in';ctx.fillStyle='#caff46';ctx.fillRect(0,0,width,height);
    const media=video.readyState>=2&&!video.error?video:poster;
    const sw=media.videoWidth||media.naturalWidth,sh=media.videoHeight||media.naturalHeight;
    if(sw&&sh){
      ctx.globalCompositeOperation='source-atop';
      const scale=Math.max(width/sw,height/sh);
      const x=(width-sw*scale)/2,y=(height-sh*scale)/2;
      try{
        ctx.drawImage(media,x,y,sw*scale,sh*scale);
        ctx.fillStyle='rgba(202,255,70,.50)';ctx.fillRect(0,0,width,height);
      }catch{ctx.fillStyle='#caff46';ctx.fillRect(0,0,width,height);}
    }
    ctx.globalCompositeOperation='source-over';
    stage.classList.add('ready');
  }
  function resize(){
    const rect=stage.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    width=rect.width;height=rect.height;
    titles=width<600?[['STATION 24'],['ИГРАЙ НА','СВОЁМ УРОВНЕ']]:[['STATION 24'],['ИГРАЙ НА СВОЁМ','УРОВНЕ']];
    ratio=Math.min(devicePixelRatio||1,1.5,Math.sqrt(2_000_000/(width*height)));
    mask.width=canvas.width=Math.max(1,Math.round(width*ratio));
    mask.height=canvas.height=Math.max(1,Math.round(height*ratio));
    spacing=halfHeight(titles[0])+halfHeight(titles[1])+Math.max(16,Math.min(32,height*.05));
    paint();
  }
  let onScreen=false,videoStarted=false;
  function animate(now){
    frame=0;if(!onScreen||document.hidden)return;
    elapsed=Math.max(0,now-startedAt);paint();frame=requestAnimationFrame(animate);
  }
  function sync(){
    if(!onScreen||document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;video.pause();return}
    if(!videoStarted){videoStarted=true;video.src=video.dataset.src}
    const playing=video.play();if(playing?.catch)playing.catch(()=>{});
    if(!frame)frame=requestAnimationFrame(animate);
  }
  poster.addEventListener('load',paint);video.addEventListener('loadeddata',paint);video.addEventListener('error',paint);
  if('ResizeObserver'in window)new ResizeObserver(resize).observe(stage);
  else window.addEventListener('resize',resize,{passive:true});
  if('IntersectionObserver'in window)new IntersectionObserver(([entry])=>{onScreen=entry.isIntersecting;sync()}).observe(stage);
  else{onScreen=true;sync()}
  document.addEventListener('visibilitychange',sync);
  resize();
})();