(() => {
  const root=document.querySelector('.price-catalog');
  if(!root)return;
  const buttons=[...root.querySelectorAll('[data-duration]')];
  const cards=[...root.querySelectorAll('.zone-card')];
  const status=root.querySelector('#rate-status');
  const durations=['за 1 час','за 3 часа','за 5 часов','за ночь'];
  const labels=['1 час','3 часа','5 часов','ночь (22:00–08:00)'];
  const format=n=>new Intl.NumberFormat('ru-RU').format(n)+' ₽';
  let current=0;
  function select(index){
    if(index===current||index<0||index>=durations.length)return;
    current=index;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    for(const card of cards){
      const amount=card.querySelector('.zone-amount');
      amount.textContent=format(Number(card.dataset.rates.split(',')[index]));
      card.querySelector('.zone-period').textContent=durations[index];
      amount.classList.remove('rate-change');
      // Restart a small text entrance even if another duration is selected quickly.
      void amount.offsetWidth;amount.classList.add('rate-change');
    }
    status.textContent='Отображены цены: '+labels[index]+'.';
  }
  buttons.forEach((b,i)=>b.addEventListener('click',()=>select(i)));
  const fine=matchMedia('(hover: hover) and (pointer: fine)');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  for(const card of cards){
    card.addEventListener('pointermove',e=>{
      if(!fine.matches||reduce.matches||e.pointerType!=='mouse')return;
      const r=card.getBoundingClientRect();
      const x=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));
      const y=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));
      card.style.setProperty('--px',x*100+'%');card.style.setProperty('--py',y*100+'%');
      card.style.setProperty('--r-x',((.5-y)*7)+'deg');card.style.setProperty('--r-y',((x-.5)*8)+'deg');
    });
    card.addEventListener('pointerleave',()=>{card.style.setProperty('--r-x','0deg');card.style.setProperty('--r-y','0deg');card.style.setProperty('--px','50%');card.style.setProperty('--py','50%')});
  }
})();

/* Panel triggers share one animation and focus controller. */
(() => {
  for(const button of document.querySelectorAll('[data-spec]')){
    const dialog=document.getElementById(button.dataset.spec);
    if(!dialog)continue;
    button.setAttribute('aria-controls',dialog.id);
    button.addEventListener('click',()=>window.stationPanels.show(dialog,button));
  }
})();