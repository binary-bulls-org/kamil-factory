import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import BrewPage, { applyPreset, draftFromSession, newDraft } from "@/pages/BrewPage";

import { TEAS, makeSession, mockApi, renderPage } from "../utils";

const DRAFT_KEY = "czarka.brewDraft";
const savedDraft = () => JSON.parse(window.localStorage.getItem(DRAFT_KEY));

function renderBrew(route = "/brew", language = "en") {
  return renderPage(<BrewPage />, { route, path: "/brew", language });
}

describe("draft helpers", () => {
  it("starts a new draft from the tea's preset", () => {
    const draft = newDraft(TEAS[1]);
    expect(draft.setup).toMatchObject({ tea: 2, teaName: "Da Hong Pao", method: "gongfu", water_temp_c: 95, leaf_grams: 6 });
    expect(draft.plan[0]).toBe(20);
    expect(draft.timer).toMatchObject({ status: "idle", target: 20 });
    expect(draft.step).toBe("setup");
  });

  it("copies a past session for replay", () => {
    const draft = draftFromSession(makeSession());
    expect(draft.setup).toMatchObject({ tea: 2, vessel: "yixing", leaf_grams: 6, water_note: "spring" });
    expect(draft.plan).toEqual([15, 20]);
    expect(draft.customized).toBe(true);
    expect(draft.replayOf).toEqual({ id: 10, brewed_at: "2026-12-03T18:30:00Z", rating: 8 });
  });

  it("falls back to the preset plan when the past session has no infusions", () => {
    expect(draftFromSession(makeSession({ infusions: [] })).plan).toEqual([20, 15, 20, 25, 35, 50, 70]);
  });

  it("applies presets for the method", () => {
    const { setup, plan } = applyPreset({ method: "western", tea: 1 }, "green");
    expect(setup).toMatchObject({ tea: 1, water_temp_c: 80, water_ml: 400, vessel: "teapot" });
    expect(plan).toEqual([120, 180]);
  });
});

