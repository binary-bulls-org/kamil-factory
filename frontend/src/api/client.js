/**
 * Thin JSON client for the Django API.
 * Uses the session cookie and sends the CSRF token on unsafe requests.
 */

export class ApiError extends Error {
  constructor(status, data) {
    super(ApiError.describe(status, data));
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }

  static describe(status, data) {
    if (data && typeof data === "object" && typeof data.detail === "string") return data.detail;
    return `Request failed (${status})`;
  }

  /** Field errors as { field: "first message" } for forms. */
  get fieldErrors() {
    if (!this.data || typeof this.data !== "object" || Array.isArray(this.data)) return {};
    const result = {};
    for (const [field, value] of Object.entries(this.data)) {
      if (field === "detail") continue;
      result[field] = Array.isArray(value) ? flatten(value)[0] : typeof value === "string" ? value : flatten(Object.values(value ?? {}))[0];
    }
    return result;
  }
}

function flatten(list) {
  return list.flatMap((item) => {
    if (Array.isArray(item)) return flatten(item);
    if (item && typeof item === "object") return flatten(Object.values(item));
    return [item];
  });
}

export function readCookie(name, cookieString = typeof document === "undefined" ? "" : document.cookie) {
  const match = cookieString.split(";").map((c) => c.trim()).find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function buildQuery(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.append(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export async function request(path, { method = "GET", body, params } = {}) {
  const headers = { Accept: "application/json" };
  const upper = method.toUpperCase();
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (!SAFE_METHODS.has(upper)) {
    const token = readCookie("csrftoken");
    if (token) headers["X-CSRFToken"] = token;
  }

  const response = await fetch(`/api${path}${buildQuery(params)}`, {
    method: upper,
    headers,
    credentials: "same-origin",
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (response.status === 204) return null;
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }
  if (!response.ok) throw new ApiError(response.status, data);
  return data;
}

async function requestBlob(path, params) {
  const response = await fetch(`/api${path}${buildQuery(params)}`, { credentials: "same-origin" });
  if (!response.ok) {
    let data = null;
    try {
      data = JSON.parse(await response.text());
    } catch {
      data = null;
    }
    throw new ApiError(response.status, data);
  }
  return response.blob();
}

export const api = {
  auth: {
    config: () => request("/auth/config/"),
    google: (credential) => request("/auth/google/", { method: "POST", body: { credential } }),
    devLogin: (email, name = "") => request("/auth/dev-login/", { method: "POST", body: { email, name } }),
    logout: () => request("/auth/logout/", { method: "POST" }),
  },
  teas: {
    list: (params) => request("/teas/", { params }),
    get: (id) => request(`/teas/${id}/`),
    create: (data) => request("/teas/", { method: "POST", body: data }),
    update: (id, data) => request(`/teas/${id}/`, { method: "PATCH", body: data }),
    remove: (id) => request(`/teas/${id}/`, { method: "DELETE" }),
  },
  sessions: {
    list: (params) => request("/sessions/", { params }),
    exportCsv: (params) => requestBlob("/sessions/export/", params),
    get: (id) => request(`/sessions/${id}/`),
    create: (data) => request("/sessions/", { method: "POST", body: data }),
    update: (id, data) => request(`/sessions/${id}/`, { method: "PATCH", body: data }),
    remove: (id) => request(`/sessions/${id}/`, { method: "DELETE" }),
  },
};
