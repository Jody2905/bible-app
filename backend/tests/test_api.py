import pytest
from fastapi.testclient import TestClient

from app.bible import Bible, BibleReferenceError
from app.guidance import Guidance
from app.main import app

client = TestClient(app)
bible = Bible()
guidance = Guidance()


# --- Bible lookups ---------------------------------------------------------

def test_single_verse_both_translations():
    assert bible.get_passage("John 3:16", "kjv").text.startswith("For God so loved the world")
    assert "one and only Son" in bible.get_passage("John 3:16", "web").text


def test_range_and_aliases():
    p = bible.get_passage("psalm 23:1-2", "kjv")
    assert p.reference == "Psalm 23:1-2"
    assert "shepherd" in p.text and "green pastures" in p.text


@pytest.mark.parametrize("ref", ["Hezekiah 1:1", "John 99:1", "John 3:99", "John 3", "John 3:5-2"])
def test_bad_references(ref):
    with pytest.raises(BibleReferenceError):
        bible.get_passage(ref)


def test_every_curated_reference_exists_in_both_translations():
    refs = [v.ref for c in guidance.categories for v in c.verses] + [guidance.crisis["verse_ref"]]
    for ref in refs:
        for t in ("kjv", "web"):
            assert bible.get_passage(ref, t).text, f"{ref} missing in {t}"


# --- Matcher ---------------------------------------------------------------

@pytest.mark.parametrize("text,expected", [
    ("I'm so stressed and worried about everything", "anxious"),
    ("I feel really alone, like I have no friends", "lonely"),
    ("My grandmother passed away last week", "grieving"),
    ("I can't sleep, my mind won't settle", "peace"),
    ("I need to forgive my friend who betrayed me", "forgiveness"),
    ("Thank God, I'm so grateful today", "grateful"),
    ("I have a big decision to make and don't know what to do", "confused"),
    ("I'm exhausted and burnt out", "weary"),
])
def test_matcher_picks_expected_category(text, expected):
    assert guidance.match(text).category.id == expected


@pytest.mark.parametrize("text,expected", [
    ("I feel anxious because I might fall back into sin", ["anxious", "temptation"]),
    ("My mom passed away and I feel so alone", ["grieving", "lonely"]),
    ("I keep worrying about my future", ["anxious", "purpose"]),
    ("I lost my job and feel like a failure", ["discouraged", "guilty"]),
])
def test_longer_sentences_find_two_matches(text, expected):
    assert [h.category.id for h in guidance.match(text).hits] == expected


def test_word_endings_match():
    for text in ["I'm worried", "so many worries", "I keep worrying"]:
        assert guidance.match(text).category.id == "anxious"


def test_negation_is_respected():
    assert guidance.match("I'm not happy").category.id == "sad"
    assert guidance.match("I'm not angry anymore").category is None


def test_longer_phrase_claims_its_words():
    # "sin" belongs to "fall back into sin" (Temptation), so Guilty shouldn't also fire
    ids = [h.category.id for h in guidance.match("I'm scared I'll fall back into sin").hits]
    assert "guilty" not in ids and "temptation" in ids


def test_whole_word_matching():
    # "sad" shouldn't fire inside "saddle"
    assert guidance.match("I bought a saddle").category is None


def test_crisis_detection():
    assert guidance.is_crisis("sometimes I want to end my life")
    assert not guidance.is_crisis("I'm tired of this week")


# --- API -------------------------------------------------------------------

def test_health():
    assert client.get("/api/health").json() == {"status": "ok"}


def test_categories_filter():
    feelings = client.get("/api/categories?type=feeling").json()
    assert feelings and all(c["type"] == "feeling" for c in feelings)
    assert len(client.get("/api/categories").json()) == 21


def test_guidance_endpoint_switches_translation():
    kjv = client.get("/api/guidance/afraid?translation=kjv").json()
    web = client.get("/api/guidance/afraid?translation=web").json()
    assert kjv["translation"]["id"] == "kjv" and web["translation"]["id"] == "web"
    assert kjv["verses"][0]["reference"] == "Isaiah 41:10"
    assert kjv["verses"][0]["text"] != web["verses"][0]["text"]
    assert kjv["prayer"].endswith("Amen.")


