// Services: a price grid grouped by direction, details in the shared dialog, and the two ways to order —
// pay a fixed price online (short contact form → Mollie checkout via /api/checkout) or send a request through the lead form.
import {services,serviceGroups,tools} from './site-data.js?v=37';

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const scrollOptions=()=>({behavior:reduced.matches?'instant':'smooth',block:'start'});
const arrow='<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 19 19 5M5 5h14v14"/></svg>';

// Small stroke pictograms, one per service. Keys match `icon` in site-data.js.
const icons={
 chat:'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z',
 calendar:'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',
 pin:'M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
 browser:'M3 5h18v14H3zM3 9h18M6 7h.01M8.5 7h.01M8 13h5M8 16h8',
 heart:'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z',
 users:'M16 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM21 20v-2a4 4 0 0 0-3-3.9M16 4.1a3.5 3.5 0 0 1 0 6.8',
 bolt:'M13 3 4 14h7l-1 7 9-11h-7l1-7Z',
 rocket:'M14 4c3 0 6 3 6 6l-6 6-4-4 4-8ZM10 12l-4 1 2 2M12 14l-1 4 2 2M7 17l-3 3',
 link:'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
 globe:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z',
 megaphone:'M3 10v4a1 1 0 0 0 1 1h3l8 4V5L7 9H4a1 1 0 0 0-1 1ZM18 9.5a3.5 3.5 0 0 1 0 5M7 15l1 5h3l-.8-5',
 wrench:'M14.5 6.5a4 4 0 0 0 4.8 4.8l-9 9a2 2 0 0 1-2.8-2.8l9-9a4 4 0 0 0 4.8-4.8l-2.3 2.3-2.3-.6-.6-2.3 2.4-2.3',
 video:'M3 7h12v10H3zM15 10l6-3v10l-6-3M6 10h.01',
 user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 20a7 7 0 0 1 14 0',
 bot:'M5 9h14v10H5zM9 13h.01M15 13h.01M9 16h6M12 9V5M10 5h4M3 12v4M21 12v4',
 mail:'M3 6h18v12H3zM3 7l9 6 9-6',
 send:'M21 3 3 10.5l7 2.5 2.5 7L21 3ZM10 13l11-10',
 briefcase:'M4 8h16v12H4zM9 8V5h6v3M4 13h16',
 play:'M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5zM10 9l5 3-5 3z',
 film:'M3 5h18v14H3zM7 5v14M17 5v14M3 10h4M3 14h4M17 10h4M17 14h4'
};
const pictogram=name=>`<svg class="sv-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${icons[name]||icons.chat}"/></svg>`;
const groupOf=key=>serviceGroups.find(g=>g.keys.includes(key));
const payLabel=s=>'Оплатить '+escape(s.price.replace(/ \/ месяц| за ролик/,''));

// The lead form remembers which service the visitor came from.
export function selectService(key){const s=services[key];$('#serviceInput').value=s?s.name+' — '+s.price:'Обсудить проект';$('#selectedServiceText').textContent=s?s.name+' · '+s.price:'';$('#selectedService').hidden=!s}
function goToForm(key,note){selectService(key);const d=document.getElementById('caseDialog');if(d?.open)d.close();$('#formStatus').textContent=note||'';$('#apply').scrollIntoView(scrollOptions());$('#contactInput').focus({preventScroll:true})}

