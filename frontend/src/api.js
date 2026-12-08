// Every data call the app makes goes through here.
//
// Two modes, picked automatically:
//   * Backend mode: when VITE_API_URL is set (frontend/.env.development sets it for
//     `npm run dev`), calls go to your FastAPI server.
//   * Static mode: when it isn't set (the GitHub Pages build), the same answers are
//     worked out in the browser from the files in public/data/.

import * as offline from "./engine/static.js";

const API = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
export const usingBackend = Boolean(API);

export class ApiError extends Error {}

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${API}${path}`, { headers: { "Content-Type": "application/json" }, ...options });
  } catch {
    throw new ApiError(
      `Can't reach the server at ${API}. Start the backend with "uvicorn app.main:app --reload" and try again.`
    );
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(typeof body.detail === "string" ? body.detail : `Request failed (${res.status}).`);
  }
  return res.json();
}

// Wrap static-mode errors so pages show them the same way as server errors.
const local = (fn) => async (...args) => {
  try {
    return await fn(...args);
  } catch (e) {
    throw new ApiError(e.message || "Something went wrong loading Abide's data.");
  }
};

const q = (t) => `?translation=${t}`;
const seg = encodeURIComponent;

export const getCategories = usingBackend ? () => request("/api/categories") : local(offline.getCategories);

export const getGuidance = usingBackend
  ? (id, t) => request(`/api/guidance/${seg(id)}${q(t)}`)
  : local(offline.getGuidance);

export const matchText = usingBackend
  ? (text, t) => request("/api/match", { method: "POST", body: JSON.stringify({ text, translation: t }) })
  : local(offline.matchText);

export const getVerseOfTheDay = usingBackend ? (t) => request(`/api/verse-of-the-day${q(t)}`) : local(offline.getVerseOfTheDay);

export const getBooks = usingBackend ? () => request("/api/books") : local(offline.getBooks);

export const getChapter = usingBackend
  ? (book, chapter, t) => request(`/api/chapter/${seg(book)}/${chapter}${q(t)}`)
  : local(offline.getChapter);

export const getQuiz = usingBackend
  ? (book, chapter, t) => request(`/api/quiz/${seg(book)}/${chapter}${q(t)}`)
  : local(offline.getQuiz);
