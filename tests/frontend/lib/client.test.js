import { describe, expect, it, vi } from "vitest";

import { ApiError, api, buildQuery, readCookie, request } from "@/api/client";

import { mockApi } from "../utils";

describe("helpers", () => {
  it("reads cookies", () => {
    expect(readCookie("csrftoken", "a=1; csrftoken=abc%3D; b=2")).toBe("abc=");
    expect(readCookie("missing", "a=1")).toBeNull();
    expect(readCookie("x", "")).toBeNull();
  });

  it("builds query strings and skips empty values", () => {
    expect(buildQuery({ tea: 3, kind: "", search: null, archived: false })).toBe("?tea=3&archived=false");
    expect(buildQuery({})).toBe("");
    expect(buildQuery()).toBe("");
  });
});

describe("request", () => {
  it("GETs JSON with query params", async () => {
    const calls = mockApi({ "GET /api/teas/": [{ id: 1 }] });
    await expect(api.teas.list({ kind: "green" })).resolves.toEqual([{ id: 1 }]);
    expect(calls[0].url).toBe("/api/teas/?kind=green");
    expect(calls[0].headers["X-CSRFToken"]).toBeUndefined();
  });

  it("sends the CSRF token and a JSON body on writes", async () => {
    document.cookie = "csrftoken=tok123";
    const calls = mockApi({ "POST /api/teas/": { status: 201, body: { id: 5 } } });
    await expect(api.teas.create({ name: "Sencha" })).resolves.toEqual({ id: 5 });
    expect(calls[0].headers["X-CSRFToken"]).toBe("tok123");
    expect(calls[0].headers["Content-Type"]).toBe("application/json");
    expect(calls[0].body).toEqual({ name: "Sencha" });
  });

  it("returns null for 204", async () => {
    mockApi({ "DELETE /api/sessions/4/": { status: 204, body: null } });
    await expect(api.sessions.remove(4)).resolves.toBeNull();
  });

  it("throws ApiError with field errors", async () => {
    mockApi({ "POST /api/sessions/": { status: 400, body: { rating: ["Too high."], infusions: [{}, { seconds: ["Bad."] }] } } });
    const error = await api.sessions.create({}).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.fieldErrors).toEqual({ rating: "Too high.", infusions: "Bad." });
  });

  it("uses the API's detail message", async () => {
    mockApi({ "POST /api/auth/google/": { status: 401, body: { detail: "Invalid token" } } });
    await expect(api.auth.google("x")).rejects.toThrow("Invalid token");
  });

  it("copes with non-JSON error bodies", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Bad gateway", { status: 502 })));
    const error = await request("/x/").catch((e) => e);
    expect(error.status).toBe(502);
    expect(error.message).toBe("Bad gateway");
    expect(error.fieldErrors).toEqual({});
  });

  it("describes errors without detail", () => {
    expect(new ApiError(500, null).message).toBe("Request failed (500)");
    expect(new ApiError(400, ["x"]).fieldErrors).toEqual({});
  });

  it("exposes every endpoint", async () => {
    const calls = mockApi({
      "GET /api/auth/config/": {},
      "POST /api/auth/dev-login/": {},
      "POST /api/auth/logout/": { status: 204, body: null },
      "GET /api/teas/1/": {},
      "PATCH /api/teas/1/": {},
      "DELETE /api/teas/1/": { status: 204, body: null },
      "GET /api/sessions/": [],
      "GET /api/sessions/2/": {},
      "PATCH /api/sessions/2/": {},
    });
    await api.auth.config();
    await api.auth.devLogin("a@b.co");
    await api.auth.logout();
    await api.teas.get(1);
    await api.teas.update(1, { name: "x" });
    await api.teas.remove(1);
    await api.sessions.list();
    await api.sessions.get(2);
    await api.sessions.update(2, { rating: 3 });
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      "GET /api/auth/config/",
      "POST /api/auth/dev-login/",
      "POST /api/auth/logout/",
      "GET /api/teas/1/",
      "PATCH /api/teas/1/",
      "DELETE /api/teas/1/",
      "GET /api/sessions/",
      "GET /api/sessions/2/",
      "PATCH /api/sessions/2/",
    ]);
    expect(calls[1].body).toEqual({ email: "a@b.co", name: "" });
  });
});
