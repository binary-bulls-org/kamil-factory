import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { vi } from "vitest";

import { AuthProvider } from "@/auth/AuthProvider";
import { I18nProvider } from "@/i18n/I18nProvider";

export const USER = { id: 1, email: "mei@example.com", name: "Mei Lin", avatar_url: "" };

export const TEAS = [
  {
    id: 1,
    name: "Long Jing",
    kind: "green",
    origin: "Hangzhou",
    vendor: "",
    harvest_year: 2025,
    notes: "",
    archived: false,
    session_count: 2,
    average_rating: 7.5,
    last_brewed_at: "2026-12-01T10:00:00Z",
  },
  {
    id: 2,
    name: "Da Hong Pao",
    kind: "oolong",
    origin: "Wuyi",
    vendor: "Teahouse",
    harvest_year: null,
    notes: "",
    archived: false,
    session_count: 0,
    average_rating: null,
    last_brewed_at: null,
  },
];

export function makeSession(overrides = {}) {
  return {
    id: 10,
    tea: 2,
    tea_detail: { id: 2, name: "Da Hong Pao", kind: "oolong" },
    brewed_at: "2026-12-03T18:30:00Z",
    method: "gongfu",
    vessel: "yixing",
    leaf_grams: "6.0",
    water_ml: 100,
    water_temp_c: 95,
    water_note: "spring",
    ratio: "6.0",
    rating: 8,
    aroma: 9,
    body: null,
    sweetness: 6,
    bitterness: null,
    astringency: null,
    aftertaste: 7,
    flavor_tags: ["roasted", "floral"],
    notes: "Deep and long.",
    infusions: [
      { position: 1, seconds: 15, rating: 7, note: "" },
      { position: 2, seconds: 20, rating: 9, note: "peak" },
    ],
    total_seconds: 35,
    ...overrides,
  };
}

/**
 * Replace fetch with a tiny router. routes: { "GET /api/teas/": body | (call) => body | { status, body } }
 * A key may include the query string for an exact match. Returns the list of recorded calls.
 */
export function mockApi(routes = {}) {
  const calls = [];
  const all = { "GET /api/auth/config/": { google_client_id: "", dev_login_enabled: false, user: USER }, ...routes };
  const fetchMock = vi.fn(async (url, options = {}) => {
    const method = (options.method ?? "GET").toUpperCase();
    const [path] = url.split("?");
    const body = options.body ? JSON.parse(options.body) : undefined;
    const call = { method, url, path, body, headers: options.headers ?? {} };
    calls.push(call);
    let handler = all[`${method} ${url}`] ?? all[`${method} ${path}`];
    if (handler === undefined) return new Response(JSON.stringify({ detail: "Not found" }), { status: 404 });
    if (typeof handler === "function") handler = handler(call);
    const result = handler && typeof handler === "object" && "status" in handler && "body" in handler ? handler : { status: 200, body: handler };
    if (result.status === 204) return new Response(null, { status: 204 });
    return new Response(JSON.stringify(result.body), { status: result.status, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

/** Render inside router + i18n (+ auth). `path` is the route pattern, `route` the URL. */
export function renderPage(ui, { route = "/", path = "*", language = "en", withAuth = true } = {}) {
  const content = (
    <Routes>
      <Route path={path} element={ui} />
      <Route path="*" element={<div>other page</div>} />
    </Routes>
  );
  return render(
    <MemoryRouter initialEntries={[route]}>
      <I18nProvider initialLanguage={language}>
        {withAuth ? <AuthProvider>{content}</AuthProvider> : content}
        <LocationProbe />
      </I18nProvider>
    </MemoryRouter>,
  );
}
