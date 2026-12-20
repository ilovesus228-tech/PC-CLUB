(() => {
  'use strict';
  const root = document.querySelector('#asdg-wordmark');
  const canvas = root?.querySelector('canvas');
  const ctx = canvas?.getContext('2d', { alpha: true });
  if (!ctx) return;

  // Central motion settings: no animated layout properties.
  const motion = Object.freeze({
    spring: 15, damping: 0.82, radius: 90, strength: 0.85,
    swirl: 0.24, maxDpr: 2, settle: 0.075, maxStep: 2, introDuration: 1660, dotDelay: 160, burstDelay: 290, outwardDelay: 570, particleTime: 700
  });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4;
  const mask = document.createElement('canvas');
  const maskCtx = mask.getContext('2d', { willReadFrequently: true });
  if (!maskCtx) return;
  let points = [], w = 0, h = 0, pitch = 5, square = 4;
  let drawLeft=0, drawTop=0, drawWidth=0, drawHeight=0;
  let previousGeometry="";
  let frame = 0, last = 0, inView = true;
  let introStart = null, introDone = false, firstBuild = true, introElapsed = 0;
  const hero = root.closest('.asdg-hero');
  const rand=(n)=>{const a=Math.sin(n*127.1+311.7)*43758.5453;return a-Math.floor(a);};
  let rect = null;
  let suppressHoverUntil = 0;
  let burstStart = -Infinity;
  const pointer = { x: 0, y: 0, active: false, touch: false };
  const enabled = () => !reduced.matches && inView;
  const color = () => getComputedStyle(root).getPropertyValue('--asdg-ink').trim() || '#e9e9e2';

  function build() {
    rect = root.getBoundingClientRect();
    w = rect.width; h = rect.height;
    if (!w || !h) return;
    // Paint over the complete visible hero, not just the wordmark box.
    // The mask and particle coordinates remain exactly wordmark-local.
    const heroBox=hero.getBoundingClientRect();
    drawLeft=heroBox.left-rect.left;
    drawTop=heroBox.top-rect.top;
    drawWidth=heroBox.width; drawHeight=heroBox.height;
    const geometry=[w,h,drawLeft,drawTop,drawWidth,drawHeight,devicePixelRatio].map(n=>Math.round(n*10)).join(',');
    if(geometry===previousGeometry)return;
    previousGeometry=geometry;
    const dpr=Math.min(devicePixelRatio||1,motion.maxDpr,Math.sqrt(4_000_000/(drawWidth*drawHeight)));
    canvas.style.left=drawLeft+'px';
    canvas.style.top=drawTop+'px';
    canvas.style.width=drawWidth+'px';
    canvas.style.height=drawHeight+'px';
    canvas.width=Math.max(1,Math.round(drawWidth*dpr));
    canvas.height=Math.max(1,Math.round(drawHeight*dpr));
    const sx=canvas.width/drawWidth,sy=canvas.height/drawHeight;
    ctx.setTransform(sx,0,0,sy,-drawLeft*sx,-drawTop*sy);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = color();

    // Rasterize the actual letterforms, then sample a uniform grid.
    // The oversized type is measured and fitted to the available space.
    mask.width = Math.ceil(w);
    mask.height = Math.ceil(h);
    pitch = Math.max(2.35, Math.min(7, w / (lowEnd ? 145 : 212)));
    square = pitch * 0.79;
    const lines = w < 640 ? ['STATION','24'] : ['STATION 24'];
    const font = size => '900 ' + size + 'px "Arial Black", Arial, sans-serif';
    function lineWidth(line, size) {
      maskCtx.font = font(size);
      return [...line].reduce((n,ch)=>n+maskCtx.measureText(ch).width,0)+size*.028*(line.length-1);
    }
    const maxWidth = Math.max(...lines.map(line=>lineWidth(line,200)));
    const fs = Math.min(200*w*.96/maxWidth, h*(lines.length===2?.86:.70)/(lines.length===2?1.88:.77));
    maskCtx.font = font(fs);
    maskCtx.textBaseline='alphabetic';
    const spacing=fs*.028;
    const lineHeight=fs*.91;
    maskCtx.fillStyle='#fff';
    lines.forEach((line,i)=>{
      const metrics=maskCtx.measureText(line);
      const ascent=metrics.actualBoundingBoxAscent||fs*.75;
      const descent=metrics.actualBoundingBoxDescent||0;
      const width=lineWidth(line,fs);
      let x=(w-width)/2;
      const baseline=h/2+(ascent-descent)/2+(i-(lines.length-1)/2)*lineHeight;
      for(const ch of line){
        maskCtx.fillText(ch,x,baseline);
        x+=maskCtx.measureText(ch).width+spacing;
      }
    });
    const pixels = maskCtx.getImageData(0, 0, mask.width, mask.height).data;
    points = [];
    // Center the grid in both axes; sample each cell to avoid jagged outlines.
    const gx = (w % pitch) / 2 + pitch / 2;
    const gy = (h % pitch) / 2 + pitch / 2;
    for (let py = gy; py < h; py += pitch) {
      for (let px = gx; px < w; px += pitch) {
        const a = pixels[(Math.floor(py) * mask.width + Math.floor(px)) * 4 + 3];
        if (a > 115) {
          const n=points.length+1, edge=Math.abs(px-w/2)/(w*.48);
          points.push({ x:px, y:py, dx:0, dy:0, vx:0, vy:0,
            delay:motion.burstDelay+edge*motion.outwardDelay+rand(n)*100,
            jitterX:(rand(n+9000)-.5)*Math.min(130,w*.20),
            jitterY:(rand(n+17000)-.5)*Math.min(130,h*.32),
            spin:(rand(n+24000)-.5)*Math.PI*2,
            phase:rand(n+32000)*Math.PI*2 });
        }
      }
    }
    pointer.active = false;
    root.classList.add('is-ready');
    if(firstBuild) {
      firstBuild=false;
      if(reduced.matches) { introDone=true; draw(); }
      else { hero.closest('main').classList.add('intro-running'); frame=requestAnimationFrame(animateIntro); }
    } else if(!introDone) { drawIntro(introElapsed); }
    else draw();
  }

  function draw() {
    ctx.clearRect(drawLeft,drawTop,drawWidth,drawHeight);
    ctx.beginPath();
    for (const p of points) {
      ctx.rect(p.x + p.dx - square / 2, p.y + p.dy - square / 2, square, square);
    }
    ctx.fill();
  }

  function drawIntro(elapsed) {
    ctx.clearRect(drawLeft,drawTop,drawWidth,drawHeight);
    if(elapsed < motion.dotDelay) return;
    if(elapsed < motion.burstDelay+110) {
      ctx.fillRect(w/2-square/2,h/2-square/2,square,square);
    }
    if(elapsed < motion.burstDelay) return;
    ctx.beginPath();
    for(const p of points) {
      const t=Math.max(0,Math.min(1,(elapsed-p.delay)/motion.particleTime));
      if(t<=0)continue;
      // The centre leads, the outer letters follow. A scattered cloud
      // converges to the regular grid as its rotation and noise decay.
      const progress=1-Math.pow(1-t,3.8);
      const envelope=Math.sin(Math.PI*t)*Math.pow(1-t,1.35)*1.6;
      const x=w/2+(p.x-w/2)*progress+p.jitterX*envelope+Math.sin(t*13+p.phase)*pitch*2.7*envelope;
      const y=h/2+(p.y-h/2)*progress+p.jitterY*envelope+Math.cos(t*11+p.phase)*pitch*2.7*envelope;
      const angle=p.spin*envelope;
      const half=square*.5*(.7+.3*progress);
      const c=Math.cos(angle)*half, sn=Math.sin(angle)*half;
      ctx.moveTo(x-c+sn,y-sn-c);ctx.lineTo(x+c+sn,y+sn-c);
      ctx.lineTo(x+c-sn,y+sn+c);ctx.lineTo(x-c-sn,y-sn+c);ctx.closePath();
    }
    ctx.fill();
  }
  function animateIntro(now) {
    frame=0;
    if(introDone)return;
    if(reduced.matches||document.hidden){finishIntro();return;}
    if(introStart===null)introStart=now;
    introElapsed=now-introStart;
    if(introElapsed>=motion.introDuration){finishIntro();return;}
    drawIntro(introElapsed);
    frame=requestAnimationFrame(animateIntro);
  }
  function finishIntro(){
    introDone=true;
    if(frame)cancelAnimationFrame(frame);
    frame=0;last=0;draw();
    if(pointer.active)wake();
  }

  function animate(now) {
    frame = 0;
    if (!enabled()) return;
    const dt = last ? Math.min((now - last) / 16.6667, motion.maxStep) : 1;
    last = now;
    const radius = Math.max(38, Math.min(motion.radius * 1.15, w * 0.115));
    const radius2 = radius * radius;
    const k = 1 - Math.exp(-motion.spring * dt / 60);
    const damping = Math.pow(motion.damping, dt);
    const burstAge = now - burstStart;
    const burstEnvelope = burstAge < 220 ? 1 : Math.max(0, 1-(burstAge-220)/460);
    let unsettled = false;
    for (const p of points) {
      let tx = (p.burstX || 0)*burstEnvelope, ty = (p.burstY || 0)*burstEnvelope;
      if (pointer.active && now >= suppressHoverUntil) {
        const dx = p.x - pointer.x, dy = p.y - pointer.y;
        const d2 = dx*dx + dy*dy;
        if (d2 < radius2) {
          const d = Math.sqrt(d2);
          const t = 1 - d / radius;
          const magnitude = radius * motion.strength * t * t;
          const a = d < 0.01 ? (p.x + p.y) % 6.28 : Math.atan2(dy, dx);
          const twist = motion.swirl * t;
          tx = Math.cos(a + twist) * magnitude;
          ty = Math.sin(a + twist) * magnitude;
        }
      }
      // Only the real screen edge can limit a particle, never the wordmark box.
      const pad=square/2+2;
      const minX=drawLeft+pad-p.x,maxX=drawLeft+drawWidth-pad-p.x;
      const minY=drawTop+pad-p.y,maxY=drawTop+drawHeight-pad-p.y;
      tx=Math.max(minX,Math.min(maxX,tx));
      ty=Math.max(minY,Math.min(maxY,ty));
      // A damped spring retargets from the current position when the cursor moves.
      p.vx = (p.vx + (tx-p.dx)*k*dt) * damping;
      p.vy = (p.vy + (ty-p.dy)*k*dt) * damping;
      p.dx += p.vx*dt;
      p.dy += p.vy*dt;
      if(p.dx<minX||p.dx>maxX){p.dx=Math.max(minX,Math.min(maxX,p.dx));p.vx*=-.2;}
      if(p.dy<minY||p.dy>maxY){p.dy=Math.max(minY,Math.min(maxY,p.dy));p.vy*=-.2;}
      if (Math.abs(p.dx-tx)+Math.abs(p.dy-ty)+Math.abs(p.vx)+Math.abs(p.vy) > motion.settle) {
        unsettled = true;
      } else {
        p.dx = tx; p.dy = ty; p.vx = p.vy = 0;
      }
    }
    draw();
    if (unsettled || burstEnvelope > 0) frame = requestAnimationFrame(animate);
    else last = 0;
  }
  function wake() {
    if (introDone && !frame && enabled()) { last = 0; frame = requestAnimationFrame(animate); }
  }
  function release() { pointer.active = false; wake(); }
  function reset() {
    if (!introDone) { finishIntro(); }
    if (frame) cancelAnimationFrame(frame);
    frame = 0; last = 0; pointer.active = false; pointer.touch = false; burstStart=-Infinity;
    for (const p of points) p.dx = p.dy = p.vx = p.vy = 0;
    draw();
  }
  function move(e) {
    if (!enabled() || performance.now() < suppressHoverUntil || (e.pointerType === 'touch' && !pointer.touch)) return;
    // Refresh on each input event, not per animation frame.
    rect = root.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.active = true; wake();
  }
  root.addEventListener('pointermove', move, { passive: true });
  // Click is a separate, strong impulse. The original damped spring
  // then brings every particle back to its exact letter-grid position.
  function scatter(x,y) {
    if (!enabled()) return;
    if (!introDone) finishIntro();
    pointer.active=false;
    burstStart=performance.now();
    suppressHoverUntil=burstStart+1000;
    const radius=Math.max(100,Math.min(w*.28,300));
    points.forEach((p,i)=>{
      const dx=p.x+p.dx-x,dy=p.y+p.dy-y;
      const d=Math.hypot(dx,dy);
      const angle=(d<1?rand(i+500)*Math.PI*2:Math.atan2(dy,dx))+(rand(i+150)-.5)*1.5;
      const near=Math.max(0,1-d/radius);
      const force=6+near*15+rand(i+700)*9;
      const spread=Math.min(w*.2,145)*(0.35+near*.65)*(0.5+rand(i+1800));
      p.burstX=Math.cos(angle)*spread;
      p.burstY=Math.sin(angle)*spread;
      p.vx+=Math.cos(angle)*force;
      p.vy+=Math.sin(angle)*force;
    });
    wake();
  }
  root.addEventListener('pointerdown', e => {
    if(e.button!==0 && e.pointerType!=='touch')return;
    const box=root.getBoundingClientRect();
    scatter(e.clientX-box.left,e.clientY-box.top);
  }, {passive:true});
  root.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();scatter(w/2,h/2);}
  });
  root.addEventListener('pointerleave', release);
  for (const event of ['pointerup', 'pointercancel']) {
    root.addEventListener(event, e => {
      if (e.pointerType === 'touch' || event === 'pointercancel') {
        pointer.touch = false; release();
      }
    }, { passive: true });
  }
  window.addEventListener('blur', release);
  reduced.addEventListener('change', reset);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  window.addEventListener('asdg-theme',()=>{ctx.fillStyle=color();if(introDone)draw();else drawIntro(introElapsed);});
  const observer=new ResizeObserver(build);
  observer.observe(root);observer.observe(hero);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (!inView) reset();
  }).observe(root);
  build();
})();
