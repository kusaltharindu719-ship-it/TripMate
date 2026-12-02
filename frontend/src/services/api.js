const hostname = globalThis.location?.hostname;
const localApi = ["localhost", "127.0.0.1"].includes(hostname) ? `http://${hostname}:8000` : "";
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || localApi).replace(/\/$/, "");

let accessToken = null;
let session = { status: "loading", user: null };
let pendingRefresh;
let sessionQueue = Promise.resolve();
let sessionVersion = 0;
const listeners = new Set();

export const getSession = () => session;
export function subscribeSession(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function publish(status, data) {
  accessToken = data?.access_token || null;
  session = { status, user: data?.user || null };
  for (const listener of listeners) listener();
}

function sessionOperation(operation) {
  const task = sessionQueue.then(() =>
    navigator.locks ? navigator.locks.request("tripmate-session", operation) : operation()
  );
  sessionQueue = task.catch(() => {});
  return task;
}

function parseMessage(data, fallback) {
  if (typeof data?.detail === "string") return data.detail;
  if (data?.detail?.message) return data.detail.message;
  if (Array.isArray(data?.detail)) {
    return data.detail.map(({ msg }) => msg).filter(Boolean).join(" ") || fallback;
  }
  return data?.message || fallback;
}

async function request(path, options) {
  const response = await fetch(`${API_BASE_URL}${path}`, options);
  const type = response.headers.get("content-type") || "";
  const data = type.includes("application/json") ? await response.json() : null;
  options.signal?.throwIfAborted();
  if (!response.ok) {
    const error = new Error(parseMessage(data, `Request failed (${response.status}).`));
    error.status = response.status;
    error.code = data?.detail?.code;
    throw error;
  }
  return data;
}

export function authRequest(path, payload, sessionCookie = false) {
  return request(`/auth/${path}`, {
    method: "POST",
    credentials: sessionCookie ? "include" : "omit",
    headers: { "Content-Type": "application/json", "X-TripMate-Auth": "1" },
    body: JSON.stringify(payload ?? {}),
  });
}

export function restoreSession() {
  if (!pendingRefresh) {
    pendingRefresh = sessionOperation(async () => {
      try {
        const data = await authRequest("refresh", null, true);
        if (session.user && session.user.id !== data.user.id) sessionVersion++;
        publish("authenticated", data);
      } catch (error) {
        if (error.status === 401 || error.status === 403) {
          publish("anonymous");
        } else {
          if (!accessToken) publish("unavailable");
          throw error;
        }
      }
    }).finally(() => { pendingRefresh = undefined; });
  }
  return pendingRefresh;
}

export async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const send = () => {
    if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
    return request(path, { ...options, headers });
  };
  const attemptedToken = accessToken;
  const attemptedVersion = sessionVersion;
  try {
    return await send();
  } catch (error) {
    if (error.status !== 401) throw error;
    if (sessionVersion !== attemptedVersion) throw error;
    if (accessToken === attemptedToken) await restoreSession();
    options.signal?.throwIfAborted();
    if (sessionVersion !== attemptedVersion) {
      throw new Error("Your session changed. Please try again.", { cause: error });
    }
    if (!accessToken) throw new Error("Your session expired. Please sign in again.", { cause: error });
    const retryToken = accessToken;
    try {
      return await send();
    } catch (retryError) {
      if (retryError.status === 401) {
        if (sessionVersion === attemptedVersion && accessToken === retryToken) publish("anonymous");
        throw new Error("Your session expired. Please sign in again.", { cause: retryError });
      }
      throw retryError;
    }
  }
}

export function loginUser(email, password) {
  return sessionOperation(async () => {
    const data = await authRequest("login", { email, password }, true);
    sessionVersion++;
    publish("authenticated", data);
    return data.user;
  });
}

export const getCurrentUser = (options) => apiFetch("/auth/me", options);

export function logoutUser() {
  return sessionOperation(async () => {
    try {
      await authRequest("logout", null, true);
    } finally {
      sessionVersion++;
      publish("anonymous");
    }
  });
}
