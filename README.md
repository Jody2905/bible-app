# Lamp: a Bible app for how you feel

Tell the app how you're feeling or what's on your mind, and it responds with Bible verses, a plain-language explanation of each one, and a prayer. Switch between the **King James Version (KJV)** and the **World English Bible (WEB)** at any time.

> **Status:** Phase 1 (backend API) ✅  Phase 2 (React frontend) ✅  Phase 3 next

## How it works

1. You type something like *"I'm worried about my exams"* or pick a feeling/topic.
2. A **rule-based matcher** scores your text against keyword lists for 12 feelings and 8 topics. Multi-word phrases like "can't sleep" count for more than single words.
3. The API returns 4 curated verses for the best match, each with a short explanation, plus an intro and a prayer, in the translation you chose.
4. If your text suggests someone may be in crisis, the app skips the normal response and shows a supportive message pointing to real help.

| Feelings | Topics |
|---|---|
| Anxious, Sad, Lonely, Afraid, Angry, Tired & Weary, Grieving, Guilty or Ashamed, Discouraged, Confused / Need Direction, Grateful, Happy & Joyful | Forgiveness, Love, Faith & Doubt, Strength, Peace, Healing, Purpose, Patience & Waiting |

## Tech stack

- **Backend:** Python, FastAPI, Pydantic
- **Data:** full KJV and WEB texts as compact JSON; curated guidance in `guidance.json`
- **Tests:** pytest (28 tests)
- **Frontend:** React 19 + Vite, plain CSS, self-hosted Literata and Instrument Sans fonts

## Project structure

```
bible-app/
├── backend/
│   ├── app/
│   │   ├── main.py        # API routes
│   │   ├── bible.py       # loads translations, parses references like "Psalm 23:1-4"
│   │   ├── guidance.py    # feelings/topics + keyword matcher + crisis check
│   │   └── models.py      # request/response schemas
│   ├── data/
│   │   ├── bible/         # kjv.json, web.json (full Bibles, public domain)
│   │   └── guidance.json  # curated verses, explanations, prayers, keywords
│   ├── scripts/
│   │   └── build_bible_data.py  # rebuilds bible/*.json from the original sources
│   ├── tests/
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── App.jsx              # app state: question, translation, results
    │   ├── api.js               # every call to the backend
    │   ├── styles.css           # the whole look
    │   └── components/
    │       ├── Header.jsx       # wordmark + KJV/WEB switch
    │       ├── Home.jsx         # "How are you feeling today?" + feeling/topic chips + verse for today
    │       ├── CategoryPicker.jsx
    │       └── Results.jsx      # verses, explanations, prayer, crisis and no-match screens
    ├── .env.example
    └── package.json
```

## Run it locally

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Open **http://127.0.0.1:8000/docs** to try every endpoint in your browser.

Then, in a **second terminal**, start the frontend (needs [Node.js](https://nodejs.org) 20 or newer):

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. The backend has to be running at the same time.

If your backend runs somewhere other than `http://127.0.0.1:8000`, copy `frontend/.env.example` to `frontend/.env` and change `VITE_API_URL`.

Run the backend tests:

```bash
cd backend
pytest
```

## API

| Method | Endpoint | What it does |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/translations` | Lists available translations (`kjv`, `web`) |
| GET | `/api/categories?type=feeling\|topic` | Lists feelings and topics for the picker |
| GET | `/api/guidance/{id}?translation=kjv` | Verses, explanations and a prayer for one feeling/topic |
| POST | `/api/match` | Body: `{"text": "...", "translation": "web"}`. Matches free text to the best feeling/topic |
| GET | `/api/verse?ref=John 3:16&translation=kjv` | Looks up any verse or range |
| GET | `/api/verse-of-the-day?translation=kjv` | Same curated verse for everyone each day |

Example:

```bash
curl -X POST http://127.0.0.1:8000/api/match \
  -H "Content-Type: application/json" \
  -d '{"text": "I feel so alone lately", "translation": "web"}'
```

## Adding or editing content

Everything the app says lives in `backend/data/guidance.json`. To add a new feeling or topic, copy an existing entry and change the `id`, `keywords`, `verses`, and `prayer`. The test `test_every_curated_reference_exists_in_both_translations` checks that every reference you add really exists in both Bibles.

## Frontend features

- Write how you feel in your own words, or tap a feeling or topic
- KJV / WEB switch in the header; your choice is remembered, and the current results reload in the new translation
- Each verse shows its reference, the text, a short explanation, and a **Copy verse** button
- A prayer for every feeling and topic, plus "This might fit too" suggestions
- Verse for today on the home screen
- Gentle crisis screen with real help when someone writes about wanting to die or hurt themselves
- Works on phones, supports keyboard navigation and screen readers, respects reduced-motion settings
- The browser back button returns to the start screen

## Bible text sources

Both translations are in the **public domain**.

- KJV: `eng-kjv.osis.xml` and WEB: `eng-web.usfx.xml` from [seven1m/open-bibles](https://github.com/seven1m/open-bibles) (WEB originally from [eBible.org](https://ebible.org/web/))

The WEB leaves out a few verses that most modern translations treat as later additions (for example, Acts 8:37). The API skips those blanks automatically.

## Roadmap

- [x] **Phase 1:** FastAPI backend, KJV/WEB data, keyword matcher, curated guidance, tests
- [x] **Phase 2:** React frontend: feelings picker, text box, translation switch, results page
- [ ] **Phase 3:** Save favourite verses, share a verse as an image, prayer journal
- [ ] **Phase 4:** Deploy (backend on Render/Railway, frontend on GitHub Pages/Vercel)
