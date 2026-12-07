/**
 * Pure state machine for the steeping timer. Time is passed in explicitly
 * (milliseconds), which keeps it exact across tab throttling and easy to test.
 */

export const initialTimer = (targetSeconds = 30) => ({
  status: "idle", // idle | running | paused | finished
  target: targetSeconds,
  startedAt: null,
  accumulated: 0,
});

export function elapsedMs(state, now) {
  if (state.status === "running") return state.accumulated + (now - state.startedAt);
  return state.accumulated;
}

export function remainingSeconds(state, now) {
  return Math.max(0, state.target - elapsedMs(state, now) / 1000);
}

export function progress(state, now) {
  if (state.target <= 0) return 1;
  return Math.min(1, elapsedMs(state, now) / 1000 / state.target);
}

/** Whole seconds steeped so far (at least one once started). */
export function steepedSeconds(state, now) {
  const seconds = Math.round(elapsedMs(state, now) / 1000);
  return state.status === "idle" ? 0 : Math.max(1, seconds);
}

export function timerReducer(state, action) {
  switch (action.type) {
    case "start":
      if (state.status === "running" || state.status === "finished") return state;
      return { ...state, status: "running", startedAt: action.now };
    case "pause":
      if (state.status !== "running") return state;
      return { ...state, status: "paused", accumulated: elapsedMs(state, action.now), startedAt: null };
    case "tick":
      if (state.status === "running" && elapsedMs(state, action.now) >= state.target * 1000) {
        return { ...state, status: "finished", accumulated: state.target * 1000, startedAt: null };
      }
      return state;
    case "stop":
      // Pour off early: freeze the elapsed time as the result.
      if (state.status !== "running" && state.status !== "paused") return state;
      return { ...state, status: "finished", accumulated: elapsedMs(state, action.now), startedAt: null };
    case "adjust": {
      if (state.status !== "idle") return state;
      const target = Math.min(86400, Math.max(1, state.target + action.delta));
      return { ...state, target };
    }
    case "reset":
      return initialTimer(action.target ?? state.target);
    default:
      return state;
  }
}
