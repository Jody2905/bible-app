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
    assert p.reference == "Psalms 23:1-2"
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
    assert len(client.get("/api/categories").json()) == 20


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


def test_match_no_match_returns_choices():
    r = client.post("/api/match", json={"text": "purple elephants"}).json()
    assert r["matched"] is False and len(r["also_consider"]) == 20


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
