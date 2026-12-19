// Portfolio as a bento grid: tiles of different sizes, each in its project's colour with a live preview
// (long screenshots glide while the pointer rests on them). A tile opens a story dialog: task → did → result.
import {portfolio} from './portfolio-data.js?v=38';
import {services} from './site-data.js?v=38';

const $=s=>document.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const scrollOptions=()=>({behavior:reduced.matches?'instant':'smooth',block:'start'});
const arrow='<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 19 19 5M5 5h14v14"/></svg>';
const img=(file,alt='',cls='')=>`<img class="${cls}" src="/assets/cases/${escape(file)}" alt="${escape(alt)}" loading="lazy" decoding="async" draggable="false">`;
const chrome=label=>`<span class="bd-bar"><i></i><i></i><i></i><span>${escape(label)}</span></span>`;

function visual(v,c){
 switch(v.type){
  case 'devices':return `<div class="bt-visual bt-devices${v.dark?' dark':''}"><div class="bt-browser bt-glide">${chrome(v.url||'')}<div class="bt-shot">${img(v.browser,c.title+' на компьютере')}</div></div><div class="bt-phone bt-glide"><div class="bt-shot">${img(v.phone,c.title+' на телефоне')}</div></div></div>`;
  case 'browser':return `<div class="bt-visual bt-browser-only${v.dark?' dark':''}"><div class="bt-browser bt-glide">${chrome(v.url||'')}<div class="bt-shot">${img(v.browser,c.title)}</div></div></div>`;
  case 'phone':return `<div class="bt-visual bt-phone-only"><div class="bt-phone bt-glide"><div class="bt-shot">${img(v.phone,c.title+' на телефоне')}</div></div></div>`;
  case 'video':return `<div class="bt-visual bt-video">${img(v.image,c.title)}<span class="bt-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span></div>`;
  case 'cover':return `<div class="bt-visual bt-cover">${img(v.image,'')}${v.tiles?`<div class="bt-reels">${v.tiles.map(t=>`<span>${img(t,'')}</span>`).join('')}</div>`:''}</div>`;
  case 'card':return `<div class="bt-visual bt-card">${img(v.image,c.title)}</div>`;
  case 'image':return `<div class="bt-visual bt-image">${img(v.image,c.title)}</div>`;
  case 'photos':return `<div class="bt-visual bt-photos">${v.photos.map((p,i)=>`<span class="p${i}">${img(p,'')}</span>`).join('')}${v.logo?`<span class="bt-logo">${img(v.logo,'')}</span>`:''}</div>`;
  case 'quote':return `<div class="bt-visual">${v.noflag?'':'<span class="bt-flag" aria-hidden="true"></span>'}<span class="bt-quote" aria-hidden="true">${escape(v.text)}</span></div>`;
  case 'subs':return `<div class="bt-visual bt-subs" aria-hidden="true"><div class="bt-frame"><span class="nl">${escape(v.nl)}</span><span class="ru">${escape(v.ru)}</span></div></div>`;
  case 'lowerthird':return `<div class="bt-visual bt-lt" aria-hidden="true"><div class="bt-lt-box"><span class="tab">${escape(v.tab)}</span><span class="plate">${escape(v.text)}</span></div></div>`;
  case 'image-right':return `<div class="bt-visual bt-image-right">${img(v.image,c.title)}</div>`;
  default:return '';
 }
}

function tile(c){
 const open=c.direct?`data-service-cta="${escape(c.service)}"`:`data-portfolio-open="${c.id}"`;
 return `<article class="bt-tile size-${c.size} theme-${c.theme} reveal" data-case="${c.id}">
  <button type="button" class="bt-hit" ${open} aria-label="${escape(c.direct?c.cta:'Открыть кейс '+c.title)}"></button>
  <div class="bt-text">
   <span class="bt-eyebrow">${escape(c.eyebrow)}</span>
   <h3 class="bt-headline">${escape(c.headline)}</h3>
   ${c.sub?`<p class="bt-sub">${escape(c.sub)}</p>`:''}
   <span class="bt-more">${escape(c.direct?c.cta:'Открыть кейс')} ${arrow}</span>
  </div>
  ${c.badge?`<span class="bt-badge"><b>${escape(c.badge[0])}</b><small>${escape(c.badge[1])}</small></span>`:''}
  ${visual(c.visual||{type:'none'},c)}
 </article>`;
}

