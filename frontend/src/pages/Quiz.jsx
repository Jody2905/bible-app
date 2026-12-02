import { useEffect, useRef, useState } from "react";
import { ApiError, getQuiz } from "../api.js";
import { chapterHref } from "../router.js";

const LETTERS = ["A", "B", "C", "D"];

function resultMessage(score, total) {
  const ratio = total ? score / total : 0;
  if (ratio === 1) return { title: "Perfect score", body: "You know this chapter well. Thy word have I hid in mine heart (Psalm 119:11)." };
  if (ratio >= 0.6) return { title: "Well done", body: "You remembered most of it. A second read will lock in the rest." };
  return { title: "Good start", body: "Every read helps. Go back over the chapter and try again whenever you're ready." };
}

export default function Quiz({ book, chapter, translation, onFinish }) {
  const [quiz, setQuiz] = useState(null);
  const [error, setError] = useState(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const headingRef = useRef(null);

  const load = () => {
    setError(null);
    setQuiz(null);
    getQuiz(book, chapter, translation)
      .then((q) => {
        setQuiz(q);
        setIndex(0);
        setPicked(null);
        setScore(0);
        setFinished(false);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load the quiz."));
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [book, chapter, translation]);

  useEffect(() => {
    headingRef.current?.focus();
  }, [index, finished]);

  if (error) {
    return (
      <div className="page-quiz">
        <div className="notice" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-ghost" onClick={load}>Try again</button>
        </div>
      </div>
    );
  }
  if (!quiz) return <p className="loading" role="status">Preparing your quiz…</p>;

  const total = quiz.questions.length;

  if (finished) {
    const msg = resultMessage(score, total);
    return (
      <div className="page-quiz">
        <section className="card quiz-done">
          <div className="score-ring" style={{ "--pct": `${(score / total) * 100}%` }} aria-hidden="true">
            <span>{score}/{total}</span>
          </div>
          <h1 className="page-title" tabIndex={-1} ref={headingRef}>{msg.title}</h1>
          <p className="lede">You got {score} out of {total} on {quiz.title}. {msg.body}</p>
          <p className="quiz-saved">{quiz.title} is marked as finished.</p>
          <div className="finish-actions">
            <button type="button" className="btn btn-gold" onClick={load}>Retake the quiz</button>
            <a className="btn btn-ghost" href={chapterHref(quiz.book, quiz.chapter)}>Back to {quiz.title}</a>
          </div>
        </section>
      </div>
    );
  }

  const q = quiz.questions[index];
  const answered = picked !== null;
  const correct = picked === q.answer_index;

  const choose = (i) => {
    if (answered) return;
    setPicked(i);
    if (i === q.answer_index) setScore((s) => s + 1);
  };

  const next = () => {
    if (index + 1 < total) {
      setIndex(index + 1);
      setPicked(null);
    } else {
      const final = score;
      setFinished(true);
      onFinish(quiz.book, quiz.chapter, final, total);
    }
  };

  return (
    <div className="page-quiz">
      <div className="quiz-top">
        <a className="back-link" href={chapterHref(quiz.book, quiz.chapter)}>{quiz.title}</a>
        <p className="quiz-count">Question {index + 1} of {total}</p>
      </div>
      <div className="quiz-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index + (answered ? 1 : 0)} aria-label="Quiz progress">
        <span style={{ width: `${((index + (answered ? 1 : 0)) / total) * 100}%` }} />
      </div>

      <section className="card quiz-card" key={q.id}>
        <h1 className="quiz-prompt" tabIndex={-1} ref={headingRef}>{q.prompt}</h1>
        {q.passage && <blockquote className="quiz-passage">{q.passage}</blockquote>}

        <ul className="options">
          {q.options.map((opt, i) => {
            const state = !answered ? "" : i === q.answer_index ? " is-correct" : i === picked ? " is-wrong" : " is-dim";
            return (
              <li key={i}>
                <button type="button" className={`option${state}`} onClick={() => choose(i)} disabled={answered} aria-pressed={picked === i}>
                  <span className="option-letter" aria-hidden="true">{LETTERS[i]}</span>
                  <span className="option-text">{opt}</span>
                  {answered && i === q.answer_index && <span className="visually-hidden"> (correct answer)</span>}
                </button>
              </li>
            );
          })}
        </ul>

        {answered && (
          <div className={`feedback${correct ? " is-correct" : " is-wrong"}`} role="status">
            <p className="feedback-title">{correct ? "That's right" : "Not quite"}</p>
            <p className="feedback-body">{q.explanation}</p>
            <button type="button" className="btn btn-gold" onClick={next}>
              {index + 1 < total ? "Next question" : "See my score"}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
