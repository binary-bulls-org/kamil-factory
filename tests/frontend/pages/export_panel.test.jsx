import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import JournalPage from "@/pages/JournalPage";

import { TEAS, makeSession, mockApi, renderPage } from "../utils";

const ARCHIVED = { ...TEAS[1], id: 3, name: "Old Puerh", archived: true };

function setup(extra = {}, language = "en") {
  const calls = mockApi({
    "GET /api/teas/": [...TEAS, ARCHIVED],
    "GET /api/sessions/": [makeSession()],
    "GET /api/sessions/export/": "date,tea\r\n",
    ...extra,
  });
  renderPage(<JournalPage />, { route: "/sessions", language });
  return calls;
}

async function panel(name = /export/i) {
  const button = await screen.findByRole("button", { name });
  return { button, section: button.closest("section") };
}

function stubDownload() {
  const clicks = [];
  URL.createObjectURL = vi.fn(() => "blob:fake");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () {
    clicks.push({ download: this.download });
  });
  return clicks;
}

afterEach(() => {
  delete window.showSaveFilePicker;
  vi.restoreAllMocks();
});

describe("Export panel", () => {
  it("shows file name with dated default, tea select and button", async () => {
    setup();
    const { button, section } = await panel();
    expect(button).toBeEnabled();
    expect(within(section).getByDisplayValue(/^czarka-journal-\d{4}-\d{2}-\d{2}\.csv$/)).toBeInTheDocument();
    const select = section.querySelector("select");
    const options = within(select).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["All teas", "Long Jing", "Da Hong Pao", "Old Puerh"]);
    expect(select.value).toBe("");
  });

  it("downloads through an anchor with the entered name and selected tea", async () => {
    const user = userEvent.setup();
    const clicks = stubDownload();
    const calls = setup();
    const { button, section } = await panel();
    const input = within(section).getByDisplayValue(/^czarka-journal-/);
    await user.clear(input);
    await user.type(input, "my brews");
    await user.selectOptions(section.querySelector("select"), "2");
    await user.click(button);
    await waitFor(() => expect(clicks).toHaveLength(1));
    expect(clicks[0].download).toBe("my brews.csv");
    const exportCall = calls.find((c) => c.path === "/api/sessions/export/");
    expect(exportCall.method).toBe("GET");
    expect(new URLSearchParams(exportCall.url.split("?")[1]).get("tea")).toBe("2");
  });

  it("does not add .csv twice and exports all teas by default", async () => {
    const user = userEvent.setup();
    const clicks = stubDownload();
    const calls = setup();
    const { button, section } = await panel();
    const input = within(section).getByDisplayValue(/^czarka-journal-/);
    await user.clear(input);
    await user.type(input, "x.CSV");
    await user.click(button);
    await waitFor(() => expect(clicks).toHaveLength(1));
    expect(clicks[0].download).toBe("x.CSV");
    const exportCall = calls.find((c) => c.path === "/api/sessions/export/");
    expect(new URLSearchParams(exportCall.url.split("?")[1] ?? "").get("tea") || "").toBe("");
  });

  it("uses showSaveFilePicker when available", async () => {
    const user = userEvent.setup();
    const clicks = stubDownload();
    const write = vi.fn(async () => {});
    const close = vi.fn(async () => {});
    window.showSaveFilePicker = vi.fn(async () => ({ createWritable: async () => ({ write, close }) }));
    setup();
    const { button, section } = await panel();
    const input = within(section).getByDisplayValue(/^czarka-journal-/);
    await user.clear(input);
    await user.type(input, "journal");
    await user.click(button);
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(window.showSaveFilePicker).toHaveBeenCalledWith(expect.objectContaining({ suggestedName: "journal.csv" }));
    expect(write).toHaveBeenCalledTimes(1);
    expect(clicks).toHaveLength(0);
  });

  it("does nothing and shows no error when the save dialog is cancelled", async () => {
    const user = userEvent.setup();
    const clicks = stubDownload();
    window.showSaveFilePicker = vi.fn(async () => {
      throw new DOMException("cancelled", "AbortError");
    });
    setup();
    const { button } = await panel();
    await user.click(button);
    await waitFor(() => expect(window.showSaveFilePicker).toHaveBeenCalled());
    await waitFor(() => expect(button).toBeEnabled());
    expect(clicks).toHaveLength(0);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows an error when the export fails", async () => {
    const user = userEvent.setup();
    const clicks = stubDownload();
    setup({ "GET /api/sessions/export/": { status: 500, body: { detail: "boom" } } });
    const { button } = await panel();
    await user.click(button);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(button).toBeEnabled();
    expect(clicks).toHaveLength(0);
  });

  it("is translated to Polish", async () => {
    setup({}, "pl");
    await waitFor(() => expect(document.querySelectorAll("section.panel select").length).toBeGreaterThan(0));
    const section = [...document.querySelectorAll("section.panel")].find((s) => s.querySelector("input[type=text], input:not([type])"));
    expect(section).toBeTruthy();
    expect(within(section).getByRole("button").textContent).toMatch(/eksport/i);
    expect(within(section).getByRole("heading").textContent).toMatch(/eksport/i);
  });
});
