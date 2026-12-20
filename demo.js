(() => {
  'use strict';
  const booking=document.querySelector('#booking-dialog'),preview=document.querySelector('#preview-dialog');
  // Replace this placeholder with the administrator's actual number.
  const adminPhone='+7 (000) 000-00-00';
  const dial=adminPhone.replace(/[^+\d]/g,'');
  const callable=/^\+\d{10,15}$/.test(dial)&&dial!=='+70000000000';
  const callStatus=document.querySelector('#call-status');
  document.querySelectorAll('[data-admin-phone]').forEach(el=>{el.textContent=adminPhone});
  function show(dialog,button){window.stationPanels.show(dialog,button)}
  document.querySelectorAll('[data-book]').forEach(button=>{
    button.addEventListener('click',()=>{
      callStatus.hidden=true;
      show(booking,button);
    });
  });
  document.querySelector('#call-admin').addEventListener('click',()=>{
    if(callable){window.location.href='tel:'+dial;return}
    callStatus.textContent='Телефонная связь недоступна.';
    callStatus.hidden=false;
  });
  const messages={
    email:'Отправка письма недоступна.',
    vk:'Сообщество ВКонтакте недоступно.',
    telegram:'Канал Telegram недоступен.',
    max:'Канал MAX недоступен.',
    route:'Построение маршрута недоступно.',
    reviews:'Сервис отзывов недоступен.',
    'write-review':'Публикация отзывов недоступна.'
  };
  document.querySelectorAll('[data-preview]').forEach(button=>button.addEventListener('click',()=>{
    document.querySelector('#preview-message').textContent=messages[button.dataset.preview]||'Сервис недоступен.';
    show(preview,button);
  }));
  const names=['Общий игровой зал','Игровая периферия','VIP-комната','Консольная зона','Ресепшен','Командная зона'];
  const coords=[['0%','0%'],['50%','0%'],['100%','0%'],['0%','100%'],['50%','100%'],['100%','100%']];
  const art=document.querySelector('#gallery-image');let active=0;
  if(art){
    const thumbs=[...document.querySelectorAll('[data-gallery]')];
    function display(i){active=(i+names.length)%names.length;const [x,y]=coords[active];art.style.setProperty('--gallery-x',x);art.style.setProperty('--gallery-y',y);art.setAttribute('aria-label',names[active]);document.querySelector('#gallery-caption').textContent=names[active];document.querySelector('#gallery-count').textContent=String(active+1).padStart(2,'0')+' / 06';thumbs.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===active)))}
    thumbs.forEach(b=>b.addEventListener('click',()=>display(Number(b.dataset.gallery))));
    document.querySelector('#gallery-prev').addEventListener('click',()=>display(active-1));
    document.querySelector('#gallery-next').addEventListener('click',()=>display(active+1));
  }
})();
