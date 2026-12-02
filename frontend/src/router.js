// A tiny hash router: #/, #/results, #/read, #/read/John, #/read/John/3?v=16, #/quiz/John/3
import { useEffect, useState } from "react";

function parse() {
  const raw = window.location.hash.replace(/^#/, "") || "/";
  const [path, queryString = ""] = raw.split("?");
  const parts = path.split("/").filter(Boolean).map(decodeURIComponent);
  return { parts, params: new URLSearchParams(queryString) };
}

export function useRoute() {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const onChange = () => {
      setRoute(parse());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}

export const href = (...parts) => "#/" + parts.map((p) => encodeURIComponent(p)).join("/");

export const chapterHref = (book, chapter, verse) =>
  href("read", book, String(chapter)) + (verse ? `?v=${verse}` : "");

export function navigate(to) {
  window.location.hash = to.replace(/^#/, "");
}
