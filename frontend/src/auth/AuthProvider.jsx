import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { api } from "@/api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: "loading", user: null, config: null, error: null });

  const refresh = useCallback(async () => {
    try {
      const config = await api.auth.config();
      setState({ status: config.user ? "signedIn" : "signedOut", user: config.user, config, error: null });
    } catch (error) {
      setState({ status: "error", user: null, config: null, error });
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const signInWithGoogle = useCallback(async (credential) => {
    const user = await api.auth.google(credential);
    setState((s) => ({ ...s, status: "signedIn", user }));
    return user;
  }, []);

  const signInDev = useCallback(async (email, name) => {
    const user = await api.auth.devLogin(email, name);
    setState((s) => ({ ...s, status: "signedIn", user }));
    return user;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      window.google?.accounts?.id?.disableAutoSelect?.();
      // Fetch a fresh config so a new CSRF cookie is issued for the next login.
      await refresh();
    }
  }, [refresh]);

  const value = useMemo(
    () => ({ ...state, refresh, signInWithGoogle, signInDev, signOut }),
    [state, refresh, signInWithGoogle, signInDev, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
