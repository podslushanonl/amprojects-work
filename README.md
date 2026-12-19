# AM Projects — Railway ready

## Included
- Responsive AM Projects website
- Founder portrait integrated in hero and About section
- AM Projects logo assets
- `/health` endpoint for Railway
- `POST /api/lead` backend
- Online payment: `POST /api/checkout` (Stripe Checkout), `GET /api/checkout/confirm`, `POST /api/stripe/webhook`, `/thanks` page
- Telegram Bot API delivery
- Server-side validation, honeypot and basic rate limiting

## Railway variables
The service needs:

- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_ID`

If this service is created inside the existing Railway project that contains the `worker` service,
the variables can be set without exposing secret values:

- `TELEGRAM_BOT_TOKEN=${{worker.BOT_TOKEN}}`
- `TELEGRAM_CHAT_ID=${{worker.CRM_TELEGRAM_CHAT_ID}}`

Only use those references if AM Projects leads should go through the same Telegram bot/chat.

## Online payment (Stripe)
Services with a fixed price (consultation, Google Maps, booking page, first month of the digital manager) have an
"Оплатить" button. The server creates a Stripe Checkout session, Stripe hosts the payment page, and after payment the
visitor lands on `/thanks`. A Telegram message with the service, amount and the client's contacts is sent once per paid
session — from the webhook or from the thanks page, whichever comes first.

Variables:

- `STRIPE_SECRET_KEY` — without it the buttons quietly fall back to the lead form.
- `STRIPE_WEBHOOK_SECRET` — signing secret of the webhook endpoint `/api/stripe/webhook` (events `checkout.session.completed`,
  `checkout.session.async_payment_succeeded`). Optional: the thanks page also confirms payments.
- `SITE_ORIGIN` — optional, overrides the return address used in success/cancel URLs.

Prices that are charged live in `CATALOG` in `server.js`; prices shown on the site live in `public/site-data.js`
(`price`, `payable`). Change both when a price changes. Payment methods (cards, iDEAL, etc.) are chosen in the Stripe dashboard.

## Site content
- Services, groups, taglines and the "С чем работаю" tool logos are data in `public/site-data.js`.
- Tool logos are Simple Icons (CC0) in `public/assets/tools/`.

## Tests
`npm test` runs the review API and payment flow tests. Nothing external is called.

## Commands
Railway can use the included `railway.toml`.
Start command: `npm start`
Healthcheck: `/health`