describe("BrewPage", () => {
  it("prefills the chosen tea and follows method changes", async () => {
    const user = userEvent.setup();
    mockApi({ "GET /api/teas/": TEAS });
    renderBrew("/brew?tea=2");
    const select = await screen.findByRole("combobox", { name: "Tea" });
    expect(select).toHaveValue("2");
    expect(screen.getByLabelText("Temperature (°C)")).toHaveValue(95);
    expect(screen.getByLabelText("Leaf (g)")).toHaveValue(6);
    expect(screen.getByText("1:17")).toBeInTheDocument();
    expect(screen.getByText(/Suggested parameters for: Oolong · Gongfu cha/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent(/^\/brew$/));

    await user.click(screen.getByRole("radio", { name: "Western" }));
    expect(screen.getByLabelText("Water (ml)")).toHaveValue(400);
    expect(screen.getByLabelText("Vessel")).toHaveValue("teapot");

    // Switching tea re-applies the preset while nothing was customised.
    await user.selectOptions(select, "1");
    expect(screen.getByLabelText("Temperature (°C)")).toHaveValue(80);
  });

  it("keeps the user's own numbers once edited", async () => {
    const user = userEvent.setup();
    mockApi({ "GET /api/teas/": TEAS });
    renderBrew("/brew?tea=2");
    const temp = await screen.findByLabelText("Temperature (°C)");
    await user.clear(temp);
    await user.type(temp, "88");
    await user.click(screen.getByRole("radio", { name: "Kyusu" }));
    expect(screen.getByLabelText("Temperature (°C)")).toHaveValue(88);
    await user.click(screen.getByRole("button", { name: "Restore suggested" }));
    expect(screen.getByLabelText("Temperature (°C)")).toHaveValue(90);
  });

  it("requires a tea before starting", async () => {
    const user = userEvent.setup();
    mockApi({ "GET /api/teas/": TEAS });
    renderBrew();
    await user.click(await screen.findByRole("button", { name: "Start brewing" }));
    expect(screen.getByText("This field is required.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Steep/ })).toBeDisabled();
  });

  it("asks to add a tea when the shelf is empty", async () => {
    mockApi({ "GET /api/teas/": [] });
    renderBrew();
    expect(await screen.findByText("Add a tea to your shelf first.")).toBeInTheDocument();
  });

  it("adjusts the steep time before pouring", async () => {
    const user = userEvent.setup();
    mockApi({ "GET /api/teas/": TEAS });
    renderBrew("/brew?tea=2");
    await user.click(await screen.findByRole("button", { name: "Start brewing" }));
    expect(screen.getByTestId("timer-time")).toHaveTextContent("0:20");
    await user.click(screen.getByRole("button", { name: "5 seconds longer" }));
    await user.click(screen.getByRole("button", { name: "5 seconds longer" }));
    await user.click(screen.getByRole("button", { name: "5 seconds shorter" }));
    expect(screen.getByTestId("timer-time")).toHaveTextContent("0:25");
    expect(screen.getByText("Nothing poured yet. The first infusion awaits.")).toBeInTheDocument();
  });

  it("replays a past brew, times the infusions and saves to the journal", async () => {
    const user = userEvent.setup();
    const session = makeSession({ infusions: [{ position: 1, seconds: 1, rating: null, note: "" }] });
    const calls = mockApi({
      "GET /api/teas/": TEAS,
      "GET /api/sessions/10/": session,
      "POST /api/sessions/": { status: 201, body: { id: 44 } },
    });
    renderBrew("/brew?from=10");

    expect(await screen.findByText(/Replaying the brew from 3 December 2026 · 8\/10/)).toBeInTheDocument();
    expect(screen.getByLabelText("Vessel")).toHaveValue("yixing");
    await user.click(screen.getByRole("button", { name: "Start brewing" }));

    // Infusion 1: let it run to the end (1 s).
    expect(screen.getByTestId("timer-time")).toHaveTextContent("0:01");
    await user.click(screen.getByRole("button", { name: "Pour & start" }));
    expect(screen.getByText("Steeping…")).toBeInTheDocument();
    expect(await screen.findByText("Pour off the tea", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(await screen.findByText("1 s")).toBeInTheDocument();

    // Infusion 2 follows the plan (+5 s past its end); pour it off early.
    await user.click(screen.getByRole("button", { name: "Next infusion" }));
    expect(screen.getByTestId("timer-time")).toHaveTextContent("0:06");
    await user.click(screen.getByRole("button", { name: "Pour & start" }));
    await user.click(screen.getByRole("button", { name: "Pour off now" }));
    await waitFor(() => expect(screen.getAllByText("1 s")).toHaveLength(2));
    await user.click(screen.getAllByRole("radio", { name: "Rating 9 of 10" })[1]);

    await user.click(screen.getByRole("button", { name: "Finish & rate →" }));
    const overall = screen.getByRole("radiogroup", { name: "Overall rating" });
    await user.click(within(overall).getByRole("radio", { name: "Rating 8 of 10" }));
    await user.click(screen.getByRole("button", { name: "honey" }));
    await user.type(screen.getByLabelText(/^Notes/), "Even better");
    expect(savedDraft().tasting.notes).toBe("Even better");

    await user.click(screen.getByRole("button", { name: "Save to journal" }));
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/sessions/44"));
    const body = calls.find((c) => c.method === "POST").body;
    expect(body).toMatchObject({
      tea: 2,
      method: "gongfu",
      vessel: "yixing",
      leaf_grams: "6.0",
      water_temp_c: 95,
      water_note: "spring",
      rating: 8,
      flavor_tags: ["honey"],
      notes: "Even better",
      infusions: [
        { seconds: 1, rating: null, note: "" },
        { seconds: 1, rating: 9, note: "" },
      ],
    });
    expect(window.localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it("starts and pauses with the space bar", async () => {
    const user = userEvent.setup();
    mockApi({ "GET /api/teas/": TEAS });
    renderBrew("/brew?tea=1");
    await user.click(await screen.findByRole("button", { name: "Start brewing" }));
    document.activeElement.blur();
    await user.keyboard(" ");
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    await user.keyboard(" ");
    expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
    expect(screen.getByText("Paused")).toBeInTheDocument();
  });

  it("resumes an unfinished brew after a reload", async () => {
    const draft = { ...newDraft(TEAS[0]), step: "steep", started: true, infusions: [{ seconds: 15, rating: 6, note: "" }] };
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    mockApi({ "GET /api/teas/": TEAS });
    renderBrew("/brew", "pl");
    expect(await screen.findByText("Wypite zaparzenia", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("15 s")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zalej i odliczaj" })).toBeInTheDocument();
  });

  it("removes a logged infusion and goes back to preparation", async () => {
    const user = userEvent.setup();
    const draft = { ...newDraft(TEAS[0]), step: "steep", started: true, infusions: [{ seconds: 15, rating: null, note: "" }] };
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    mockApi({ "GET /api/teas/": TEAS });
    renderBrew();
    await user.click(await screen.findByRole("button", { name: "Remove infusion 1" }));
    expect(screen.getByText("Nothing poured yet. The first infusion awaits.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "← Back to preparation" }));
    expect(screen.getByRole("combobox", { name: "Tea" })).toHaveValue("1");
    // Steps already reached stay reachable.
    await user.click(screen.getByRole("button", { name: /Steep/ }));
    expect(screen.getByTestId("timer-time")).toBeInTheDocument();
  });

  it("discards a brew after confirmation", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(newDraft(TEAS[1])));
    mockApi({ "GET /api/teas/": TEAS });
    renderBrew();
    expect(await screen.findByRole("combobox", { name: "Tea" })).toHaveValue("2");
    await user.click(screen.getByRole("button", { name: "Discard brew" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Discard brew" }));
    expect(screen.getByRole("combobox", { name: "Tea" })).toHaveValue("");
  });

  it("shows save errors from the API", async () => {
    const user = userEvent.setup();
    const draft = { ...newDraft(TEAS[0]), step: "taste", started: true };
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    mockApi({ "GET /api/teas/": TEAS, "POST /api/sessions/": { status: 400, body: { tea: ["Invalid pk."] } } });
    renderBrew();
    await user.click(await screen.findByRole("button", { name: "Save to journal" }));
    expect(await screen.findByText("Invalid pk.")).toBeInTheDocument();
    expect(savedDraft()).not.toBeNull();
  });
});

describe("BrewPage timer display", () => {
  it("shows the real steep time after pouring off early", async () => {
    const user = userEvent.setup();
    mockApi({ "GET /api/teas/": TEAS });
    renderBrew("/brew?tea=2");
    await user.click(await screen.findByRole("button", { name: "Start brewing" }));
    await user.click(screen.getByRole("button", { name: "Pour & start" }));
    await user.click(screen.getByRole("button", { name: "Pour off now" }));
    expect(await screen.findByText("Pour off the tea")).toBeInTheDocument();
    expect(screen.getByTestId("timer-time")).toHaveTextContent("0:01");
  });

  it("preselects the only tea on the shelf", async () => {
    mockApi({ "GET /api/teas/": [TEAS[0]] });
    renderBrew();
    expect(await screen.findByRole("combobox", { name: "Tea" })).toHaveValue("1");
  });
});
