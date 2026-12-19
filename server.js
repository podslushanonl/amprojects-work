const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const REVIEWS_URL = "https://worker-production-ad76.up.railway.app/api/am-reviews";
// Visitors on the old Railway address or the bare domain are sent to the main address.
const CANONICAL_ORIGIN = "https://www.iamalexmair.com";
const REDIRECT_HOSTS = new Set(["amprojects-web-production.up.railway.app", "iamalexmair.com"]);

// Online payment (Stripe Checkout). The site shows prices from public/site-data.js; this list is the one that is charged.
// Keep the two in sync when a price changes. Amounts are in euro cents.
const STRIPE_API = "https://api.stripe.com/v1";
const CATALOG = {
  consult: { name: "Консультация", detail: "Онлайн-встреча 60 минут и письменный план действий", amount: 8500 },
  maps: { name: "Компания в Google Maps", detail: "Создание или приведение в порядок карточки компании (Google Business Profile)", amount: 5900 },
  booking: { name: "Страница с онлайн-записью", detail: "Базовая страница с услугами, ценами и записью", amount: 10000 },
  partner: { name: "Ваш digital-менеджер — первый месяц", detail: "Месяц сопровождения: сайт, соцсети и заявки по согласованному списку задач", amount: 39900 }
};
const notifiedSessions = new Set();

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, "public");
const MAX_BODY_BYTES = 24 * 1024;
const attempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function json(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function clean(value, max = 1500) {
  return String(value ?? "").replace(/\u0000/g, "").trim().slice(0, max);
}

function escapeHtml(value) {
  return clean(value, 3500)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function clientIp(req) {
  return req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket.remoteAddress || "unknown";
}

function allowedByRateLimit(req, bucket = "lead", max = MAX_ATTEMPTS) {
  const key = bucket + ":" + clientIp(req);
  const now = Date.now();
  const record = attempts.get(key);
  if (!record || now - record.startedAt > WINDOW_MS) {
    attempts.set(key, { startedAt: now, count: 1 });
    return true;
  }
  record.count += 1;
  return record.count <= max;
}

async function readRawBody(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", chunk => {
      size += chunk.length;
      if (size > limit) { reject(Object.assign(new Error("BODY_TOO_LARGE"), { code: "BODY_TOO_LARGE" })); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function sendTelegram(text) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) return { ok: false, reason: "not-configured" };
  const tg = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 4000), parse_mode: "HTML", disable_web_page_preview: true }),
    signal: AbortSignal.timeout(10000)
  });
  const result = await tg.json().catch(() => null);
  if (!tg.ok || !result?.ok) {
    console.error("Telegram API error:", tg.status, result?.description || "Unknown");
    return { ok: false, reason: "telegram" };
  }
  return { ok: true };
}

async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    let size = 0;
    req.on("data", chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("BODY_TOO_LARGE"), { code: "BODY_TOO_LARGE" }));
        req.destroy();
        return;
      }
      body += chunk.toString("utf8");
    });
    req.on("end", () => {
      try { resolve(body ? JSON.parse(body) : {}); }
      catch { reject(Object.assign(new Error("INVALID_JSON"), { code: "INVALID_JSON" })); }
    });
    req.on("error", reject);
  });
}

async function handleLead(req, res) {
  if (!allowedByRateLimit(req)) return json(res, 429, { ok: false, error: "Слишком много заявок. Попробуйте немного позже." });

  let data;
  try { data = await readJsonBody(req); }
  catch (error) {
    if (error.code === "BODY_TOO_LARGE") return json(res, 413, { ok: false, error: "Заявка слишком большая." });
    return json(res, 400, { ok: false, error: "Некорректный формат заявки." });
  }

  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) return json(res, 503, { ok: false, error: "Форма ещё не подключена к Telegram. Попробуйте позже." });

  if (clean(data.website, 200)) return json(res, 200, { ok: true });

  const name = clean(data.name, 120) || "Не указано";
  const contact = clean(data.contact, 200);
  const service = clean(data.service, 250) || "Обсудить проект";
  const task = clean(data.task, 2500) || "Уточнить при первом контакте";
  if (contact.length < 3) return json(res, 400, { ok: false, error: "Укажите Telegram, WhatsApp или email для ответа." });

  const business = clean(data.business, 200) || "—";
  const budget = clean(data.budget, 120) || "—";
  const start = clean(data.start, 120) || "—";
  const reply = clean(data.reply, 80) || "—";

  const message = [
    "<b>Новая заявка — AM Projects</b>", "",
    `<b>Имя:</b> ${escapeHtml(name)}`,
    `<b>Контакт:</b> ${escapeHtml(contact)}`,
    `<b>Бизнес / проект:</b> ${escapeHtml(business)}`,
    `<b>Услуга:</b> ${escapeHtml(service)}`,
    `<b>Бюджет:</b> ${escapeHtml(budget)}`,
    `<b>Старт:</b> ${escapeHtml(start)}`,
    `<b>Предпочтительный ответ:</b> ${escapeHtml(reply)}`,
    "", "<b>Задача:</b>", escapeHtml(task)
  ].join("\n").slice(0, 4000);

  try {
    const result = await sendTelegram(message);
    if (!result.ok) return json(res, 502, { ok: false, error: "Не удалось доставить заявку. Попробуйте ещё раз." });
    return json(res, 200, { ok: true });
  } catch (error) {
    console.error("Telegram request failed:", error.message);
    return json(res, 502, { ok: false, error: "Не удалось связаться с Telegram. Попробуйте ещё раз." });
  }
}

