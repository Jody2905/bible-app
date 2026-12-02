import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, getCategories, getGuidance, matchText } from "./api.js";
import Header from "./components/Header.jsx";
import Home from "./components/Home.jsx";
import Results from "./components/Results.jsx";

const STORAGE_KEY = "bible-app.translation";

function loadTranslation() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "web" || saved === "kjv" ? saved : "kjv";
  } catch {
    return "kjv";
  }
}

export default function App() {
  const [translation, setTranslation] = useState(loadTranslation);
  const [categories, setCategories] = useState([]);
  const [categoriesError, setCategoriesError] = useState(null);

  // What the user last asked for, so we can re-run it when the translation changes.
  // { kind: "text", text } or { kind: "category", id }
  const [query, setQuery] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestId = useRef(0);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, translation);
    } catch {
      /* storage can be unavailable (private mode); the switch still works for this visit */
    }
  }, [translation]);

  const loadCategories = useCallback(() => {
    setCategoriesError(null);
    getCategories()
      .then(setCategories)
      .catch((e) => setCategoriesError(e instanceof ApiError ? e.message : "Couldn't load feelings and topics."));
  }, []);

  useEffect(loadCategories, [loadCategories]);

  // Fetch whenever the question or the translation changes.
  useEffect(() => {
    if (!query) return;
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    const call =
      query.kind === "text"
        ? matchText(query.text, translation)
        : getGuidance(query.id, translation).then((guidance) => ({ matched: true, guidance, also_consider: [] }));
    call
      .then((data) => id === requestId.current && setResult(data))
      .catch((e) => id === requestId.current && setError(e instanceof ApiError ? e.message : "Something went wrong."))
      .finally(() => id === requestId.current && setLoading(false));
  }, [query, translation]);

  // Let the browser's back button return to the start screen.
  useEffect(() => {
    const onPop = () => {
      setQuery(null);
      setResult(null);
      setError(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const ask = (next) => {
    if (!query) window.history.pushState({ view: "result" }, "");
    setResult(null);
    setQuery(next);
    window.scrollTo({ top: 0 });
  };

  const startOver = () => {
    if (window.history.state?.view === "result") window.history.back();
    else {
      setQuery(null);
      setResult(null);
      setError(null);
    }
  };

  return (
    <div className="page">
      <Header translation={translation} onTranslationChange={setTranslation} onHome={startOver} />
      <main id="main">
        {query ? (
          <Results
            query={query}
            result={result}
            loading={loading}
            error={error}
            categories={categories}
            onPick={(id) => ask({ kind: "category", id })}
            onRetry={() => setQuery({ ...query })}
            onStartOver={startOver}
          />
        ) : (
          <Home
            translation={translation}
            categories={categories}
            categoriesError={categoriesError}
            onRetryCategories={loadCategories}
            onSubmitText={(text) => ask({ kind: "text", text })}
            onPick={(id) => ask({ kind: "category", id })}
          />
        )}
      </main>
      <footer className="footer">
        <p>
          Scripture from the King James Version and the World English Bible, both in the public domain.
        </p>
      </footer>
    </div>
  );
}
