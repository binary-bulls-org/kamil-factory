import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import JournalPage, { groupByMonth } from "@/pages/JournalPage";
import SessionFormPage from "@/pages/SessionFormPage";
import SessionPage from "@/pages/SessionPage";

import { TEAS, makeSession, mockApi, renderPage } from "../utils";

describe("groupByMonth", () => {
  it("groups consecutive sessions by month", () => {
    const groups = groupByMonth([
      { id: 1, brewed_at: "2026-12-05T12:00:00" },
      { id: 2, brewed_at: "2026-12-01T12:00:00" },
      { id: 3, brewed_at: "2026-11-20T12:00:00" },
    ]);
    expect(groups.map((g) => [g.key, g.sessions.map((s) => s.id)])).toEqual([
      ["2026-12", [1, 2]],
      ["2026-11", [3]],
    ]);
  });
});

describe("JournalPage", () => {
  it("lists sessions grouped by month", async () => {
    mockApi({
      "GET /api/teas/": TEAS,
      "GET /api/sessions/": [makeSession(), makeSession({ id: 11, brewed_at: "2026-11-02T10:00:00Z", rating: null })],
    });
    renderPage(<JournalPage />, { route: "/sessions" });
    expect(await screen.findByRole("heading", { name: "December 2026" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "November 2026" })).toBeInTheDocument();
    expect(screen.getAllByText(/Gongfu cha · 95°C · 6 g \/ 100 ml · 1:17 · 2 infusions/)).toHaveLength(2);
    expect(screen.getByRole("img", { name: "Not rated" })).toBeInTheDocument();
  });

  it("filters through the URL", async () => {
    const user = userEvent.setup();
    const calls = mockApi({ "GET /api/teas/": TEAS, "GET /api/sessions/": [] });
    renderPage(<JournalPage />, { route: "/sessions" });
    expect(await screen.findByText(/Your journal is empty/)).toBeInTheDocument();
    await user.selectOptions(screen.getByRole("combobox", { name: "Tea" }), "2");
    await user.selectOptions(screen.getByRole("combobox", { name: "Overall rating" }), "8");
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/sessions?tea=2&min_rating=8"));
    expect(calls.at(-1).url).toBe("/api/sessions/?tea=2&min_rating=8");
    expect(await screen.findByText("No brews match these filters.")).toBeInTheDocument();
  });

  it("searches by tea name through the URL", async () => {
    const user = userEvent.setup();
    const calls = mockApi({ "GET /api/teas/": TEAS, "GET /api/sessions/": [] });
    renderPage(<JournalPage />, { route: "/sessions" });
    const box = await screen.findByRole("searchbox", { name: "Search by tea name…" });
    expect(box).toHaveAttribute("placeholder", "Search by tea name…");
    await user.type(box, "oolo");
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/sessions?search=oolo"));
    await waitFor(() => expect(calls.at(-1).url).toBe("/api/sessions/?search=oolo"));
    expect(await screen.findByText("No brews match these filters.")).toBeInTheDocument();

    await user.selectOptions(screen.getByRole("combobox", { name: "Tea" }), "2");
    await user.selectOptions(screen.getByRole("combobox", { name: "Overall rating" }), "8");
    await waitFor(() => {
      const url = new URL(calls.at(-1).url, "http://x");
      expect(Object.fromEntries(url.searchParams)).toEqual({ tea: "2", min_rating: "8", search: "oolo" });
    });
    expect(screen.getByTestId("location")).toHaveTextContent("search=oolo");

    await user.clear(screen.getByRole("searchbox"));
    await waitFor(() => expect(screen.getByTestId("location")).not.toHaveTextContent("search"));
    await waitFor(() => expect(calls.at(-1).url).toBe("/api/sessions/?tea=2&min_rating=8"));
  });

  it("clears the search and requests all brews", async () => {
    const user = userEvent.setup();
    const calls = mockApi({ "GET /api/teas/": TEAS, "GET /api/sessions/": [makeSession()] });
    renderPage(<JournalPage />, { route: "/sessions?search=wu" });
    const box = await screen.findByRole("searchbox");
    expect(box).toHaveValue("wu");
    const lastSessionsUrl = () => calls.filter((c) => c.url.startsWith("/api/sessions/")).at(-1)?.url;
    await waitFor(() => expect(lastSessionsUrl()).toBe("/api/sessions/?search=wu"));
    await user.clear(box);
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent(/^\/sessions$/));
    await waitFor(() => expect(lastSessionsUrl()).toBe("/api/sessions/"));
  });
});