async function handleReview(req, res) {
  if (!allowedByRateLimit(req)) return json(res, 429, { ok:false, error:'Слишком много отправок. Попробуйте позже.' });
  let data;
  try { data = await readJsonBody(req); }
  catch { return json(res, 400, { ok:false, error:'Не удалось прочитать отзыв.' }); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return json(res,400,{ok:false,error:'Некорректный формат отзыва.'});
  if (clean(data.website,200)) return json(res,200,{ok:true});
  const validString=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.length<=max;
  if (!validString(data.name,2,80)||!validString(data.text,10,2000)||!Number.isInteger(data.rating)||data.rating<1||data.rating>5||data.consent!==true)
    return json(res,400,{ok:false,error:'Укажите имя, оценку от 1 до 5, отзыв от 10 символов и согласие на публикацию.'});
  if ((data.contact!==undefined&&!validString(data.contact,0,200))||(data.project!==undefined&&!validString(data.project,0,120)))
    return json(res,400,{ok:false,error:'Проверьте длину полей контакта и проекта.'});
  const secret=process.env.AM_REVIEWS_SECRET;
  if(!secret)return json(res,503,{ok:false,error:'Отправка временно недоступна. Попробуйте позже.'});
  const review={name:data.name.trim(),text:data.text.trim(),rating:data.rating,project:(data.project||'').trim(),contact:(data.contact||'').trim(),consent:true};
  review.submissionId=crypto.createHmac('sha256',secret).update(JSON.stringify(review)).digest('hex');
  try {
    const response=await fetch(REVIEWS_URL,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${secret}`},body:JSON.stringify(review),signal:AbortSignal.timeout(12000)});
    const result=await response.json().catch(()=>null);
    if(!response.ok||!result?.ok)return json(res,502,{ok:false,error:'Не удалось отправить отзыв. Попробуйте ещё раз.'});
    return json(res,200,{ok:true});
  }catch{return json(res,502,{ok:false,error:'Не удалось отправить отзыв. Попробуйте ещё раз.'});}
}

async function listReviews(req,res){
  try {
    const response=await fetch(REVIEWS_URL,{signal:AbortSignal.timeout(8000)});
    const data=await response.json();
    if(!response.ok||!Array.isArray(data.reviews))throw new Error('Unavailable');
    const reviews=data.reviews.filter(r=>r.published===true).map(r=>({id:r.id,name:r.name,text:r.text,rating:r.rating,project:r.project,published:true}));
    return json(res,200,{reviews});
  }catch{return json(res,503,{error:'Отзывы временно недоступны.'});}
}

// --- Online payment -------------------------------------------------------------------------
function siteOrigin(req) {
  if (process.env.SITE_ORIGIN) return process.env.SITE_ORIGIN.replace(/\/$/, "");
  const host = String(req.headers.host || "").toLowerCase();
  if (!host || REDIRECT_HOSTS.has(host.replace(/:\d+$/, ""))) return CANONICAL_ORIGIN;
  const proto = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? "http" : "https";
  return `${proto}://${host}`;
}

async function stripeRequest(method, endpoint, params) {
  const key = process.env.STRIPE_SECRET_KEY;
  const response = await fetch(`${STRIPE_API}${endpoint}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": "2024-06-20" },
    body: params ? new URLSearchParams(params).toString() : undefined,
    signal: AbortSignal.timeout(15000)
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    console.error("Stripe API error:", response.status, data?.error?.message || "Unknown");
    throw new Error(data?.error?.message || "Stripe error");
  }
  return data;
}

function formatAmount(amount, currency) {
  const value = (Number(amount || 0) / 100).toLocaleString("ru-RU", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return String(currency || "eur").toLowerCase() === "eur" ? `€${value}` : `${value} ${String(currency).toUpperCase()}`;
}

// The visitor picks a service with a fixed price; Stripe hosts the payment page and collects the contact details.
async function handleCheckout(req, res) {
  if (!allowedByRateLimit(req, "checkout", 10)) return json(res, 429, { ok: false, error: "Слишком много попыток. Попробуйте немного позже." });
  let data;
  try { data = await readJsonBody(req); }
  catch { return json(res, 400, { ok: false, error: "Некорректный запрос." }); }
  const key = clean(data?.service, 40);
  const item = CATALOG[key];
  if (!item) return json(res, 400, { ok: false, error: "Эта услуга оплачивается после обсуждения — оставьте заявку." });
  if (!process.env.STRIPE_SECRET_KEY) return json(res, 503, { ok: false, error: "Онлайн-оплата пока не подключена." });

  const origin = siteOrigin(req);
  const params = {
    mode: "payment",
    locale: "ru",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(item.amount),
    "line_items[0][price_data][product_data][name]": item.name,
    "line_items[0][price_data][product_data][description]": item.detail,
    "custom_fields[0][key]": "contact",
    "custom_fields[0][label][type]": "custom",
    "custom_fields[0][label][custom]": "Telegram или WhatsApp для связи",
    "custom_fields[0][type]": "text",
    "custom_fields[0][optional]": "true",
    "custom_fields[0][text][maximum_length]": "120",
    "custom_fields[1][key]": "task",
    "custom_fields[1][label][type]": "custom",
    "custom_fields[1][label][custom]": "Коротко о задаче (по желанию)",
    "custom_fields[1][type]": "text",
    "custom_fields[1][optional]": "true",
    "custom_fields[1][text][maximum_length]": "255",
    "phone_number_collection[enabled]": "true",
    "metadata[service]": key,
    "metadata[source]": "iamalexmair.com",
    success_url: `${origin}/thanks?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/#service-${key}`
  };
  try {
    const session = await stripeRequest("POST", "/checkout/sessions", params);
    if (!session.url) throw new Error("No checkout url");
    return json(res, 200, { ok: true, url: session.url });
  } catch {
    return json(res, 502, { ok: false, error: "Не удалось открыть страницу оплаты." });
  }
}

function describeSession(session) {
  const item = CATALOG[session.metadata?.service];
  const fields = Object.fromEntries((session.custom_fields || []).map(f => [f.key, f.text?.value || f.dropdown?.value || f.numeric?.value || ""]));
  return {
    service: item?.name || session.line_items?.data?.[0]?.description || "Услуга",
    amount: formatAmount(session.amount_total, session.currency),
    paid: session.payment_status === "paid",
    name: session.customer_details?.name || "",
    email: session.customer_details?.email || "",
    phone: session.customer_details?.phone || "",
    contact: fields.contact || "",
    task: fields.task || ""
  };
}

// Sends one Telegram message per paid session, whichever path (webhook or thanks page) sees it first.
async function notifyPayment(session) {
  if (!session?.id || notifiedSessions.has(session.id)) return;
  const info = describeSession(session);
  if (!info.paid) return;
  notifiedSessions.add(session.id);
  if (notifiedSessions.size > 2000) notifiedSessions.delete(notifiedSessions.values().next().value);
  const message = [
    "<b>Оплата получена — AM Projects</b>", "",
    `<b>Услуга:</b> ${escapeHtml(info.service)}`,
    `<b>Сумма:</b> ${escapeHtml(info.amount)}`,
    `<b>Имя:</b> ${escapeHtml(info.name || "—")}`,
    `<b>Email:</b> ${escapeHtml(info.email || "—")}`,
    `<b>Телефон:</b> ${escapeHtml(info.phone || "—")}`,
    `<b>Telegram / WhatsApp:</b> ${escapeHtml(info.contact || "—")}`,
    "", "<b>Задача:</b>", escapeHtml(info.task || "Уточнить при первом контакте"),
    "", `<i>Stripe: ${escapeHtml(session.id)}</i>`
  ].join("\n");
  const result = await sendTelegram(message).catch(error => ({ ok: false, reason: error.message }));
  if (!result.ok) { notifiedSessions.delete(session.id); console.error("Payment notification not delivered:", result.reason); }
}

// The thanks page asks whether its session is paid; this also covers deployments without a webhook.
async function handleCheckoutConfirm(req, res, url) {
  if (!allowedByRateLimit(req, "confirm", 30)) return json(res, 429, { ok: false, error: "Слишком много запросов." });
  const id = clean(url.searchParams.get("session_id"), 120);
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) return json(res, 400, { ok: false, error: "Некорректный идентификатор оплаты." });
  if (!process.env.STRIPE_SECRET_KEY) return json(res, 503, { ok: false, error: "Онлайн-оплата не подключена." });
  try {
    const session = await stripeRequest("GET", `/checkout/sessions/${id}`);
    const info = describeSession(session);
    if (info.paid) await notifyPayment(session);
    return json(res, 200, { ok: true, paid: info.paid, status: session.payment_status, service: info.service, amount: info.amount, email: info.email });
  } catch {
    return json(res, 502, { ok: false, error: "Не удалось проверить оплату." });
  }
}

function verifyStripeSignature(header, payload, secret, toleranceSeconds = 300) {
  const parts = Object.fromEntries(String(header || "").split(",").map(p => p.split("=")).filter(p => p.length === 2));
  const timestamp = Number(parts.t);
  if (!timestamp || !parts.v1) return false;
  if (Math.abs(Date.now() / 1000 - timestamp) > toleranceSeconds) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${timestamp}.`).update(payload).digest("hex");
  const given = Buffer.from(parts.v1, "hex");
  const want = Buffer.from(expected, "hex");
  return given.length === want.length && crypto.timingSafeEqual(given, want);
}

async function handleStripeWebhook(req, res) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return json(res, 503, { ok: false, error: "Webhook is not configured." });
  let raw;
  try { raw = await readRawBody(req); }
  catch { return json(res, 400, { ok: false }); }
  if (!verifyStripeSignature(req.headers["stripe-signature"], raw, secret)) return json(res, 400, { ok: false, error: "Invalid signature." });
  let event;
  try { event = JSON.parse(raw.toString("utf8")); }
  catch { return json(res, 400, { ok: false }); }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    await notifyPayment(event.data?.object).catch(error => console.error("Webhook handling failed:", error.message));
  }
  return json(res, 200, { received: true });
}

function serveStatic(req, res) {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname); }
  catch { res.writeHead(400); return res.end("Bad Request"); }

  if (pathname === "/") pathname = "/index.html";
  if (pathname === "/thanks") pathname = "/thanks.html";
  const normalized = path.normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  const candidate = path.join(PUBLIC_DIR, normalized);
  if (!candidate.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end("Forbidden"); }

  fs.stat(candidate, (err, stat) => {
    let filePath = candidate;
    if (err || !stat.isFile()) filePath = path.join(PUBLIC_DIR, "index.html");

    fs.readFile(filePath, (readErr, rawContent) => {
      if (readErr) { res.writeHead(500); return res.end("Internal Server Error"); }
      const ext = path.extname(filePath).toLowerCase();
      const types = {
        ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
        ".js": "application/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
        ".otf": "font/otf", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon"
      };
      const content = rawContent;
      res.writeHead(200, {
        "Content-Type": types[ext] || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Cache-Control": ext === ".html" ? "no-store" : "public, max-age=300"
      });
      if (req.method === "HEAD") return res.end();
      res.end(content);
    });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (req.method === "GET" && url.pathname === "/health") return json(res, 200, { ok: true, service: "amprojects-leads" });
  const host = String(req.headers.host || "").toLowerCase().replace(/:\d+$/, "");
  if ((req.method === "GET" || req.method === "HEAD") && REDIRECT_HOSTS.has(host)) {
    res.writeHead(301, { Location: CANONICAL_ORIGIN + req.url, "Cache-Control": "no-cache" });
    return res.end();
  }
  if (req.method === "GET" && url.pathname === "/api/reviews") return listReviews(req,res);
  if (req.method === "POST" && url.pathname === "/api/review") return handleReview(req, res);
  if (req.method === "POST" && url.pathname === "/api/lead") return handleLead(req, res);
  if (req.method === "POST" && url.pathname === "/api/checkout") return handleCheckout(req, res);
  if (req.method === "GET" && url.pathname === "/api/checkout/confirm") return handleCheckoutConfirm(req, res, url);
  if (req.method === "POST" && url.pathname === "/api/stripe/webhook") return handleStripeWebhook(req, res);
  if (req.method === "GET" || req.method === "HEAD") return serveStatic(req, res);
  return json(res, 405, { ok: false, error: "Method not allowed." });
});

server.listen(PORT, "0.0.0.0", () => console.log(`AM Projects listening on port ${PORT}`));