export function mountPortfolio(showDialog,openCase,mountBoardLazy){
 const grid=$('#portfolioGrid');if(!grid)return;
 grid.innerHTML=portfolio.map(tile).join('');

 // Long screenshots glide to their end while the pointer rests on the tile, then come back.
 grid.addEventListener('pointerenter',e=>{const t=e.target.closest?.('.bt-tile');if(t)$$('.bt-glide .bt-shot img',t).forEach(glide)},true);
 grid.addEventListener('pointerleave',e=>{const t=e.target.closest?.('.bt-tile');if(t)$$('.bt-glide .bt-shot img',t).forEach(i=>{i.style.transition='transform .9s var(--ease)';i.style.transform=''})},true);
 function glide(i){if(reduced.matches)return;const box=i.parentElement.getBoundingClientRect(),d=i.getBoundingClientRect().height-box.height;if(d<40)return;i.style.transition=`transform ${Math.min(16,d/80)}s linear`;i.style.transform=`translateY(-${d}px)`}

 function openPortfolio(id){
  const c=portfolio.find(x=>x.id===id);if(!c||!c.story)return;
  const svc=services[c.service];
  showDialog(escape(c.kicker||c.eyebrow),escape(c.title||c.headline),`<p class="dialog-lead">${escape(c.summary)}</p>
   ${c.metrics?`<div class="dialog-metrics pf-dialog-metrics">${c.metrics.map(([v,l])=>`<div><b>${escape(v)}</b><span>${escape(l)}</span></div>`).join('')}</div>`:''}
   <div class="pf-story">
    <div><span class="pf-step">01 · Задача</span><p>${escape(c.story.task)}</p></div>
    <div><span class="pf-step">02 · Что сделал</span><ul>${c.story.did.map(d=>`<li>${escape(d)}</li>`).join('')}</ul></div>
    <div class="pf-result"><span class="pf-step">03 · Результат</span><p>${escape(c.story.result)}</p></div>
   </div>
   ${c.gallery?`<div class="pf-gallery">${c.gallery.map(g=>`<figure>${img(g,c.title)}</figure>`).join('')}</div>`:''}
   <div class="pf-dialog-actions">
    ${(c.links||[]).map(([t,h])=>`<a class="button ghost" href="${escape(h)}" target="_blank" rel="noopener">${escape(t)} ↗</a>`).join('')}
    ${c.board?`<button type="button" class="button ghost" data-board-open>Интерактивная доска проекта</button>`:''}
    ${svc?`<button type="button" class="button dark" data-service-cta="${escape(c.service)}">${escape(c.cta||'Хочу так же')} ${arrow}</button>`:''}
   </div>`);
 }
 document.addEventListener('click',e=>{
  const open=e.target.closest('[data-portfolio-open]');if(open){openPortfolio(open.dataset.portfolioOpen);return}
  if(e.target.closest('[data-board-open]'))openBoard();
 });
 // The Podslushano board lives in a collapsed block under the grid and mounts the first time it is opened.
 const boardBlock=$('#boardBlock'),boardToggle=$('#boardToggle');let boardMounted=false;
 function openBoard(){const d=document.getElementById('caseDialog');if(d?.open)d.close();if(!boardBlock)return;boardBlock.hidden=false;boardToggle?.setAttribute('aria-expanded','true');if(boardToggle)boardToggle.hidden=true;if(!boardMounted){boardMounted=true;mountBoardLazy(openCase)}boardBlock.scrollIntoView(scrollOptions())}
 boardToggle?.addEventListener('click',openBoard);
 if(location.hash==='#board')setTimeout(openBoard,300);
}