function card(key,hero=false){
 const s=services[key],featured=key==='partner';
 const shown=hero?s.items:s.items.slice(0,4);
 const included=shown.map(([t])=>`<li>${escape(t)}</li>`).join('');
 return `<article class="sv-card${featured?' featured':''}" data-service-card="${key}">
  <div class="sv-top"><span class="sv-pic">${pictogram(s.icon)}</span>${featured?'<span class="sv-badge">Самое популярное</span>':''}</div>
  <h3 class="sv-name">${escape(s.name)}</h3>
  <p class="sv-tagline">${escape(s.tagline||'')}</p>
  <ul class="sv-list" aria-label="Что входит">${included}${s.items.length>shown.length?`<li class="more">ещё ${s.items.length-4}</li>`:''}</ul>
  <div class="sv-foot"><strong class="sv-price">${escape(s.price)}${s.options?`<small class="sv-opt">${s.options.length} варианта</small>`:''}</strong><button type="button" class="sv-more" data-service-open="${key}">Что входит ${arrow}</button></div>
  <div class="sv-actions">${s.payable?`<button type="button" class="button dark" data-service-pay="${key}">${payLabel(s)}</button><button type="button" class="button ghost" data-service-cta="${key}">Сначала обсудить</button>`:`<button type="button" class="button dark" data-service-cta="${key}">${escape(s.cta||'Обсудить задачу')} ${arrow}</button>`}</div>
 </article>`;
}

