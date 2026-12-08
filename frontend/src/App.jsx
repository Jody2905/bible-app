import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, getBooks, getCategories, getGuidance, matchText } from "./api.js";
import Header, { TabBar } from "./components/Header.jsx";
import { BookList, ChapterPicker } from "./pages/Books.jsx";
import Chapter from "./pages/Chapter.jsx";
import { PlanBanner, PlanDetail, PlanList } from "./pages/Plans.jsx";
import Quiz from "./pages/Quiz.jsx";
import Results from "./pages/Results.jsx";
import Saved from "./pages/Saved.jsx";
import Today from "./pages/Today.jsx";
import { useProgress } from "./progress.js";
import { navigate, useRoute } from "./router.js";

const STORAGE_KEY = "abide.translation";

function loadTranslation() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "web" || saved === "kjv" ? saved : "kjv";
  } catch {
    return "kjv";
  }
}

export default function App() {
  const { parts, params } = useRoute();
  const [translation, setTranslation] = useState(loadTranslation);
  const { progress, streak, markOpened, markRead } = useProgress();

  const [categories, setCategories] = useState([]);
  const [categoriesError, setCategoriesError] = useState(null);
  const [books, setBooks] = useState([]);

  // Results: what the user asked ({ kind: "text", text } or { kind: "category", id }) and the answer.
  const [query, setQuery] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestId = useRef(0);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, translation);
    } catch {
      /* ignore */
    }
  }, [translation]);

  const loadCategories = useCallback(() => {
    setCategoriesError(null);
    getCategories()
      .then(setCategories)
      .catch((e) => setCategoriesError(e instanceof ApiError ? e.message : "Couldn't load feelings and topics."));
  }, []);
  useEffect(loadCategories, [loadCategories]);

  const section = parts[0] || "today";
  const needsBooks = section === "read";
  useEffect(() => {
    if (needsBooks && !books.length) getBooks().then(setBooks).catch(() => {});
  }, [needsBooks, books.length]);

  useEffect(() => {
    if (!query) return;
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    const call =
      query.kind === "text"
        ? matchText(query.text, translation)
        : getGuidance(query.id, translation).then((g) => ({ matched: true, guidance: g, matches: [g], also_consider: [] }));
    call
      .then((data) => id === requestId.current && setResult(data))
      .catch((e) => id === requestId.current && setError(e instanceof ApiError ? e.message : "Something went wrong."))
      .finally(() => id === requestId.current && setLoading(false));
  }, [query, translation]);

  // Reloading #/results without a question in memory just goes home.
  useEffect(() => {
    if (section === "results" && !query) navigate("#/");
  }, [section, query]);

  const ask = (next) => {
    setResult(null);
    setQuery(next);
    navigate("#/results");
  };

  let page;
  let activeTab = "today";
  if (section === "results" && query) {
    page = (
      <Results
        query={query}
        result={result}
        loading={loading}
        error={error}
        categories={categories}
        onPick={(id) => ask({ kind: "category", id })}
        onRetry={() => setQuery({ ...query })}
      />
    );
  } else if (section === "read") {
    activeTab = "read";
    const [, book, chapter] = parts;
    if (book && chapter && /^\d+$/.test(chapter)) {
      page = (
        <Chapter
          book={book}
          chapter={Number(chapter)}
          highlight={params.get("v")}
          translation={translation}
          progress={progress}
          onOpened={markOpened}
          onMarkRead={markRead}
          planBanner={params.get("plan") ? <PlanBanner planId={params.get("plan")} book={book} chapter={Number(chapter)} /> : null}
        />
      );
    } else if (book) {
      const info = books.find((b) => b.name.toLowerCase() === book.toLowerCase());
      page = <ChapterPicker book={info} progress={progress} />;
    } else {
      page = <BookList books={books} progress={progress} />;
    }
  } else if (section === "plans") {
    activeTab = "plans";
    page = parts[1] ? <PlanDetail id={parts[1]} /> : <PlanList />;
  } else if (section === "saved") {
    activeTab = "saved";
    page = <Saved />;
  } else if (section === "quiz" && parts[1] && parts[2]) {
    activeTab = "read";
    page = <Quiz book={parts[1]} chapter={Number(parts[2])} translation={translation} onFinish={markRead} />;
  } else {
    page = (
      <Today
        translation={translation}
        categories={categories}
        categoriesError={categoriesError}
        onRetryCategories={loadCategories}
        onSubmitText={(text) => ask({ kind: "text", text })}
        onPick={(id) => ask({ kind: "category", id })}
        progress={progress}
        streak={streak}
      />
    );
  }

  return (
    <div className="app">
      <div className="glow" aria-hidden="true" />
      <div className="shell">
        <Header active={activeTab} translation={translation} onTranslationChange={setTranslation} />
        <main id="main" key={section}>{page}</main>
        <footer className="footer">
          Scripture from the King James Version and the World English Bible, both in the public domain.
        </footer>
      </div>
      <TabBar active={activeTab} />
    </div>
  );
}
