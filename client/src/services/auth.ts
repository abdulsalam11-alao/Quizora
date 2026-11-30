import { api } from "./api";

export interface GuestSession {
  name: string;
  sessionId: string;
  username?: string | null;
}

export async function createGuestSession(name: string) {
  return api<{ user: GuestSession }>("/auth/guest", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export async function registerAccount(username: string, password: string) {
  return api<{ user: GuestSession }>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export async function loginAccount(username: string, password: string) {
  return api<{ user: GuestSession }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export async function getGuestSession() {
  return api<{ user: GuestSession }>("/auth/session");
}

export async function endGuestSession() {
  return api<void>("/auth/logout", { method: "POST" });
}
