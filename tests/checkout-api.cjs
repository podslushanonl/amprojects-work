// Online payment flow without touching Mollie or Telegram: payment creation with a contact, thanks-page
// confirmation with a single Telegram notification, and webhook handling.
const vm=require('node:vm'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
let server;const mollieCalls=[],telegram=[];let status='paid',metadata=null;
const env={PORT:'3014',TELEGRAM_BOT_TOKEN:'bot-test',TELEGRAM_CHAT_ID:'42'};
const payment=id=>({resource:'payment',id,status,method:'ideal',amount:{currency:'EUR',value:'85.00'},description:'AM Projects — Консультация',metadata,_links:{checkout:{href:'https://www.mollie.com/checkout/select-method/'+id}}});
const source=fs.readFileSync(require('path').join(__dirname,'../server.js'),'utf8');
vm.runInNewContext(source,{require:n=>n==='http'?{...http,createServer:fn=>(server=http.createServer(fn))}:require(n),process:{env},__dirname:require('path').resolve(__dirname,'..'),Buffer,URL,URLSearchParams,AbortSignal,console:{log(){},error(){}},
 fetch:async(url,opts={})=>{
  if(url.startsWith('https://api.telegram.org/')){telegram.push(JSON.parse(opts.body));return{ok:true,json:async()=>({ok:true})}}
  if(url.startsWith('https://api.mollie.com/')){mollieCalls.push({url,opts});
   if(opts.method==='POST'){metadata=JSON.parse(opts.body).metadata;return{ok:true,json:async()=>payment('tr_first')}}
   return{ok:true,json:async()=>payment(url.split('/').pop())}}
  throw new Error('Unexpected fetch '+url)}});
(async()=>{await new Promise(r=>server.on('listening',r));
 const base='http://127.0.0.1:3014',post=(path,data,headers={'Content-Type':'application/json'})=>fetch(base+path,{method:'POST',headers,body:typeof data==='string'?data:JSON.stringify(data)});
 const good={service:'consult',name:'Анна',contact:'@anna',task:'Сайт не приносит заявки'};
 // Without a Mollie key the site falls back to the lead form; a contact is required first.
 assert.equal((await post('/api/checkout',{service:'consult',contact:''})).status,400,'contact required');
 assert.equal((await post('/api/checkout',good)).status,503,'no key → fallback');
 env.MOLLIE_API_KEY='test_x';
 assert.equal((await post('/api/checkout',{...good,service:'site'})).status,400,'services priced "from" are not payable');
 assert.equal((await post('/api/checkout',{...good,service:'../etc'})).status,400);
 let r=await post('/api/checkout',good);assert.equal(r.status,200);let d=await r.json();assert.match(d.url,/^https:\/\/www\.mollie\.com\/checkout\//);
 const body=JSON.parse(mollieCalls[0].opts.body);
 assert.deepEqual(body.amount,{currency:'EUR',value:'85.00'});assert.equal(body.metadata.service,'consult');assert.equal(body.metadata.contact,'@anna');
 assert.match(body.redirectUrl,/^http:\/\/127\.0\.0\.1:3014\/thanks\?order=[A-Za-z0-9_-]+$/);assert.equal(body.webhookUrl,undefined,'no webhook on localhost');
 assert.equal(mollieCalls[0].opts.headers.Authorization,'Bearer test_x');
 const order=new URL(body.redirectUrl).searchParams.get('order');
 // Thanks page confirmation notifies Telegram exactly once per payment.
 assert.equal((await fetch(base+'/api/checkout/confirm?order=unknown')).status,404);
 r=await fetch(base+'/api/checkout/confirm?order='+order);assert.equal(r.status,200);d=await r.json();assert.equal(d.paid,true);assert.equal(d.service,'Консультация');assert.equal(d.amount,'€85');
 assert.equal(telegram.length,1);assert.match(telegram[0].text,/Оплата получена/);assert.match(telegram[0].text,/@anna/);assert.match(telegram[0].text,/Анна/);assert.match(telegram[0].text,/Сайт не приносит заявки/);assert.match(telegram[0].text,/ideal/);
 await fetch(base+'/api/checkout/confirm?order='+order);assert.equal(telegram.length,1,'no duplicate notification');
 // Webhook: Mollie posts only an id; a paid payment is announced once, an open one is ignored, junk is rejected.
 const form={'Content-Type':'application/x-www-form-urlencoded'};
 assert.equal((await post('/api/mollie/webhook','id=<script>',form)).status,400);
 assert.equal((await post('/api/mollie/webhook','id=tr_second',form)).status,200);assert.equal(telegram.length,2);
 assert.equal((await post('/api/mollie/webhook','id=tr_second',form)).status,200);assert.equal(telegram.length,2,'webhook retry is idempotent');
 status='open';assert.equal((await post('/api/mollie/webhook','id=tr_third',form)).status,200);assert.equal(telegram.length,2,'unpaid payment is not announced');
 // Honeypot submissions get a harmless redirect and never reach Mollie.
 const before=mollieCalls.length;r=await post('/api/checkout',{...good,website:'spam'});assert.equal(r.status,200);assert.equal(mollieCalls.length,before);
 // Thanks page is served.
 r=await fetch(base+'/thanks?order='+order);assert.equal(r.status,200);assert.match(await r.text(),/Проверяю оплату/);
 console.log('PASS: contact guard, key fallback, catalog guard, payment params, single notification, webhook idempotency, honeypot, thanks page.');server.close();
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
