// Portfolio showcase: animated numbers, filters, a grid of case cards with live device previews,
// and a story dialog (task → what I did → result). The Podslushano board mounts lazily when first opened.
import {portfolio,portfolioFilters,portfolioStats} from './portfolio-data.js?v=37';
import {services} from './site-data.js?v=37';

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const scrollOptions=()=>({behavior:reduced.matches?'instant':'smooth',block:'start'});
const arrow='<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 19 19 5M5 5h14v14"/></svg>';
const img=(file,alt='',cls='')=>`<img class="${cls}" src="/assets/cases/${escape(file)}" alt="${escape(alt)}" loading="lazy" decoding="async" draggable="false">`;
const chrome=label=>`<span class="bd-bar"><i></i><i></i><i></i><span>${escape(label)}</span></span>`;

function cover(c,caseItem){
 const parts=[];
 if(c.browser)parts.push(`<div class="pf-browser${c.scroll?' pf-scroll':''}">${chrome(caseItem.links?.[0]?.[1]?.replace(/^https?:\/\/(www\.)?/,'').replace(/\/.*$/,'')||caseItem.title)}<div class="pf-shot">${img(c.browser,caseItem.title+' на компьютере')}</div></div>`);
 if(c.phone)parts.push(`<div class="pf-phone${c.scroll?' pf-scroll':''}"><div class="pf-shot">${img(c.phone,caseItem.title+' на телефоне')}</div></div>`);
 if(c.tiles)parts.push(`<div class="pf-tiles">${c.tiles.map(t=>`<span>${img(t)}</span>`).join('')}</div>`);
 if(c.card)parts.push(`<div class="pf-card-img">${img(c.card,caseItem.title)}</div>`);
 if(c.photos)parts.push(`<div class="pf-photos">${c.photos.map((p,i)=>`<span class="p${i}">${img(p)}</span>`).join('')}</div>`);
 if(c.logo)parts.push(`<span class="pf-logo">${img(c.logo)}</span>`);
 if(c.stat)parts.push(`<div class="pf-stat"><b>${escape(c.stat[0])}</b><span>${escape(c.stat[1])}</span></div>`);
 return `<div class="pf-cover${c.dark?' dark':''}${c.orange?' orange':''}" aria-hidden="true">${parts.join('')}</div>`;
}

function card(c){
 return `<article class="pf-case reveal${c.featured?' featured':''}" data-case="${c.id}" data-tags="${c.tags.join(' ')}">
  <button type="button" class="pf-open" data-portfolio-open="${c.id}" aria-label="Открыть кейс ${escape(c.title)}">${cover(c.cover,c)}</button>
  <div class="pf-body">
   <span class="pf-kicker">${escape(c.kicker)}</span>
   <h3 class="pf-title">${escape(c.title)}</h3>
   <p class="pf-summary">${escape(c.summary)}</p>
   <ul class="pf-metrics">${c.metrics.map(([v,l])=>`<li><b>${escape(v)}</b><span>${escape(l)}</span></li>`).join('')}</ul>
   <div class="pf-actions"><button type="button" class="pf-more" data-portfolio-open="${c.id}">Открыть кейс ${arrow}</button>${c.links?.[0]?`<a class="pf-link" href="${escape(c.links[0][1])}" target="_blank" rel="noopener">${escape(c.links[0][0])} ↗</a>`:''}</div>
  </div>
 </article>`;
}

export function mountPortfolio(showDialog,openCase,mountBoardLazy){
 const grid=$('#portfolioGrid'),filters=$('#portfolioFilters'),stats=$('#portfolioStats');
 if(!grid)return;
 // Numbers that count up once they scroll into view.
 stats.innerHTML=portfolioStats.map(s=>`<div><b data-count="${escape(s.value)}">${escape(s.value)}</b><span>${escape(s.label)}</span></div>`).join('');
 if(!reduced.matches&&'IntersectionObserver' in window){
  const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(!e.isIntersecting)return;io.unobserve(e.target);countUp(e.target)}),{threshold:.6});
  stats.querySelectorAll('[data-count]').forEach(b=>io.observe(b));
 }
 // Filters: only those that have at least one case.
 const used=new Set(portfolio.flatMap(c=>c.tags));
 filters.innerHTML=portfolioFilters.filter(f=>f.id==='all'||used.has(f.id)).map((f,i)=>`<button type="button" role="tab" aria-selected="${i===0}" data-filter="${f.id}"${i===0?' class="active"':''}>${escape(f.label)}<small>${f.id==='all'?portfolio.length:portfolio.filter(c=>c.tags.includes(f.id)).length}</small></button>`).join('');
 grid.innerHTML=portfolio.map(card).join('');
 filters.addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(!b)return;const id=b.dataset.filter;
  filters.querySelectorAll('button').forEach(x=>{const on=x===b;x.classList.toggle('active',on);x.setAttribute('aria-selected',on)});
  grid.classList.add('filtering');
  $$('.pf-case',grid).forEach(el=>{const show=id==='all'||el.dataset.tags.split(' ').includes(id);el.classList.toggle('is-hidden',!show)});
  setTimeout(()=>grid.classList.remove('filtering'),350)});
 // Long screenshots glide to their end while the pointer rests on the card.
 grid.addEventListener('pointerenter',e=>{const shots=e.target.closest?.('.pf-case')?.querySelectorAll('.pf-scroll .pf-shot img');shots?.forEach(glide)},true);
 grid.addEventListener('pointerleave',e=>{const shots=e.target.closest?.('.pf-case')?.querySelectorAll('.pf-scroll .pf-shot img');shots?.forEach(i=>{i.style.transition='transform .8s var(--ease)';i.style.transform=''})},true);
 function glide(i){if(reduced.matches)return;const box=i.parentElement.getBoundingClientRect(),d=i.getBoundingClientRect().height-box.height;if(d<40)return;i.style.transition=`transform ${Math.min(14,d/90)}s linear`;i.style.transform=`translateY(-${d}px)`}

 function openPortfolio(id){
  const c=portfolio.find(x=>x.id===id);if(!c)return;
  const svc=services[c.service];
  showDialog(escape(c.kicker),escape(c.title),`<p class="dialog-lead">${escape(c.summary)}</p>
   <div class="dialog-metrics pf-dialog-metrics">${c.metrics.map(([v,l])=>`<div><b>${escape(v)}</b><span>${escape(l)}</span></div>`).join('')}</div>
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
 function openBoard(){const d=document.getElementById('caseDialog');if(d?.open)d.close();boardBlock.hidden=false;boardToggle.setAttribute('aria-expanded','true');boardToggle.hidden=true;if(!boardMounted){boardMounted=true;mountBoardLazy(openCase)}boardBlock.scrollIntoView(scrollOptions())}
 boardToggle?.addEventListener('click',openBoard);
 if(location.hash==='#board')setTimeout(openBoard,300);
}

function countUp(el){
 const raw=el.dataset.count,m=raw.match(/^([\d.,]+)\s*([KM%]?)(.*)$/);if(!m)return;
 const target=parseFloat(m[1].replace(',','.')),suffix=m[2],rest=m[3],decimals=(m[1].split('.')[1]||'').length;
 const start=performance.now(),dur=1400;
 const tick=now=>{const p=Math.min(1,(now-start)/dur),v=target*(1-Math.pow(1-p,3));el.textContent=v.toFixed(decimals)+suffix+rest;if(p<1)requestAnimationFrame(tick);else el.textContent=raw};
 requestAnimationFrame(tick);
}
