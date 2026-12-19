// Services: a price grid grouped by direction, details in the shared dialog, and the two ways to order —
// pay a fixed price online (Stripe Checkout via /api/checkout) or send a request through the lead form.
import {services,serviceGroups,tools} from './site-data.js?v=34';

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
 globe:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z'
};
const pictogram=name=>`<svg class="sv-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${icons[name]||icons.chat}"/></svg>`;
const groupOf=key=>serviceGroups.find(g=>g.keys.includes(key));

// The lead form remembers which service the visitor came from.
export function selectService(key){const s=services[key];$('#serviceInput').value=s?s.name+' — '+s.price:'Обсудить проект';$('#selectedServiceText').textContent=s?s.name+' · '+s.price:'';$('#selectedService').hidden=!s}
function goToForm(key,note){selectService(key);const d=document.getElementById('caseDialog');if(d?.open)d.close();$('#formStatus').textContent=note||'';$('#apply').scrollIntoView(scrollOptions());$('#contactInput').focus({preventScroll:true})}

// Online payment. The server owns the real price list; a missing Stripe key answers 503 and we fall back to the form.
let paying=false;
async function pay(key,button){
 if(paying)return;paying=true;const label=button.innerHTML;button.disabled=true;button.innerHTML='Открываю оплату…';
 try{
  const response=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({service:key}),signal:AbortSignal.timeout(15000)});
  const result=await response.json().catch(()=>({}));
  if(response.status===503){goToForm(key,'Онлайн-оплата пока недоступна — оставьте заявку, и я пришлю ссылку на оплату.');return}
  if(!response.ok||!result.url)throw Error(result.error||'Не удалось открыть оплату.');
  location.assign(result.url);
 }catch(err){
  goToForm(key,(err.name==='TimeoutError'?'Оплата не ответила вовремя.':err.message)+' Оставьте заявку — отвечу и пришлю ссылку на оплату.');
 }finally{paying=false;button.disabled=false;button.innerHTML=label}
}

function card(key){
 const s=services[key],g=groupOf(key),featured=key==='partner';
 const included=s.items.slice(0,4).map(([t])=>`<li>${escape(t)}</li>`).join('');
 return `<article class="sv-card${featured?' featured':''}" data-service-card="${key}">
  <div class="sv-top"><span class="sv-pic">${pictogram(s.icon)}</span>${featured?'<span class="sv-badge">Самое популярное</span>':''}</div>
  <h3 class="sv-name">${escape(s.name)}</h3>
  <p class="sv-tagline">${escape(s.tagline||'')}</p>
  <ul class="sv-list" aria-label="Что входит">${included}${s.items.length>4?`<li class="more">ещё ${s.items.length-4}</li>`:''}</ul>
  <div class="sv-foot"><strong class="sv-price">${escape(s.price)}</strong><button type="button" class="sv-more" data-service-open="${key}">Что входит ${arrow}</button></div>
  <div class="sv-actions">${s.payable?`<button type="button" class="button dark sv-pay" data-service-pay="${key}">Оплатить ${escape(s.price.replace(' / месяц',''))}</button><button type="button" class="button ghost" data-service-cta="${key}">Сначала обсудить</button>`:`<button type="button" class="button dark" data-service-cta="${key}">Обсудить задачу ${arrow}</button>`}</div>
 </article>`;
}

export function mountServices(showDialog){
 const root=$('#serviceGroups');if(!root)return;
 root.innerHTML=serviceGroups.map(g=>`<section class="sv-group reveal" aria-labelledby="group-${g.id}"><div class="sv-group-head"><h3 id="group-${g.id}">${escape(g.title)}</h3>${g.text?`<p>${escape(g.text)}</p>`:''}</div><div class="sv-grid${g.keys.length<=2?" cols-2":""}">${g.keys.filter(k=>services[k]).map(card).join('')}</div></section>`).join('');

 // Full description: who it fits, every step, the result and the terms — plus the same two order buttons.
 function openService(key){
  const s=services[key],g=groupOf(key);
  showDialog(escape(g?g.title:'Услуга')+' · '+escape(s.price),escape(s.name),`<p class="dialog-lead">${escape(s.text)}</p>
   <div class="sd-fit"><span>Подойдёт, если</span><div class="light-chips">${s.tools.map(t=>`<span>${escape(t)}</span>`).join('')}</div></div>
   <h4 class="sd-title">Что входит</h4><ol class="sd-steps">${s.items.map(([t,p])=>`<li><b>${escape(t)}</b><p>${escape(p)}</p></li>`).join('')}</ol>
   <div class="sd-result"><b>Что вы получите</b><p>${escape(s.deliverable)}</p></div>
   <p class="sd-scope">${escape(s.scope)}</p>
   <div class="sd-actions">${s.payable?`<button type="button" class="button dark sv-pay" data-service-pay="${key}">Оплатить ${escape(s.price.replace(' / месяц',''))} ${arrow}</button><button type="button" class="button ghost" data-service-cta="${key}">Сначала обсудить</button><span class="sd-note">После оплаты я свяжусь с вами в течение рабочего дня и мы согласуем детали.</span>`:`<button type="button" class="button dark" data-service-cta="${key}">Обсудить задачу ${arrow}</button><span class="sd-note">Точную стоимость и сроки назову после короткого обсуждения — до начала работы.</span>`}</div>`);
 }
 document.addEventListener('click',e=>{
  const open=e.target.closest('[data-service-open]');if(open){openService(open.dataset.serviceOpen);return}
  const payButton=e.target.closest('[data-service-pay]');if(payButton){pay(payButton.dataset.servicePay,payButton);return}
  const cta=e.target.closest('[data-service-cta]');if(cta)goToForm(cta.dataset.serviceCta);
 });
 // Deep links such as /#service-consult open the matching description.
 const hash=location.hash.match(/^#service-([a-z]+)$/);if(hash&&services[hash[1]])setTimeout(()=>openService(hash[1]),400);
 mountTools();
}

function mountTools(){
 const root=$('#toolGroups');if(!root)return;
 root.innerHTML=tools.map(g=>`<div class="tool-group"><span class="tool-group-name">${escape(g.group)}</span><ul class="tool-list">${g.items.map(t=>`<li class="tool" style="--c:${escape(t.color)}"><i style="--logo:url('/assets/tools/${escape(t.file)}.svg')" aria-hidden="true"></i><span>${escape(t.name)}</span></li>`).join('')}</ul></div>`).join('');
}
