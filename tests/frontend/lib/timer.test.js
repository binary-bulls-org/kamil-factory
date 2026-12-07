import { describe, expect, it } from "vitest";

import { elapsedMs, initialTimer, progress, remainingSeconds, steepedSeconds, timerReducer } from "@/lib/timer";

const run = (state, ...actions) => actions.reduce(timerReducer, state);

describe("timer reducer", () => {
  it("starts idle with the target", () => {
    const state = initialTimer(20);
    expect(state).toMatchObject({ status: "idle", target: 20, accumulated: 0 });
    expect(remainingSeconds(state, 999)).toBe(20);
    expect(steepedSeconds(state, 999)).toBe(0);
  });

  it("counts down while running", () => {
    const state = run(initialTimer(20), { type: "start", now: 1000 });
    expect(state.status).toBe("running");
    expect(elapsedMs(state, 6000)).toBe(5000);
    expect(remainingSeconds(state, 6000)).toBe(15);
    expect(progress(state, 11000)).toBe(0.5);
  });

  it("pauses and resumes keeping elapsed time", () => {
    const state = run(
      initialTimer(30),
      { type: "start", now: 0 },
      { type: "pause", now: 4000 },
      { type: "start", now: 100000 },
    );
    expect(elapsedMs(state, 103000)).toBe(7000);
  });

  it("finishes on tick once the target is reached", () => {
    const started = run(initialTimer(10), { type: "start", now: 0 });
    expect(timerReducer(started, { type: "tick", now: 9000 })).toBe(started);
    const done = timerReducer(started, { type: "tick", now: 10500 });
    expect(done.status).toBe("finished");
    expect(steepedSeconds(done, 99999)).toBe(10);
    expect(remainingSeconds(done, 99999)).toBe(0);
    expect(progress(done, 0)).toBe(1);
  });

  it("stop pours off early and records the real time", () => {
    const state = run(initialTimer(60), { type: "start", now: 0 }, { type: "stop", now: 12400 });
    expect(state.status).toBe("finished");
    expect(steepedSeconds(state, 0)).toBe(12);
  });

  it("records at least one second", () => {
    const state = run(initialTimer(60), { type: "start", now: 0 }, { type: "stop", now: 100 });
    expect(steepedSeconds(state, 0)).toBe(1);
  });

  it("adjusts the target only while idle and never below 1 s", () => {
    let state = timerReducer(initialTimer(10), { type: "adjust", delta: 5 });
    expect(state.target).toBe(15);
    state = timerReducer(initialTimer(3), { type: "adjust", delta: -5 });
    expect(state.target).toBe(1);
    const running = run(initialTimer(10), { type: "start", now: 0 });
    expect(timerReducer(running, { type: "adjust", delta: 5 })).toBe(running);
  });

  it("ignores actions that make no sense in the current state", () => {
    const idle = initialTimer(10);
    expect(timerReducer(idle, { type: "pause", now: 1 })).toBe(idle);
    expect(timerReducer(idle, { type: "stop", now: 1 })).toBe(idle);
    expect(timerReducer(idle, { type: "tick", now: 1 })).toBe(idle);
    expect(timerReducer(idle, { type: "unknown" })).toBe(idle);
    const finished = run(idle, { type: "start", now: 0 }, { type: "stop", now: 2000 });
    expect(timerReducer(finished, { type: "start", now: 5 })).toBe(finished);
  });

  it("reset returns to idle with a new target", () => {
    const state = run(initialTimer(10), { type: "start", now: 0 }, { type: "reset", target: 25 });
    expect(state).toEqual(initialTimer(25));
    expect(timerReducer(initialTimer(7), { type: "reset" }).target).toBe(7);
  });

  it("treats a zero target as complete", () => {
    expect(progress(initialTimer(0), 0)).toBe(1);
  });
});
