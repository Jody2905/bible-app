// All calls to the FastAPI backend live here, so components never build URLs themselves.

const BASE = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

export class ApiError extends Error {}

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
  } catch {
    throw new ApiError(
      `Can't reach the server at ${BASE}. Start the backend with "uvicorn app.main:app --reload" and try again.`
    );
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const detail = typeof body.detail === "string" ? body.detail : `Request failed (${res.status}).`;
    throw new ApiError(detail);
  }
  return res.json();
}

export const getCategories = () => request("/api/categories");

export const getGuidance = (id, translation) =>
  request(`/api/guidance/${encodeURIComponent(id)}?translation=${translation}`);

export const matchText = (text, translation) =>
  request("/api/match", { method: "POST", body: JSON.stringify({ text, translation }) });

export const getVerseOfTheDay = (translation) =>
  request(`/api/verse-of-the-day?translation=${translation}`);

export const getBooks = () => request("/api/books");

export const getChapter = (book, chapter, translation) =>
  request(`/api/chapter/${encodeURIComponent(book)}/${chapter}?translation=${translation}`);

export const getQuiz = (book, chapter, translation) =>
  request(`/api/quiz/${encodeURIComponent(book)}/${chapter}?translation=${translation}`);