describe("SessionPage", () => {
  it("shows every detail of a brew", async () => {
    mockApi({ "GET /api/sessions/10/": makeSession() });
    renderPage(<SessionPage />, { route: "/sessions/10", path: "/sessions/:id" });
    expect(await screen.findByRole("heading", { name: "Da Hong Pao" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Rating 8 of 10" })).toBeInTheDocument();
    expect(screen.getByText("Yixing teapot")).toBeInTheDocument();
    expect(screen.getByText("1:17")).toBeInTheDocument();
    expect(screen.getByText("spring")).toBeInTheDocument();
    expect(screen.getByText("Total 35 s", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("peak")).toBeInTheDocument();
    expect(screen.getByText("Aroma")).toBeInTheDocument();
    expect(screen.queryByText("Body")).not.toBeInTheDocument();
    const tags = screen.getByRole("list", { name: "Flavour notes" });
    expect(within(tags).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["roasted", "floral"]);
    expect(screen.getByText("Deep and long.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Replay this brew/ })).toHaveAttribute("href", "/brew?from=10");
  });

  it("deletes after confirmation", async () => {
    const user = userEvent.setup();
    const calls = mockApi({ "GET /api/sessions/10/": makeSession(), "DELETE /api/sessions/10/": { status: 204, body: null } });
    renderPage(<SessionPage />, { route: "/sessions/10", path: "/sessions/:id" });
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Yes, delete" }));
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent(/^\/sessions$/));
  });

  it("handles a missing brew", async () => {
    mockApi({});
    renderPage(<SessionPage />, { route: "/sessions/5", path: "/sessions/:id" });
    expect(await screen.findByText("This brew could not be found.")).toBeInTheDocument();
  });
});

describe("SessionFormPage", () => {
  it("adds a manual entry with a preselected tea", async () => {
    const user = userEvent.setup();
    const calls = mockApi({ "GET /api/teas/": TEAS, "POST /api/sessions/": { status: 201, body: { id: 33 } } });
    renderPage(<SessionFormPage />, { route: "/sessions/new?tea=1", path: "/sessions/new" });
    const teaSelect = await screen.findByRole("combobox", { name: "Tea" });
    expect(teaSelect).toHaveValue("1");
    expect(screen.getByLabelText("Temperature (°C)")).toHaveValue(80);
    await user.click(screen.getByRole("button", { name: "+ Add infusion" }));
    const overall = screen.getByRole("radiogroup", { name: "Overall rating" });
    await user.click(within(overall).getByRole("radio", { name: "Rating 9 of 10" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/sessions/33"));
    const body = calls.find((c) => c.method === "POST").body;
    expect(body).toMatchObject({ tea: 1, method: "gongfu", water_temp_c: 80, rating: 9, infusions: [{ seconds: 25, rating: null, note: "" }] });
    expect(body.brewed_at).toMatch(/Z$/);
  });

  it("validates before sending", async () => {
    const user = userEvent.setup();
    const calls = mockApi({ "GET /api/teas/": TEAS });
    renderPage(<SessionFormPage />, { route: "/sessions/new", path: "/sessions/new" });
    await user.click(await screen.findByRole("button", { name: "Save" }));
    expect(screen.getByText("This field is required.")).toBeInTheDocument();
    expect(calls.some((c) => c.method === "POST")).toBe(false);
  });

  it("edits an existing brew", async () => {
    const user = userEvent.setup();
    const calls = mockApi({
      "GET /api/teas/": TEAS,
      "GET /api/sessions/10/": makeSession(),
      "PATCH /api/sessions/10/": makeSession(),
    });
    renderPage(<SessionFormPage />, { route: "/sessions/10/edit", path: "/sessions/:id/edit" });
    expect(await screen.findByRole("heading", { name: "Edit brew" })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Notes/)).toHaveValue("Deep and long.");
    await user.click(screen.getByRole("button", { name: "Remove infusion 2" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PATCH")).toBe(true));
    const body = calls.find((c) => c.method === "PATCH").body;
    expect(body.infusions).toEqual([{ seconds: 15, rating: 7, note: "" }]);
    expect(body.flavor_tags).toEqual(["roasted", "floral"]);
  });
});

describe("SessionFormPage presets", () => {
  it("follows the chosen tea and method until numbers are edited", async () => {
    const user = userEvent.setup();
    mockApi({ "GET /api/teas/": TEAS });
    renderPage(<SessionFormPage />, { route: "/sessions/new", path: "/sessions/new" });
    const tea = await screen.findByRole("combobox", { name: "Tea" });
    await user.selectOptions(tea, "2");
    expect(screen.getByLabelText("Temperature (°C)")).toHaveValue(95);
    await user.click(screen.getByRole("radio", { name: "Western" }));
    expect(screen.getByLabelText("Water (ml)")).toHaveValue(400);
    const temp = screen.getByLabelText("Temperature (°C)");
    await user.clear(temp);
    await user.type(temp, "90");
    await user.selectOptions(tea, "1");
    expect(screen.getByLabelText("Temperature (°C)")).toHaveValue(90);
  });
});
