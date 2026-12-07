import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import ShelfPage from "@/pages/ShelfPage";
import TeaFormPage from "@/pages/TeaFormPage";
import TeaPage from "@/pages/TeaPage";

import { TEAS, makeSession, mockApi, renderPage } from "../utils";

describe("ShelfPage", () => {
  it("lists teas with their stats", async () => {
    mockApi({ "GET /api/teas/": TEAS });
    renderPage(<ShelfPage />, { route: "/teas" });
    expect(await screen.findByText("Long Jing")).toBeInTheDocument();
    expect(screen.getByText("Hangzhou · 2025")).toBeInTheDocument();
    expect(screen.getByText("2 brews")).toBeInTheDocument();
    expect(screen.getByText("not brewed yet")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Rating 7.5 of 10" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Long Jing/ })).toHaveAttribute("href", "/teas/1");
  });

  it("filters by kind, search and archive", async () => {
    const user = userEvent.setup();
    const calls = mockApi({ "GET /api/teas/": TEAS });
    renderPage(<ShelfPage />);
    await screen.findByText("Long Jing");
    await user.click(screen.getByRole("button", { name: /Oolong/ }));
    await user.click(screen.getByRole("button", { name: "Archive" }));
    await user.type(screen.getByRole("searchbox"), "wu");
    await waitFor(() => expect(calls.at(-1).url).toBe("/api/teas/?kind=oolong&search=wu&archived=true"));
  });

  it("shows empty states", async () => {
    const user = userEvent.setup();
    mockApi({ "GET /api/teas/": [] });
    renderPage(<ShelfPage />, { language: "pl" });
    expect(await screen.findByText("Nie ma tu jeszcze żadnej herbaty.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Biała/ }));
    expect(await screen.findByText("Żadna herbata nie pasuje do filtrów.")).toBeInTheDocument();
  });
});

describe("TeaFormPage", () => {
  it("creates a tea and opens it", async () => {
    const user = userEvent.setup();
    const calls = mockApi({ "POST /api/teas/": { status: 201, body: { id: 7 } } });
    renderPage(<TeaFormPage />, { route: "/teas/new", path: "/teas/new" });
    await user.type(screen.getByLabelText("Name"), " Bai Mu Dan ");
    await user.click(screen.getByRole("radio", { name: /White/ }));
    await user.type(screen.getByLabelText(/Origin/), "Fuding");
    await user.type(screen.getByLabelText(/Harvest year/), "2024");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/teas/7"));
    expect(calls.find((c) => c.method === "POST").body).toEqual({
      name: "Bai Mu Dan",
      kind: "white",
      origin: "Fuding",
      vendor: "",
      harvest_year: 2024,
      notes: "",
    });
  });

  it("requires a name", async () => {
    const user = userEvent.setup();
    const calls = mockApi({});
    renderPage(<TeaFormPage />);
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("This field is required.")).toBeInTheDocument();
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it("shows server-side errors", async () => {
    const user = userEvent.setup();
    mockApi({ "POST /api/teas/": { status: 400, body: { harvest_year: ["Ensure this value is less than or equal to 2100."] } } });
    renderPage(<TeaFormPage />);
    await user.type(screen.getByLabelText("Name"), "X");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/less than or equal to 2100/)).toBeInTheDocument();
  });

  it("edits an existing tea", async () => {
    const user = userEvent.setup();
    const calls = mockApi({ "GET /api/teas/1/": TEAS[0], "PATCH /api/teas/1/": TEAS[0] });
    renderPage(<TeaFormPage />, { route: "/teas/1/edit", path: "/teas/:id/edit" });
    expect(await screen.findByRole("heading", { name: "Edit tea" })).toBeInTheDocument();
    const name = screen.getByLabelText("Name");
    expect(name).toHaveValue("Long Jing");
    await user.clear(name);
    await user.type(name, "Xi Hu Long Jing");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(calls.find((c) => c.method === "PATCH").body.name).toBe("Xi Hu Long Jing"));
  });
});

describe("TeaPage", () => {
  const routes = () => ({
    "GET /api/teas/1/": TEAS[0],
    "GET /api/sessions/?tea=1": [makeSession({ tea: 1, tea_detail: { id: 1, name: "Long Jing", kind: "green" } })],
  });

  it("shows the tea, its stats and history", async () => {
    mockApi(routes());
    renderPage(<TeaPage />, { route: "/teas/1", path: "/teas/:id" });
    expect(await screen.findByRole("heading", { name: "Long Jing" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Brew" })).toHaveAttribute("href", "/brew?tea=1");
    expect(screen.getByText("Brewing history")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Replay this brew/ })).toHaveAttribute("href", "/brew?from=10");
  });

  it("archives and deletes", async () => {
    const user = userEvent.setup();
    const calls = mockApi({
      ...routes(),
      "PATCH /api/teas/1/": { ...TEAS[0], archived: true },
      "DELETE /api/teas/1/": { status: 204, body: null },
    });
    renderPage(<TeaPage />, { route: "/teas/1", path: "/teas/:id" });
    await user.click(await screen.findByRole("button", { name: "Archive" }));
    expect(await screen.findByRole("button", { name: "Restore from archive" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Brew" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("(2)");
    await user.click(screen.getByRole("button", { name: "Yes, delete" }));
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/teas"));
    expect(calls.some((c) => c.method === "DELETE")).toBe(true);
  });

  it("handles a missing tea", async () => {
    mockApi({});
    renderPage(<TeaPage />, { route: "/teas/99", path: "/teas/:id" });
    expect(await screen.findByText("This tea could not be found.")).toBeInTheDocument();
  });
});
