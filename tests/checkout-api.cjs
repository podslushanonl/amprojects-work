// Online payment flow without touching Stripe or Telegram: checkout session creation, thanks-page confirmation
// with a single Telegram notification, and webhook signature checks.
const vm=require('node:vm'),fs=require('node:fs'),http=require('node:http'),crypto=require('node:crypto'),assert=require('node:assert/strict');
let server;const stripeCalls=[],telegram=[];let paid=true;
const env={PORT:'3014',TELEGRAM_BOT_TOKEN:'bot-test',TELEGRAM_CHAT_ID:'42',STRIPE_WEBHOOK_SECRET:'whsec_test'};
const session=()=>({id:'cs_test_abc123',object:'checkout.session',payment_status:paid?'paid':'unpaid',amount_total:8500,currency:'eur',metadata:{service:'consult'},customer_details:{name:'Анна',email:'anna@example.com',phone:'+31600000000'},custom_fields:[{key:'contact',text:{value:'@anna'}},{key:'task',text:{value:'Сайт не приносит заявки'}}]});
const source=fs.readFileSync(require('path').join(__dirname,'../server.js'),'utf8');
vm.runInNewContext(source,{require:n=>n==='http'?{...http,createServer:fn=>(server=http.createServer(fn))}:require(n),process:{env},__dirname:require('path').resolve(__dirname,'..'),Buffer,URL,URLSearchParams,AbortSignal,console:{log(){},error(){}},
 fetch:async(url,opts={})=>{
  if(url.startsWith('https://api.telegram.org/')){telegram.push(JSON.parse(opts.body));return{ok:true,json:async()=>({ok:true})}}
  if(url.startsWith('https://api.stripe.com/')){stripeCalls.push({url,opts});if(url.endsWith('/checkout/sessions'))return{ok:true,json:async()=>({id:'cs_test_abc123',url:'https://checkout.stripe.com/c/pay/cs_test_abc123'})};return{ok:true,json:async()=>session()}}
  throw new Error('Unexpected fetch '+url)}});
(async()=>{await new Promise(r=>server.on('listening',r));
 const base='http://127.0.0.1:3014',post=(path,data,headers={})=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:typeof data==='string'?data:JSON.stringify(data)});
 // Without a Stripe key the site falls back to the lead form.
 let r=await post('/api/checkout',{service:'consult'});assert.equal(r.status,503);
 env.STRIPE_SECRET_KEY='sk_test_x';
 assert.equal((await post('/api/checkout',{service:'site'})).status,400,'services priced "from" are not payable');
 assert.equal((await post('/api/checkout',{service:'../etc'})).status,400);
 r=await post('/api/checkout',{service:'consult'});assert.equal(r.status,200);let d=await r.json();assert.equal(d.url,'https://checkout.stripe.com/c/pay/cs_test_abc123');
 const params=new URLSearchParams(stripeCalls[0].opts.body);
 assert.equal(params.get('line_items[0][price_data][unit_amount]'),'8500');assert.equal(params.get('mode'),'payment');assert.equal(params.get('metadata[service]'),'consult');
 assert.match(params.get('success_url'),/^http:\/\/127\.0\.0\.1:3014\/thanks\?session_id=\{CHECKOUT_SESSION_ID\}$/);
 assert.equal(stripeCalls[0].opts.headers.Authorization,'Bearer sk_test_x');
 // Thanks page confirmation notifies Telegram exactly once per session.
 assert.equal((await fetch(base+'/api/checkout/confirm?session_id=nope')).status,400);
 r=await fetch(base+'/api/checkout/confirm?session_id=cs_test_abc123');assert.equal(r.status,200);d=await r.json();assert.equal(d.paid,true);assert.equal(d.service,'Консультация');assert.equal(d.amount,'€85');
 assert.equal(telegram.length,1);assert.match(telegram[0].text,/Оплата получена/);assert.match(telegram[0].text,/@anna/);assert.match(telegram[0].text,/anna@example\.com/);assert.match(telegram[0].text,/Сайт не приносит заявки/);
 await fetch(base+'/api/checkout/confirm?session_id=cs_test_abc123');assert.equal(telegram.length,1,'no duplicate notification');
 // Webhook: bad signature rejected, good signature accepted, unpaid sessions ignored.
 const payload=JSON.stringify({type:'checkout.session.completed',data:{object:{...session(),id:'cs_test_second'}}});
 const t=Math.floor(Date.now()/1000),sig=crypto.createHmac('sha256','whsec_test').update(`${t}.${payload}`).digest('hex');
 assert.equal((await post('/api/stripe/webhook',payload,{'Stripe-Signature':`t=${t},v1=${'0'.repeat(64)}`})).status,400);
 assert.equal((await post('/api/stripe/webhook',payload,{'Stripe-Signature':`t=${t},v1=${sig}`})).status,200);assert.equal(telegram.length,2);
 paid=false;const unpaid=JSON.stringify({type:'checkout.session.completed',data:{object:{...session(),id:'cs_test_third'}}});
 const sig2=crypto.createHmac('sha256','whsec_test').update(`${t}.${unpaid}`).digest('hex');
 assert.equal((await post('/api/stripe/webhook',unpaid,{'Stripe-Signature':`t=${t},v1=${sig2}`})).status,200);assert.equal(telegram.length,2,'unpaid session is not announced');
 // Thanks page is served.
 r=await fetch(base+'/thanks?session_id=cs_test_abc123');assert.equal(r.status,200);assert.match(await r.text(),/Проверяю оплату/);
 console.log('PASS: checkout fallback, catalog guard, session params, single notification, webhook signature, thanks page.');server.close();
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
