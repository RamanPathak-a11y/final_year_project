# Food Label Scanner

**Photograph an Indian packaged food's nutrition table and ingredient list, check the text, and get a Green / Yellow / Red verdict based on FSSAI regulations, with the reason for every flag.**

A BTech final-year project. Mobile-first web app: open it in a phone browser, take two photos, and read the verdict. Nothing to install.

![Landing page](docs/screenshots/01-landing.jpg)

> **Informational only.** The verdict is worked out from FSSAI regulations as captured in this project's datasets. The datasets are not the full regulation, some cut-offs are provisional, and text read from photos can be wrong. Not medical, nutritional or legal advice.

---

## Contents

- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [How the verdict is made](#how-the-verdict-is-made)
- [Privacy](#privacy)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Run it locally](#run-it-locally)
- [Configuration](#configuration)
- [Tests](#tests)
- [API reference](#api-reference)
- [Data sources and licences](#data-sources-and-licences)
- [Known limitations](#known-limitations)
- [Project status and roadmap](#project-status-and-roadmap)

---

## What it does

1. **Two photos, read on your phone.** One for the nutrition table, one for the ingredient list. Each is read in the browser with [Tesseract](https://github.com/naptha/tesseract.js); photos are not uploaded. Each card works on its own, and you can always type or paste the text instead.
2. **A confidence check on every read.** If a photo reads poorly, the app offers a better read with Google Gemini, but **only after you agree**, for that one photo. Gemini only copies the text; it never decides anything.
3. **You check the text.** Nothing is analysed until you've seen and corrected the ingredient list and the nutrition values and picked the product type.
4. **A three-part verdict.** Nutrition, additives and ingredients each get a colour; the overall verdict is the worst of the three, and every flag shows the rule behind it.
5. **Reference values for every nutrient.** Each row shows the provisional "High" cut-off for that product type, the FSSAI daily reference and the share of it. For added sugar the app shows both the FSSAI 50 g reference and the ICMR-NIN 2024 guidance. Every number comes from the dataset files, never from UI code.
6. **Processed ingredients identified.** Ingredients missing from the curated list (for example whey protein isolate or hydrolysed corn protein) are identified through an Open Food Facts snapshot, and additives printed by name only (for example "monosodium glutamate") get their INS code from it. Open Food Facts only identifies; the colour still comes from the FSSAI data.
7. **Optional account.** Sign up to keep a history of your scans (the text and verdict only; photos are never saved). You can always scan without an account.

---

## Screenshots

| Photos | Check | Verdict |
|---|---|---|
| ![Step 1: photos](docs/screenshots/02-scan-photos.jpg) | ![Step 2: check the text](docs/screenshots/03-check.jpg) | ![Step 3: verdict](docs/screenshots/04-result-verdict.jpg) |

| Nutrition rows | Additives | Your scans |
|---|---|---|
| ![Nutrition with reference values](docs/screenshots/05-result-nutrition.jpg) | ![Additives grouped by function](docs/screenshots/06-result-additives.jpg) | ![Saved scan history](docs/screenshots/09-history.jpg) |

| Sign in | Create account |
|---|---|
| ![Sign in](docs/screenshots/07-sign-in.jpg) | ![Create account](docs/screenshots/08-register.jpg) |

The example throughout is a real instant-noodles label (test A in the engine's test suite): **Red**, because it is high in both saturated fat and sodium and palm oil is among the first three ingredients.

The design (dark theme, one green accent, and Gobi the cabbage mascot) comes from the design handoff in Claude Design.

---

## How the verdict is made

The decision engine is a dependency-free Node module, [`server/classifier/classify.js`](server/classifier/classify.js), working from nine JSON datasets in [`server/classifier/datasets/`](server/classifier/datasets). AI never decides the colour.

| Layer | Rule |
|---|---|
| **Nutrition** | Red if **2 or more** of added sugar, saturated fat and sodium are "High" for the product type; yellow if one is. Trans fat above 2% of total fat is a separate hard red flag. **Energy never changes the colour.** Cut-offs are per 100 g (per 100 ml for drinks). |
| **Additives** | Each INS code or name is matched to the FSSAI additive tables, then to the limit row for the product's FSSAI category, including carry-over from components. Colours are a closed list (regulation 3.1.2), so an unlisted synthetic colour is prohibited. Other classes are not closed lists, so "no row in the dataset" is **never reported as a ban**. |
| **Ingredients** | Dictionary match with top-3 weighting: a high-concern ingredient in the first three is red, later it is yellow. Sub-ingredients of a compound ingredient never count as top 3. |
| **Processing** | A separate badge from distinct processing markers (5 or more = ultra-processed). It is shown on its own and does not set the colour. |
| **Open Food Facts fallback** | Order: `ingredients.json` first, then the Open Food Facts snapshot, then "unclassified". An identified item gets the status `identified_off` and **no colour**; it stops counting as unclassified. It can raise the processing badge only through `off_processing_map.json`, and only after the project owner has approved that map. |
| **Overall** | The worst of the three layers, with the reasons listed worst first. |

Additive statuses keep the engine's own vocabulary: `permitted`, `permitted_via_carry_over`, `permitted_with_conditions`, `permitted_general_regulation`, `listed_in_related_category`, `no_row_for_category`, `identified_unverified`, `unrecognized`, `not_permitted_in_category`, `prohibited`, `not_permitted`. The result screen explains the three yellow ones that people often mistake for bans.

Every result also shows the engine's **confidence** block (whether cut-offs are verified, how many additives could not be verified, how many ingredients are unclassified).

---

## Privacy

- **Photos stay on your phone.** Text is read in the browser. A photo goes to our server, and from there to Google Gemini, **only** when you press "Send this photo" in the consent prompt, and only that one photo.
- The server keeps such a photo **in memory for that request only**. It is never written to disk, never logged and never stored. Logs record only the kind of read, the size, the time taken and success or failure.
- On Gemini's free tier, Google's terms allow Google to use what is sent to improve its products. The consent prompt says so before anything is sent.
- **Accounts** store your name, email and a scrypt hash of your password (never the password). Sessions use a signed, httpOnly, SameSite=Lax cookie.
- **Saved scans** contain the product type, ingredient text, nutrition numbers and verdict. **Never a photo.** You can delete any scan.
- No adverts, analytics or third-party trackers. Fonts and OCR files are served from the app itself.

The full text is on the in-app [Privacy](client/src/pages/Legal.jsx) page.

---

## Tech stack

| Part | Technology |
|---|---|
| Client | React 19, Vite, React Router, plain CSS (dark Gobi theme), self-hosted Bricolage Grotesque, Geist and Geist Mono |
| OCR | tesseract.js v7 in a web worker, with the worker, WebAssembly cores and English data self-hosted under `/tessdata` |
| Server | Node 20+, Express 5, helmet, express-rate-limit, multer (memory storage) |
| Fallback reader | Google Gemini via the official `@google/genai` SDK, structured JSON output, schema-validated in code |
| Accounts | scrypt password hashes, JWT session cookie, MongoDB (Atlas) via mongoose, in-memory store for development and tests |
| Tests | `node:test` + supertest (server), Vitest + Testing Library (client), the engine's own regression suite |

No Python anywhere in the project.

---

## Project structure

```
.
├── CLAUDE.md                 build plan (phases, rules, acceptance criteria)
├── HANDOFF.md                locked design decisions and corrections for the engine
├── .env.example              every environment variable, documented
├── tools/
│   └── build_off_index.js    builds the Open Food Facts snapshot (run by hand: npm run build:off)
├── docs/
│   ├── ocr-results.md        log for tuning OCR thresholds against real photos
│   └── screenshots/
├── server/
│   ├── index.js              Express app: API, security headers, sessions, static client in production
│   ├── validate.js           input validation for /api/analyze
│   ├── routes/               analyze, meta, extract (Gemini), auth, scans
│   ├── lib/
│   │   ├── engine.js         loads datasets and builds the index once at startup
│   │   ├── gemini.js         prompts, response schemas, validation, daily cap, timeout, retry
│   │   ├── imageGuard.js     size, mime and magic-byte checks
│   │   ├── auth/             password hashing, session cookies
│   │   └── store/            account store: MongoDB and in-memory
│   ├── classifier/           decision engine, 9 FSSAI datasets + Open Food Facts snapshot, regression suite
│   ├── scripts/gemini-smoke.js   manual check against the real Gemini API
│   └── test/                 API, extract and auth tests
└── client/
    ├── scripts/copy-ocr-assets.mjs   copies OCR files into public/tessdata before dev and build
    └── src/
        ├── pages/            Landing, Login, Register, Scan, History, Legal, NotFound
        ├── components/       PhotoCard, ReviewForm, VerdictBanner, Nutrition/Additives/IngredientsSection,
        │                     ConfidenceNote, ConsentDialog, Gobi, AppIcon, AppHeader, ...
        ├── config/ocrThresholds.js   every OCR confidence cut-off in one place
        └── lib/              ocr, confidence, normalizeIngredients, parseNutrition, nutritionRows,
                              geminiText, api, auth
```

---

## Run it locally

You need **Node.js 20 or newer**.

```bash
git clone https://github.com/RamanPathak-a11y/food-label-scanner.git
cd food-label-scanner

npm --prefix server install
npm --prefix client install

cp .env.example .env          # optional: add a Gemini key or a MongoDB URI
```

Start the API and the client in two terminals:

```bash
npm --prefix server run dev   # API on http://localhost:5000
npm --prefix client run dev   # app on http://localhost:5173 (proxies /api to the server)
```

Open http://localhost:5173. Without a `MONGODB_URI`, accounts are kept in memory and vanish when the server restarts. Without a Gemini key, the app works as normal and simply doesn't offer a Gemini read.

**Production build** (Express serves the built client on one port):

```bash
npm --prefix client run build
NODE_ENV=production SESSION_SECRET=<long random string> npm start
```

To test camera capture on a phone, the site must be served over HTTPS (any hosting with a certificate, or a tunnel).

---

## Configuration

All settings are environment variables; see [`.env.example`](.env.example).

| Variable | Needed | Purpose |
|---|---|---|
| `PORT` | no | Server port (default 5000) |
| `NODE_ENV` | in production | `production` serves `client/dist`, secures cookies and turns off dev CORS |
| `SESSION_SECRET` | **in production** | Long random string that signs session cookies. The server refuses to start in production without it |
| `MONGODB_URI` | for accounts in production | MongoDB Atlas connection string. Without it: in-memory accounts in development, accounts off in production (scanning still works) |
| `GEMINI_API_KEY` | no | Turns on the Gemini fallback reader |
| `GEMINI_MODEL` | with the key | Model id, e.g. `gemini-flash-latest`. Never hardcoded |
| `GEMINI_DAILY_CAP` | no | Global Gemini reads per UTC day (default 200) |
| `GEMINI_TIER` | no | `free` (default) or `paid`; on `free` the consent prompt mentions Google's data use |
| `ANALYZE_RATE_LIMIT` / `EXTRACT_RATE_LIMIT` / `AUTH_RATE_LIMIT` | no | Per-IP limits: 30 analyses a minute, 10 photo reads per 10 minutes, 20 sign-in attempts per 15 minutes |

---

## Tests

```bash
npm test                      # everything below, in order
npm run test:engine           # decision engine regression suite: 29 checks
npm run test:server           # API and engine-extension tests: 52
npm run test:client           # client unit and UI tests: 74
```

| Suite | What it covers |
|---|---|
| **Engine** (29 checks) | Real noodles label plus constructed cases: carry-over, closed colour list, prohibited substances, dahi preservative rule, energy never driving colour. These assertions are never weakened to make a change pass. |
| **Server** (52) | `/api/analyze` returns the engine result unchanged; readable 400s; 413 for oversize bodies; rate limits; `/api/meta` numbers trace to the datasets; Gemini route with a **mocked** client (valid, malformed, `[unclear]`, oversize, wrong magic bytes, daily cap, timeout, retry); accounts (hashing, cookies, duplicate email, same message for wrong password and unknown email, users see only their own scans, cross-site guard, accounts switched off); Open Food Facts fallback (identified, mapped through the id or an ancestor, not mapped, not found, map ignored until approved, colours of every original test label unchanged, additive INS code by name). |
| **Client** (74) | Ingredient normaliser (the bulleted noodles list parses exactly like test A), nutrition parser (messy OCR, kJ, salt to sodium, per-serving), confidence scoring, nutrition reference rows (sodium 1000 mg: "High above 900 mg", 50% of 2000 mg), Gemini text round-trip, verdict banner, consent dialog, a full UI walkthrough of test A against the real server, and register, sign-in and history flows. |

CI and tests need **no Gemini key and no database**.

A manual check against the real Gemini API (not run in CI):

```bash
npm --prefix server run gemini:smoke -- path/to/label.jpg ingredients
```

---

## API reference

All endpoints are under `/api`, JSON in and out. State-changing requests from another origin are refused.

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Liveness and dataset version |
| GET | `/meta` | Product categories, dataset counts, `thresholdsVerified`, data version, nutrition reference values (FSSAI daily references, ICMR-NIN 2024 notes, per-category cut-offs with sources), composite component options, whether Gemini and accounts are on |
| POST | `/analyze` | Body: `{ category, ingredientsText, nutrition: { energy_kcal, sodium_mg, saturated_fat_g, added_sugar_g, trans_fat_g, total_fat_g }, fssaiCategory?, soldAs?, componentCategories?, perServingKcal? }`. Returns `{ ok, result, meta }`. Saved to history when signed in |
| POST | `/extract` | Multipart: `kind` = `ingredients` or `nutrition`, `image` (JPEG, PNG or WebP, up to about 4 MB). Gemini transcription, only after user consent |
| POST | `/auth/register` | `{ name, email, password, acceptTerms }`. Sets the session cookie |
| POST | `/auth/login` | `{ email, password }`. Sets the session cookie |
| POST | `/auth/logout` | Clears the session cookie |
| GET | `/auth/me` | The signed-in user, or `null` |
| GET | `/scans` | The signed-in user's saved scans, newest first |
| GET / DELETE | `/scans/:id` | One saved scan; delete it |

Example:

```bash
curl -s -X POST http://localhost:5000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{"category":"instant_noodles_pasta","ingredientsText":"Refined Wheat Flour (Maida), Palm Oil, Iodized Salt","nutrition":{"sodium_mg":1000,"saturated_fat_g":8.2,"added_sugar_g":1.1}}'
```

---

## Data sources and licences

- **FSSAI**: Food Safety and Standards (Food Products Standards and Food Additives) Regulations, Appendix A and Annexure 1 (Compendium, December 2022), and the labelling regulation's daily reference values (Regulation 5(3)(b)). Hand-entered rows were checked against their cited PDF pages; 1,206 limit rows were extracted by a table parser and are marked `auto_extracted`. Details are in [`HANDOFF.md`](HANDOFF.md).
- **ICMR-NIN Dietary Guidelines for Indians 2024**: guideline notes for added sugar and salt.
- **Draft FSSAI HFSS front-of-pack proposal**: the per-100 g "High" cut-offs, which are **provisional** until the final rule is published.
- **Open Food Facts**: contains information from Open Food Facts, available under the [Open Database Licence (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/). The ingredient and additive taxonomies are turned into a static snapshot (`server/classifier/datasets/off_*.json`, about 0.8 MB, 5,975 ingredients and 663 additive names) by `npm run build:off`; each file records its source URL, retrieval date and SHA-256. The app never calls Open Food Facts at request time, and deploys never rebuild the snapshot. Because the snapshot is an adapted database published in a public repository, ODbL share-alike terms may apply to it; the owner is confirming the licensing position with their guide.

---

## Known limitations

- **OCR accuracy** depends on the photo: glare, curved packs and small print cause misreads. That is why the check step is mandatory.
- **AI-read text can be wrong.** Gemini reads are labelled and must be checked like any other.
- **Nutrition "High" cut-offs are provisional**, reconstructed from the draft FSSAI HFSS proposal, and shown as such.
- **The datasets are not the full regulation.** `no_row_for_category` means the dataset has no row, not that the additive is banned; `unrecognized` means the data has no answer.
- **The added-sugar reference is not settled.** FSSAI labelling uses 50 g a day; ICMR-NIN 2024 says under 5% of energy (about 25 g). Both are shown until one is chosen and cited.
- **Ingredient dictionary gaps**: 39 curated ingredients, backed by the Open Food Facts snapshot for identification only. No Hindi or regional aliases yet, and the Open Food Facts files have English names but no synonyms, so names like "ajinomoto" or "hydrolysed groundnut protein" are not matched.
- **Free hosting sleeps when idle**, so the first request after a pause can be slow.
- **No password reset or Google sign-in yet.**

---

## Project status and roadmap

| Phase | Status |
|---|---|
| 0. Engine baseline (29/29 checks) | Done |
| 1. API core (`/api/analyze`, `/api/meta`, validation) | Done |
| 2. Text parsers (ingredients, nutrition) | Done |
| 3. UI: two photo cards, review, three-section result with reference values | Done |
| 4. Self-hosted Tesseract, preprocessing, confidence scoring | Done; thresholds still need tuning on 10+ real photos ([docs/ocr-results.md](docs/ocr-results.md)) |
| 5. Gemini fallback reader with consent | Done; needs a key for live use |
| Accounts, saved history, landing page and dark design | Done |
| 6. Open Food Facts identification backup | Done; `off_processing_map.json` awaits the owner's approval before it affects the processing badge |
| 7. CI on GitHub Actions | Next |
| 8. Deploy on Render with a public HTTPS link | Next |
| 9. Real-label testing, final HFSS cut-offs, MongoDB for the datasets | After launch |

---

*Built as a BTech final-year project. Informational only; not medical or legal advice.*