export function mountServices(showDialog){
 const root=$('#serviceGroups');if(!root)return;
 root.innerHTML=serviceGroups.map(g=>g.hero
  ?`<section class="sv-group sv-hero reveal" aria-label="${escape(g.title)}"><div class="sv-grid cols-1">${g.keys.filter(k=>services[k]).map(k=>card(k,true)).join('')}</div></section>`
  :`<section class="sv-group reveal" aria-labelledby="group-${g.id}"><div class="sv-group-head"><h3 id="group-${g.id}">${escape(g.title)}</h3>${g.text?`<p>${escape(g.text)}</p>`:''}</div><div class="sv-grid${g.keys.length===1?' cols-1':g.keys.length===2?' cols-2':''}">${g.keys.filter(k=>services[k]).map(k=>card(k)).join('')}</div></section>`).join('');

 // Full description: who it fits, every step, the result and the terms — plus the same two order buttons.
 function openService(key){
  const s=services[key],g=groupOf(key);
  showDialog(escape(g?g.title:'Услуга')+' · '+escape(s.price),escape(s.name),`<p class="dialog-lead">${escape(s.text)}</p>
   <div class="sd-fit"><span>Подойдёт, если</span><div class="light-chips">${s.tools.map(t=>`<span>${escape(t)}</span>`).join('')}</div></div>
   ${s.options?`<h4 class="sd-title">Варианты и цены</h4><div class="sd-options">${s.options.map(([n,p,d])=>`<div><b>${escape(n)}</b><strong>${escape(p)}</strong>${d?`<p>${escape(d)}</p>`:''}</div>`).join('')}</div>`:''}
   <h4 class="sd-title">Что входит</h4><ol class="sd-steps">${s.items.map(([t,p])=>`<li><b>${escape(t)}</b><p>${escape(p)}</p></li>`).join('')}</ol>
   <div class="sd-result"><b>Что вы получите</b><p>${escape(s.deliverable)}</p></div>
   <p class="sd-scope">${escape(s.scope)}</p>
   <div class="sd-actions">${s.payable?`<button type="button" class="button dark" data-service-pay="${key}">${payLabel(s)} ${arrow}</button><button type="button" class="button ghost" data-service-cta="${key}">Сначала обсудить</button><span class="sd-note">Оплата картой или iDEAL на защищённой странице Mollie. После оплаты я свяжусь с вами в течение рабочего дня.</span>`:`<button type="button" class="button dark" data-service-cta="${key}">${escape(s.cta||'Обсудить задачу')} ${arrow}</button><span class="sd-note">${key==='ads'?'Пришлю актуальный прайс и помогу выбрать формат.':'Точную стоимость и сроки назову после короткого обсуждения — до начала работы.'}</span>`}</div>`);
 }

 // Checkout step: who to contact after payment, then off to Mollie. The server validates again and owns the price.
 function openCheckout(key){
  const s=services[key];
  showDialog('Оплата · '+escape(s.price),escape(s.name),`<p class="dialog-lead">Оставьте контакт, чтобы после оплаты я знал, кому писать. Дальше вы перейдёте на защищённую страницу Mollie — карта, iDEAL и другие способы.</p>
   <form class="checkout-form" id="checkoutForm" novalidate>
    <div class="honeypot" aria-hidden="true"><label>Ваш сайт<input name="website" tabindex="-1" autocomplete="off"></label></div>
    <label for="coName">Как вас зовут?</label><input id="coName" name="name" maxlength="120" autocomplete="name" placeholder="Ваше имя">
    <label for="coContact">Куда написать после оплаты? <span>обязательно</span></label><input id="coContact" name="contact" required minlength="3" maxlength="200" autocomplete="on" placeholder="Telegram, WhatsApp или email">
    <label for="coTask">Коротко о задаче <span>необязательно</span></label><textarea id="coTask" name="task" rows="2" maxlength="400" placeholder="Например: ссылка на профиль или сайт, что хотите получить"></textarea>
    <div class="checkout-summary"><span>${escape(s.name)}</span><b>${escape(s.price)}</b></div>
    <button type="submit" class="button dark" id="checkoutSubmit">Перейти к оплате ${arrow}</button>
    <p class="checkout-status" id="checkoutStatus" role="status" aria-live="polite"></p>
    <button type="button" class="text-link" data-service-open="${key}">← Назад к описанию</button>
   </form>`);
  const form=$('#checkoutForm'),status=$('#checkoutStatus'),submit=$('#checkoutSubmit');
  $('#coContact').focus({preventScroll:true});
  let busy=false;
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(busy)return;
   const contact=$('#coContact');contact.setCustomValidity(contact.value.trim().length<3?'Укажите контакт, чтобы я мог написать вам после оплаты.':'');
   if(!form.reportValidity())return;
   busy=true;submit.disabled=true;const label=submit.innerHTML;submit.innerHTML='Открываю оплату…';status.textContent='';
   try{
    const response=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({service:key,...Object.fromEntries(new FormData(form))}),signal:AbortSignal.timeout(15000)});
    const result=await response.json().catch(()=>({}));
    if(response.status===503){goToForm(key,'Онлайн-оплата пока недоступна — оставьте заявку, и я пришлю ссылку на оплату.');return}
    if(!response.ok||!result.url)throw Error(result.error||'Не удалось открыть оплату.');
    submit.innerHTML='Переходим на Mollie…';location.assign(result.url);
   }catch(err){
    status.textContent=(err.name==='TimeoutError'?'Оплата не ответила вовремя.':err.message)+' Попробуйте ещё раз или напишите мне — пришлю ссылку на оплату.';
    busy=false;submit.disabled=false;submit.innerHTML=label;
   }
  });
  $('#coContact').addEventListener('input',e=>e.target.setCustomValidity(''));
 }

 document.addEventListener('click',e=>{
  const open=e.target.closest('[data-service-open]');if(open){openService(open.dataset.serviceOpen);return}
  const payButton=e.target.closest('[data-service-pay]');if(payButton){openCheckout(payButton.dataset.servicePay);return}
  const cta=e.target.closest('[data-service-cta]');if(cta)goToForm(cta.dataset.serviceCta);
 });
 // Deep links such as /#service-consult open the matching description (Mollie's cancel link uses them too).
 const hash=location.hash.match(/^#service-([a-z]+)$/);if(hash&&services[hash[1]])setTimeout(()=>openService(hash[1]),400);
 mountTools();
}

function mountTools(){
 const root=$('#toolGroups');if(!root)return;
 root.innerHTML=tools.map(g=>`<div class="tool-group"><span class="tool-group-name">${escape(g.group)}</span><ul class="tool-list">${g.items.map(t=>`<li class="tool"><img src="/assets/tools/${escape(t.file)}" alt="" width="24" height="24" loading="lazy" decoding="async"><span>${escape(t.name)}</span></li>`).join('')}</ul></div>`).join('');
}
