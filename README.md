# Abide

*"Abide in me, and I in you." (John 15:4)*

Abide is a Bible app for how you feel. Tell it what's on your heart in your own words, and it answers with Scripture, a plain-language explanation of each verse, and a prayer. You can also read the whole Bible chapter by chapter and take a short quiz after each one to help it stick. Switch between the **King James Version (KJV)** and the **World English Bible (WEB)** at any time.

> **Status:** Phase 1 (backend) ✅  Phase 2 (frontend) ✅  Phase 3 (smarter matching, reader, quizzes, Abide redesign) ✅  Phase 4 (word-only choices, full-screen layout) ✅

## Features

**Find verses for how you feel**
- Type a whole sentence, like *"I feel anxious because I might fall back into sin"*. Abide picks up **both** things you mentioned (Anxious + Temptation) and shows each in its own tab.
- Or tap one of 12 feelings or 9 topics
- 4 curated verses per feeling/topic, each with a short explanation, plus a prayer
- "Read the whole chapter" on every verse jumps to it in the reader, highlighted
- A gentle crisis screen with real help if someone writes about wanting to die or hurt themselves

**Fits any screen**
- Phones: one column with a floating tab bar
- Tablets: choices in a 4-across grid
- Laptops and wide monitors: the home screen splits into choices on the left and today's verse and your reading on the right; results show verses 2 across
- Chapters and quizzes stay at a comfortable reading width, centred on the page

**Read the Bible**
- All 66 books and 1,189 chapters in KJV and WEB
- Old/New Testament tabs, book search, chapter grid with finished chapters marked in gold
- Adjustable text size, previous/next chapter, "continue reading" on the home screen

**Quizzes**
- A 5-question quiz for every chapter
- Hand-written questions about story and meaning for 16 well-known chapters (Genesis 1 and 3, Exodus 14, Psalms 23 and 51, Proverbs 3, Isaiah 53, Jonah 1, Matthew 5 and 6, Luke 15, John 3 and 11, Romans 8, 1 Corinthians 13, Philippians 4)
- Auto-made questions for every chapter: *fill in the missing word* and *which verse comes next*
- Instant feedback with an explanation, score ring at the end, best score saved
- Reading streak and chapters-finished count

## How the matching works

It's rule-based (no AI), in `backend/app/guidance.py`:

1. Words are reduced to simple stems, so *worried*, *worries* and *worrying* all match *worry*.
2. Keyword phrases are matched **longest first**. A longer phrase claims its words, so *"fall back into sin"* counts for Temptation and the word *sin* doesn't also count for Guilt.
3. Negated words are skipped: *"I'm not angry anymore"* doesn't match Angry, and *"not happy"* matches Sad.
4. Each feeling/topic gets a score (longer phrases score more), and the top two are returned in the order you mentioned them.

To improve matching, add phrases to the `keywords` list for a feeling or topic in `backend/data/guidance.json`.

## Tech stack

- **Backend:** Python, FastAPI, Pydantic, pytest (42 tests)
- **Frontend:** React 19 + Vite, plain CSS, self-hosted Literata and Instrument Sans fonts
- **Data:** full KJV and WEB texts as JSON; curated guidance and quizzes as JSON
- **Saved in the browser:** chosen translation, text size, reading progress, quiz scores, streak

## Project structure

```
bible-app/
├── backend/
│   ├── app/
│   │   ├── main.py        # API routes
│   │   ├── bible.py       # loads translations, references, chapters, prev/next
│   │   ├── guidance.py    # feelings/topics + matcher + crisis check
│   │   ├── quiz.py        # chapter quiz generator
│   │   └── models.py      # request/response schemas
│   ├── data/
│   │   ├── bible/         # kjv.json, web.json (public domain)
│   │   ├── guidance.json  # verses, explanations, prayers, keywords
│   │   └── quizzes.json   # hand-written quiz questions
│   ├── scripts/build_bible_data.py
│   ├── tests/
│   └── requirements.txt
└── frontend/
    ├── public/abide.svg           # logo / favicon
    └── src/
        ├── App.jsx                # routes and shared state
        ├── api.js                 # every call to the backend
        ├── router.js              # tiny hash router (#/read/John/3)
        ├── progress.js            # reading progress, scores, streak
        ├── styles.css             # the whole look
        ├── components/            # Logo, Header + tab bar, VerseCard, CategoryPicker
        └── pages/                 # Today, Results, Books, Chapter, Quiz
```

## Run it locally

**Backend** (terminal 1):

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

API docs: **http://127.0.0.1:8000/docs**

**Frontend** (terminal 2, needs [Node.js](https://nodejs.org) 20+):

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. If the backend runs somewhere else, copy `frontend/.env.example` to `frontend/.env` and change `VITE_API_URL`.

**Tests:**

```bash
cd backend
pytest
```

## API

| Method | Endpoint | What it does |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/translations` | Available translations |
| GET | `/api/categories?type=feeling\|topic` | Feelings and topics |
| GET | `/api/guidance/{id}?translation=kjv` | Verses, explanations and prayer for one feeling/topic |
| POST | `/api/match` | `{"text": "...", "translation": "web"}`. Returns up to two matches plus a summary |
| GET | `/api/verse?ref=John 3:16` | Any verse or range |
| GET | `/api/verse-of-the-day` | Same curated verse for everyone each day |
| GET | `/api/books` | All 66 books with testament and chapter count |
| GET | `/api/chapter/{book}/{chapter}?translation=kjv` | A full chapter with previous/next links |
| GET | `/api/quiz/{book}/{chapter}?translation=kjv` | A quiz for that chapter |

## Bible text sources

Both translations are in the **public domain**: KJV (`eng-kjv.osis.xml`) and WEB (`eng-web.usfx.xml`) from [seven1m/open-bibles](https://github.com/seven1m/open-bibles), with the WEB originally from [eBible.org](https://ebible.org/web/). The WEB leaves out a few verses that most modern translations treat as later additions (for example, Acts 8:37).

## Roadmap

- [x] **Phase 1:** FastAPI backend, KJV/WEB data, keyword matcher, curated guidance
- [x] **Phase 2:** React frontend
- [x] **Phase 3:** Smarter matching for longer sentences, Bible reader, chapter quizzes, progress and streaks, Abide redesign
- [x] **Phase 4:** Word-only feeling/topic choices (no emojis); layout that fills any screen, from phones to wide monitors
- [ ] **Phase 5:** Reading plans, save favourite verses, share a verse as an image
- [ ] **Phase 6:** Deploy (backend on Render/Railway, frontend on Vercel/Netlify)
