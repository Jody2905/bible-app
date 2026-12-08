import { PLANS, dayTitle, planById, planStatus } from "../data/plans.js";
import { useProgress } from "../progress.js";
import { chapterHref, href } from "../router.js";

const planChapterHref = (plan, day) => `${chapterHref(day.book, day.chapter)}?plan=${plan.id}`;

function PlanProgress({ done, total }) {
  return (
    <div className="plan-progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Plan progress">
      <span style={{ width: `${(done / total) * 100}%` }} />
    </div>
  );
}

function PlanCard({ plan }) {
  const { progress, startPlan } = useProgress();
  const active = Boolean(progress.plans[plan.id]);
  const { done, next } = planStatus(plan, progress.chapters);
  const total = plan.days.length;

  return (
    <article className={`card plan${active ? " is-active" : ""}`}>
      <a className="plan-title-link" href={href("plans", plan.id)}>
        <h2 className="plan-title">{plan.title}</h2>
      </a>
      <p className="plan-meta">{total} days{active ? `, ${done} done` : ""}</p>
      <p className="plan-blurb">{plan.blurb}</p>
      {active && <PlanProgress done={done} total={total} />}
      <div className="plan-actions">
        {active ? (
          next >= 0 ? (
            <a className="btn btn-gold" href={planChapterHref(plan, plan.days[next])}>
              Day {next + 1}: {dayTitle(plan.days[next])}
            </a>
          ) : (
            <span className="plan-complete">Plan complete</span>
          )
        ) : (
          <button type="button" className="btn btn-ghost" onClick={() => startPlan(plan.id)}>
            Start this plan
          </button>
        )}
        <a className="action action-link" href={href("plans", plan.id)}>See all days</a>
      </div>
    </article>
  );
}

export function PlanList() {
  const { progress } = useProgress();
  const sorted = [...PLANS].sort((a, b) => Boolean(progress.plans[b.id]) - Boolean(progress.plans[a.id]));
  return (
    <div className="page-plans">
      <h1 className="page-title">Reading plans</h1>
      <p className="lede">Pick a plan and read one chapter a day. Each day ticks off when you finish the chapter or take its quiz.</p>
      <div className="plan-grid">
        {sorted.map((p) => (
          <PlanCard key={p.id} plan={p} />
        ))}
      </div>
    </div>
  );
}

export function PlanDetail({ id }) {
  const { progress, startPlan, stopPlan } = useProgress();
  const plan = planById(id);
  if (!plan) {
    return (
      <div className="page-plans">
        <a className="back-link" href="#/plans">All plans</a>
        <p className="lede">That plan doesn't exist. Choose one from the list of plans.</p>
      </div>
    );
  }
  const active = Boolean(progress.plans[plan.id]);
  const { finished, done, next } = planStatus(plan, progress.chapters);

  return (
    <div className="page-plans">
      <a className="back-link" href="#/plans">All plans</a>
      <h1 className="page-title">{plan.title}</h1>
      <p className="lede">{plan.blurb}</p>
      <div className="plan-detail-bar">
        <PlanProgress done={done} total={plan.days.length} />
        <p className="plan-meta">{done} of {plan.days.length} days done</p>
      </div>
      <div className="plan-actions">
        {!active && (
          <button type="button" className="btn btn-gold" onClick={() => startPlan(plan.id)}>Start this plan</button>
        )}
        {active && next >= 0 && (
          <a className="btn btn-gold" href={planChapterHref(plan, plan.days[next])}>
            Continue with day {next + 1}
          </a>
        )}
        {active && (
          <button type="button" className="btn btn-ghost" onClick={() => stopPlan(plan.id)}>Stop this plan</button>
        )}
      </div>

      <ol className="day-list">
        {plan.days.map((day, i) => (
          <li key={i}>
            <a className={`day${finished[i] ? " is-done" : ""}${i === next && active ? " is-next" : ""}`} href={planChapterHref(plan, day)}>
              <span className="day-num">Day {i + 1}</span>
              <span className="day-title">{dayTitle(day)}</span>
              <span className="day-state">{finished[i] ? "Done" : i === next && active ? "Up next" : ""}</span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Shown at the top of a chapter opened from a plan. */
export function PlanBanner({ planId, book, chapter }) {
  const { progress } = useProgress();
  const plan = planById(planId);
  if (!plan) return null;
  const index = plan.days.findIndex((d) => d.book.toLowerCase() === book.toLowerCase() && d.chapter === chapter);
  if (index < 0) return null;
  const following = plan.days[index + 1];
  const { finished } = planStatus(plan, progress.chapters);
  return (
    <div className="plan-banner">
      <a href={href("plans", plan.id)} className="plan-banner-title">
        Day {index + 1} of {plan.days.length}: {plan.title}
      </a>
      {following && finished[index] && (
        <a className="action action-link" href={planChapterHref(plan, following)}>
          Next day: {dayTitle(following)}
        </a>
      )}
    </div>
  );
}
