import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ApiError } from "@/services/api";
import {
  createGuestSession,
  endGuestSession,
  getGuestSession,
  GuestSession,
  loginAccount,
  registerAccount,
} from "@/services/auth";

type Status = "loading" | "authenticated" | "anonymous" | "error";
interface AuthContextValue {
  user: GuestSession | null;
  status: Status;
  error: string | null;
  refresh: () => Promise<void>;
  signIn: (name: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function messageFrom(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<GuestSession | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const { user: session } = await getGuestSession();
      setUser(session);
      setStatus("authenticated");
    } catch (requestError) {
      setUser(null);
      if (requestError instanceof ApiError && requestError.status === 401) {
        setStatus("anonymous");
        return;
      }
      setError(messageFrom(requestError));
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const signIn = useCallback(async (name: string) => {
    setError(null);
    try {
      const { user: session } = await createGuestSession(name);
      setUser(session);
      setStatus("authenticated");
    } catch (requestError) {
      setStatus("anonymous");
      setError(messageFrom(requestError));
      throw requestError;
    }
  }, []);

  const register = useCallback(async (username: string, password: string) => {
    setError(null);
    try {
      const { user: session } = await registerAccount(username, password);
      setUser(session);
      setStatus("authenticated");
    } catch (requestError) {
      setStatus("anonymous");
      setError(messageFrom(requestError));
      throw requestError;
    }
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    setError(null);
    try {
      const { user: session } = await loginAccount(username, password);
      setUser(session);
      setStatus("authenticated");
    } catch (requestError) {
      setStatus("anonymous");
      setError(messageFrom(requestError));
      throw requestError;
    }
  }, []);

  const signOut = useCallback(async () => {
    setError(null);
    try {
      await endGuestSession();
      setUser(null);
      setStatus("anonymous");
    } catch (requestError) {
      setError(messageFrom(requestError));
      throw requestError;
    }
  }, []);

  const value = useMemo(() => ({ user, status, error, refresh, signIn, register, login, signOut }), [
    user,
    status,
    error,
    refresh,
    signIn,
    register,
    login,
    signOut,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