def test_guidance_unknown_category():
    assert client.get("/api/guidance/nope").status_code == 404


def test_bad_translation_rejected():
    assert client.get("/api/guidance/sad?translation=niv").status_code == 422


def test_match_endpoint():
    r = client.post("/api/match", json={"text": "I'm anxious about my job interview", "translation": "web"}).json()
    assert r["matched"] is True
    assert r["guidance"]["category"]["id"] == "anxious"
    assert "anxious" in r["matched_keywords"]


def test_match_endpoint_returns_two_matches_and_summary():
    r = client.post("/api/match", json={"text": "I feel anxious because I might fall back into sin"}).json()
    assert [m["category"]["id"] for m in r["matches"]] == ["anxious", "temptation"]
    assert r["summary"] == "You mentioned feeling anxious and struggling with temptation."
    assert r["guidance"] == r["matches"][0]


def test_match_no_match_returns_choices():
    r = client.post("/api/match", json={"text": "purple elephants"}).json()
    assert r["matched"] is False and len(r["also_consider"]) == 21


def test_match_crisis_response():
    r = client.post("/api/match", json={"text": "I don't want to live anymore"}).json()
    assert r["crisis"] is not None and "988" in r["crisis"]["message"]
    assert r["guidance"] is None


def test_verse_endpoint():
    r = client.get("/api/verse", params={"ref": "Romans 8:28", "translation": "kjv"})
    assert r.status_code == 200 and "all things work together" in r.json()["text"]
    assert client.get("/api/verse", params={"ref": "Nope 1:1"}).status_code == 400


def test_verse_of_the_day():
    r = client.get("/api/verse-of-the-day").json()
    assert r["reference"] and r["text"]


# --- Reader & quiz -----------------------------------------------------------

def test_books():
    books = client.get("/api/books").json()
    assert len(books) == 66 and sum(b["chapters"] for b in books) == 1189
    assert books[0]["testament"] == "old" and books[39] == {"name": "Matthew", "testament": "new", "chapters": 28}


def test_chapter_and_navigation():
    r = client.get("/api/chapter/John/3?translation=web").json()
    assert r["title"] == "John 3" and len(r["verses"]) == 36
    assert r["verses"][15]["number"] == 16 and "one and only Son" in r["verses"][15]["text"]
    assert r["previous"] == {"book": "John", "chapter": 2} and r["next"] == {"book": "John", "chapter": 4}
    assert r["has_hand_written_quiz"] is True


def test_chapter_crosses_books_and_aliases():
    r = client.get("/api/chapter/psalm/150").json()
    assert r["title"] == "Psalm 150" and r["next"] == {"book": "Proverbs", "chapter": 1}
    assert client.get("/api/chapter/Genesis/1").json()["previous"] is None
    assert client.get("/api/chapter/Genesis/51").status_code == 404


def test_quiz_uses_hand_written_questions_first():
    q = client.get("/api/quiz/John/3").json()["questions"]
    assert len(q) == 5
    assert [x["kind"] for x in q[:3]] == ["meaning"] * 3
    first = q[0]
    assert first["options"][first["answer_index"]] == "Nicodemus"


def test_quiz_is_stable_and_well_formed():
    a = client.get("/api/quiz/Leviticus/11?translation=kjv").json()
    b = client.get("/api/quiz/Leviticus/11?translation=kjv").json()
    assert a == b
    for q in a["questions"]:
        assert len(q["options"]) == 4 and len(set(q["options"])) == 4
        assert 0 <= q["answer_index"] < 4 and q["explanation"]
        if q["kind"] == "fill_blank":
            assert "_____" in q["passage"]


def test_quiz_for_very_short_chapter():
    q = client.get("/api/quiz/Psalm/117").json()["questions"]
    assert 1 <= len(q) <= 5
