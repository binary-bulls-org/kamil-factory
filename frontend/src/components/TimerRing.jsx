import { formatClock } from "@/lib/format";

const RADIUS = 92;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** The circular countdown, drawn like a brush stroke closing into an ensō. */
export default function TimerRing({ remaining, progress, status, label, hint }) {
  const offset = CIRCUMFERENCE * (1 - progress);
  return (
    <div className={`timer-ring timer-ring--${status}`}>
      <svg viewBox="0 0 220 220" aria-hidden="true">
        <circle className="timer-ring__track" cx="110" cy="110" r={RADIUS} />
        <circle
          className="timer-ring__progress"
          cx="110"
          cy="110"
          r={RADIUS}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          transform="rotate(-90 110 110)"
        />
      </svg>
      <div className="timer-ring__center">
        <span className="timer-ring__label">{label}</span>
        <span className="timer-ring__time" role="timer" aria-live="off" data-testid="timer-time">
          {formatClock(Math.ceil(remaining))}
        </span>
        <span className="timer-ring__hint" aria-live="polite">
          {hint}
        </span>
      </div>
    </div>
  );
}
