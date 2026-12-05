import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";

const AuthContext = createContext(null);

// Keeps the login token and the logged-in user in one place for every page.
export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(Boolean(localStorage.getItem("token")));

  const refreshUser = useCallback(async () => {
    if (!localStorage.getItem("token")) return null;
    try {
      const { data } = await api.get("/users/me");
      setUser(data);
      return data;
    } catch {
      return null;
    } finally {
      setLoadingUser(false);
    }
  }, []);

  const login = useCallback((newToken, newUser) => {
    localStorage.setItem("token", newToken);
    localStorage.setItem("userEmail", newUser.email);
    setToken(newToken);
    setUser(newUser);
    setLoadingUser(false);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("userEmail");
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    if (token && !user) refreshUser();
  }, [token, user, refreshUser]);

  useEffect(() => {
    const onExpired = () => logout();
    window.addEventListener("auth:expired", onExpired);
    return () => window.removeEventListener("auth:expired", onExpired);
  }, [logout]);

  const value = useMemo(
    () => ({ token, user, loadingUser, isLoggedIn: Boolean(token), login, logout, refreshUser, setUser }),
    [token, user, loadingUser, login, logout, refreshUser]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
