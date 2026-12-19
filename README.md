# AM Projects — Railway ready

## Included
- Responsive AM Projects website
- Founder portrait integrated in hero and About section
- AM Projects logo assets
- `/health` endpoint for Railway
- `POST /api/lead` backend
- Online payment: `POST /api/checkout` (Mollie payment + hosted checkout), `GET /api/checkout/confirm`, `POST /api/mollie/webhook`, `/thanks` page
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

## Online payment (Mollie)
Services with a fixed price (`payable: true` in `public/site-data.js`) have an "Оплатить" button. The visitor leaves a
contact in a short form, the server creates a Mollie payment and sends the visitor to Mollie's hosted checkout (cards,
iDEAL and whatever else is enabled in the Mollie dashboard). After payment the visitor lands on `/thanks`. A Telegram
message with the service, amount, name, contact and task is sent once per paid payment — from the Mollie webhook or
from the thanks page, whichever comes first.

Variables:

- `MOLLIE_API_KEY` — live or test key from the Mollie dashboard. Without it the buttons quietly fall back to the lead form.
- `SITE_ORIGIN` — optional, overrides the return and webhook addresses (defaults to the request host).

Prices that are charged live in `CATALOG` in `server.js`; prices shown on the site live in `public/site-data.js`.
Change both when a price changes. Mollie needs no webhook secret: the webhook only carries a payment id, and the
server reads the payment back from the Mollie API before notifying.

## Site content
- Services, groups, taglines and the "С чем работаю" tool logos are data in `public/site-data.js`.
- Tool logos are Simple Icons (CC0) in `public/assets/tools/`.

## Tests
`npm test` runs the review API and payment flow tests. Nothing external is called.

## Commands
Railway can use the included `railway.toml`.
Start command: `npm start`
Healthcheck: `/health`
