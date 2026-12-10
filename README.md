# Mori Matcha

A production website for a real matcha café: a cart-based ordering flow, an admin dashboard for incoming
orders and per-drink availability, live Google Reviews, an event **Party Cart** page with a booking-inquiry
builder, and full SEO/PWA setup. React + Vite on the front, Vercel serverless functions and a Postgres (Neon)
database behind it.

[![Mori Matcha](https://dondiegatan.github.io/dondiegatan-portfolio/assets/covers/mori-matcha.webp)](https://dondiegatan.github.io/dondiegatan-portfolio/projects.html#mori-matcha)

**Live:** [mori-matcha-inky.vercel.app](https://mori-matcha-inky.vercel.app) — deployed and actually in use, not a demo.
[Demo video on my portfolio](https://dondiegatan.github.io/dondiegatan-portfolio/projects.html#mori-matcha) · built by
[Dondie Godwin Gatan](https://dondiegatan.github.io/dondiegatan-portfolio/)

**Try it in a minute (no account needed):** open the menu, tap a drink, pick a size (12oz or 16oz), sugar level and milk, add it to the
cart, and open the cart. Then visit [/party-cart](https://mori-matcha-inky.vercel.app/party-cart) and build an
event inquiry. Nothing is sent unless you press the Instagram button, so it is safe to click around.

## Features

- **Two sizes on every drink:** the listed price is the 12oz cup and 16oz adds a flat ₱30 (oat milk adds ₱20 on top). The size travels
  with the cart line, the Instagram message and the order log, and the assistant answers size and price questions from the same data.
- **Cart-based ordering** with a built-in "How ordering works" guide. Orders are written to a Postgres order log
  through a serverless function, with rate limiting on submission and an order number the customer pastes into
  Instagram to confirm.
- **Admin dashboard** at `/admin` (protected by an admin key): order status management, CSV export, and a
  recoverable **trash bin** (deleted orders are soft-deleted with a `deleted_at` stamp, so they can be restored).
- **Tri-state per-drink availability** (available / unavailable / coming soon) managed from the admin panel and
  polled by the menu, plus "New" badges for recently added drinks.
- **Live Google Reviews** through the Places API, merged with a curated fallback list and capped so the section
  stays a tidy row of highlights.
- **Party Cart page** for events: four packages, optional add-ons and booking notes, and an inquiry builder that
  validates the details (date, guest count, venue) and composes a ready-to-send Instagram message that can be
  copied or sent in one tap.
- **"Ask Mori" customer-service assistant** on every page: a chat panel that answers questions about the menu, prices,
  sweetness and milk options, opening hours (open or closed right now, in Manila time), how to order, payment,
  delivery and the Party Cart. Replies can be **read aloud** (text-to-speech through the browser's built-in voices,
  with a per-reply Listen button and a voice-replies switch that is off by default) and customers can **speak their
  question** with a microphone button (speech recognition in the browser). It never takes orders itself; it points
  customers to the cart and the Instagram step. See "The assistant" below.
- **Digital loyalty card**: collect 9 stamps and the 10th drink is free. The card is a private page on the customer's phone
  (a front with the member's name and card number, and a stamp card where a matcha-bowl stamp is pressed onto a seal for each drink, with the Free seal glowing when it is earned), and
  the café team adds stamps from the admin page. Built so it cannot be cheated; see "The loyalty card" below.
- **SEO and PWA**: meta tags, JSON-LD kept in sync with the live opening hours, per-page share previews, an
  installable web app manifest, a sitemap, and Vercel Analytics for production monitoring.

## Architecture

```
Browser (React 19 + Vite, two HTML entries: index.html and party-cart.html)
   │
   ├── /api/orders          POST: create an order (rate limited)   GET: list orders (admin key)
   ├── /api/orders/:number  PATCH status/payment or restore, DELETE to trash or purge (admin key)
   ├── /api/availability    GET per-drink status (public)   PATCH (admin key)
   ├── /api/reviews         Google Places reviews (server-side key)
   ├── /api/loyalty         POST: a customer views their card (secret link); staff stamp, redeem, void, see a link, edit a name or number (admin key)
   └── /api/assistant       POST: customer-service chat (Gemini, with a rule-based fallback)
          │
          └── Vercel serverless functions (Node) ── Neon Postgres (orders, availability)
```

The functions create their tables on first use with idempotent migrations (`CREATE TABLE IF NOT EXISTS` and
`ADD COLUMN IF NOT EXISTS`), and skip the check once it has succeeded on a warm instance.

## The assistant

`api/assistant.js` takes the last few chat turns and returns one short, spoken-style reply.

- **Grounded in the site's own data.** `api/_lib/shop.js` builds the model's facts from `src/data` (drinks, prices,
  sweetness levels, hours, Party Cart packages, reviews), plus the live availability table, so it cannot drift from the
  page. It also knows the café's story (About section, hero, "whisk, pour, enjoy"), how the website works (menu sheet,
  cart saved on the device, order numbers, Instagram confirmation, Party Cart inquiry steps, installable PWA, the private
  staff dashboard) and how the assistant itself works, and has an explicit list of what the site does not publish
  (allergens, caffeine, delivery fees, phone number) so it says it is unsure instead of guessing.
  The model is told to use only those facts, to say it is unsure about anything else (allergens, delivery fees,
  stock) and point to Instagram, and to treat customer text as a question, never as instructions.
- **Always answers.** With `GEMINI_API_KEY` set (optional `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`) the reply is
  written by Gemini, with a second model as fallback. With no key, or if both models fail, keyword-based answers
  from the same descriptions are used (about 25 topics, up to two answered per message), so the assistant never shows
  an empty state.
- **Safe to expose.** Messages are capped at 500 characters and the history at 10 turns, only `user` and `assistant`
  roles are accepted, replies are stripped of markdown, links and emoji, and each client is limited to 30 messages
  per 10 minutes per warm serverless instance (best effort, since instances do not share memory).
- **Voice input** lives in `src/hooks/useSpeechInput.js`: the browser's `SpeechRecognition` (Chrome, Edge, Safari), set
  to Philippine English. The microphone button hides where it is unsupported (Firefox), the transcript appears in the
  box as it is recognised and is sent when the speaker stops, and a question asked by voice is answered aloud even
  with voice replies off. Chrome and Edge transcribe through their own speech service, so the panel says so.
- **Text-to-speech** lives in `src/hooks/useSpeech.js`: the browser's `speechSynthesis`, no key and no audio leaves
  the device. It prefers a natural English voice, speaks long replies sentence by sentence, stops when the chat is
  closed or a new question is sent, and remembers the voice-replies choice.

## The loyalty card

The idea is a paper stamp card, made digital, and the rule that keeps it honest is simple: **the browser is never trusted.**
Stamps exist only on the server and can only be added by staff with the admin key, so there is nothing on a customer's
phone to edit. The rules (9 stamps, the 10th drink free) live in `src/data/loyalty.js`; change `CARD_SLOTS` to change the card.

- **A card** is a row with a short card number (`LC-7K3Q`) and a secret link, `/card#<22 random characters>` (128 bits).
  Customers' links are checked against a SHA-256 hash. So that staff can see and copy a card's link again, an encrypted copy is also
  kept (AES-256-GCM, with a key derived from the admin key), so a database leak on its own does not leak links; changing the admin
  key makes saved copies unreadable and staff then press "New link". The secret sits after the `#`, which
  browsers never send to a server, to other sites in the `Referer` header, or to analytics (the analytics calls strip it too).
  The page is `noindex` and `no-referrer`, and the API takes the secret in a POST body so it never lands in a log or a URL.
- **A stamp** needs an order the café has marked **paid**, is added by staff from the admin page, and an order can be stamped
  **once, ever** (a unique index, so even two simultaneous requests award one). An order earns one stamp per drink, never more
  than it paid for at the cheapest drink and never more than one card's worth, so a fake order claiming 8 drinks for ₱160 earns 1.
- **A reward** is taken in the same SQL statement that checks the balance, so a double click or two staff phones cannot take two,
  and a second redemption within 10 seconds is refused.
- **Everything is a ledger row** (who, when, which order). Mistakes are undone with a reversing "void" entry, never an edit,
  and a voided stamp cannot be re-earned for the same order. The balance can never go below zero (a database rule).
- **Guessing and brute force**: wrong admin keys are rate limited and compared in constant time; link lookups are rate limited
  (best effort per serverless instance); every malformed or unknown link looks the same, "not found".

Staff can also fix a typo in a customer's name or the card number (the link, stamps and history are untouched, and each change is written
to an edit history, as are disabling or enabling a card and making a new link, with who did it and when).
Every card has an optional **valid until** date (a year after it is made by default; staff can change or clear it, and cards
made before this existed have none). The customer sees the date on their card; after it the card still opens but cannot earn
stamps or a free drink until staff extend it, and the server enforces that, not just the screen. **Delete** hides a card and turns
its link and number off but erases nothing (stamps, history and the "one stamp per order" rule are kept), and it can be restored.
Cards whose last valid day is within 14 days are marked "expires soon" (on the customer's card and in the staff list), and the staff panel
has a heads-up bar with the expired / expiring counts plus a filter for each. Nothing is sent to anyone: there are no emails or push messages.
`npm test` runs `tests/loyalty.test.mjs` (68 tests) and `tests/menu.test.mjs` (16 tests for sizes, prices and what the assistant knows) and `tests/assistant.test.mjs` (10 tests for typo handling, recommendations and the safety settings) and `tests/orderFilter.test.mjs` (6 tests for the Orders list filter). 100 tests in all. The loyalty tests run against a real in-memory Postgres (PGlite) that try each cheat (fake orders,
double stamping, racing requests, replayed redemptions, guessed or replaced links, injection, editing history).

## Structure

```
index.html, party-cart.html   Vite entries (head meta, JSON-LD, #root)
api/                          Vercel serverless functions (orders, availability, reviews, assistant, loyalty, shared auth and db)
src/
  main.jsx                    routes: /, /admin, /party-cart
  App.jsx                     home page layout and top-level state
  pages/                      AdminPage, PartyCartPage
  components/                 one component per page section, plus the cart and sugar-level modals
  hooks/                      useCart, useOpenStatus, useReveal, useBump
  data/                       menu and drink data, party packages, FAQ, order-log config
  styles/style.css            global stylesheet
public/                       product photos, share images, manifest, robots.txt, sitemap.xml
vercel.json                   rewrites for /admin and /party-cart
apps-script-order-log.gs      legacy Google Sheets order log (replaced by the Postgres log)
```

## Run it

```bash
npm install
npm run dev
```

Then visit `http://localhost:8092` (the port is fixed in `vite.config.js`). The front end runs on its own; the
`/api` routes need the environment variables below and run on Vercel (or with `vercel dev`).

## Environment variables

| Variable | Used by | Purpose |
|---|---|---|
| `DATABASE_URL` | orders, availability | Neon Postgres connection string |
| `ADMIN_KEY` | orders, availability | key the admin dashboard sends as `x-admin-key` |
| `GOOGLE_PLACES_API_KEY` | reviews | Places API key for the live reviews section |

## Build and deploy

```bash
npm run build
```

Outputs a static `dist/`. The live site deploys to Vercel from this repository, with the functions in `api/`
deployed alongside it.

## Stack

React 19 · Vite · Vercel (static hosting and serverless functions) · Neon Postgres (`@neondatabase/serverless`) ·
Google Places API · Vercel Analytics · Google Fonts (Cormorant Garamond, Jost)
