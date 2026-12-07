import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import App from "@/App";
import { AuthProvider } from "@/auth/AuthProvider";
import { I18nProvider } from "@/i18n/I18nProvider";

import { TEAS, USER, makeSession, mockApi } from "../utils";

function renderApp(route = "/", language = "en") {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <I18nProvider initialLanguage={language}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </I18nProvider>
    </MemoryRouter>,
  );
}

const SIGNED_OUT = { google_client_id: "", dev_login_enabled: true, user: null };

describe("App", () => {
  it("shows the login page when signed out, and signs in with dev login", async () => {
    const user = userEvent.setup();
    const calls = mockApi({
      "GET /api/auth/config/": SIGNED_OUT,
      "POST /api/auth/dev-login/": USER,
      "GET /api/teas/": TEAS,
      "GET /api/sessions/": [],
    });
    renderApp("/teas");
    expect(await screen.findByRole("heading", { name: "Czarka" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("E-mail"), "mei@example.com");
    await user.click(screen.getByRole("button", { name: "Enter" }));
    expect(await screen.findByRole("heading", { name: "Shelf" })).toBeInTheDocument();
    expect(calls.find((c) => c.path === "/api/auth/dev-login/").body).toEqual({ email: "mei@example.com", name: "" });
  });

  it("explains when no sign-in method is configured", async () => {
    mockApi({ "GET /api/auth/config/": { google_client_id: "", dev_login_enabled: false, user: null } });
    renderApp();
    expect(await screen.findByText(/Google sign-in is not configured/)).toBeInTheDocument();
    expect(screen.queryByLabelText("E-mail")).not.toBeInTheDocument();
  });

  it("shows the dev login error", async () => {
    const user = userEvent.setup();
    mockApi({
      "GET /api/auth/config/": SIGNED_OUT,
      "POST /api/auth/dev-login/": { status: 400, body: { email: ["Enter a valid email address."] } },
    });
    renderApp();
    await user.type(await screen.findByLabelText("E-mail"), "x@y.z");
    await user.click(screen.getByRole("button", { name: "Enter" }));
    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
  });

  it("shows an error with retry when the API is down", async () => {
    mockApi({ "GET /api/auth/config/": { status: 500, body: {} } });
    renderApp();
    expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("greets the signed-in user and lists recent brews", async () => {
    mockApi({ "GET /api/teas/": TEAS, "GET /api/sessions/": [makeSession()] });
    renderApp("/");
    expect(await screen.findByText(/, Mei\.$/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "What shall we brew today?" })).toBeInTheDocument();
    expect(await screen.findByText("Da Hong Pao")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Replay this brew: Da Hong Pao" })).toHaveAttribute("href", "/brew?from=10");
  });

  it("invites to add a first tea on an empty shelf", async () => {
    mockApi({ "GET /api/teas/": [], "GET /api/sessions/": [] });
    renderApp("/");
    expect(await screen.findByText("Your shelf is still empty")).toBeInTheDocument();
  });

  it("switches the interface language", async () => {
    const user = userEvent.setup();
    mockApi({ "GET /api/teas/": TEAS, "GET /api/sessions/": [] });
    renderApp("/");
    await screen.findByRole("link", { name: "Shelf" });
    await user.click(screen.getByRole("button", { name: "PL" }));
    expect(screen.getByRole("link", { name: "Półka" })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("pl");
    expect(JSON.parse(window.localStorage.getItem("czarka.language"))).toBe("pl");
  });

  it("toggles the theme", async () => {
    const user = userEvent.setup();
    mockApi({ "GET /api/teas/": TEAS, "GET /api/sessions/": [] });
    renderApp("/");
    const before = document.documentElement.dataset.theme;
    await user.click(await screen.findByRole("button", { name: /theme/ }));
    expect(document.documentElement.dataset.theme).not.toBe(before);
  });

  it("signs out", async () => {
    const user = userEvent.setup();
    let signedIn = true;
    mockApi({
      "GET /api/auth/config/": () => ({ google_client_id: "", dev_login_enabled: true, user: signedIn ? USER : null }),
      "POST /api/auth/logout/": () => {
        signedIn = false;
        return { status: 204, body: null };
      },
      "GET /api/teas/": TEAS,
      "GET /api/sessions/": [],
    });
    renderApp("/");
    await user.click(await screen.findByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Enter" })).toBeInTheDocument());
  });

  it("opens straight into the app in no-login developer mode", async () => {
    mockApi({
      "GET /api/auth/config/": { google_client_id: "", dev_login_enabled: false, no_login: true, user: USER },
      "GET /api/teas/": TEAS,
      "GET /api/sessions/": [],
    });
    renderApp("/", "pl");
    expect(await screen.findByRole("heading", { name: "Co dziś parzymy?" })).toBeInTheDocument();
    expect(screen.getByText("Tryb deweloperski")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Wyloguj" })).not.toBeInTheDocument();
  });

  it("shows a not-found page", async () => {
    mockApi({});
    renderApp("/nowhere");
    expect(await screen.findByText("Page not found")).toBeInTheDocument();
  });
});
