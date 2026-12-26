import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadOrganizations = useCallback(async () => {
    const response = await api.get("/organizations");
    setOrganizations(response.data);
    return response.data;
  }, []);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const token = localStorage.getItem("reviewguard_access_token");
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const response = await api.get("/auth/me");
        if (!active) return;
        setUser(response.data);
        if (response.data.role === "business") await loadOrganizations();
      } catch {
        localStorage.removeItem("reviewguard_access_token");
        if (active) {
          setUser(null);
          setOrganizations([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    restoreSession();
    return () => { active = false; };
  }, [loadOrganizations]);

  const acceptAuth = useCallback(async (data) => {
    localStorage.setItem("reviewguard_access_token", data.access_token);
    setUser(data.user);
    setOrganizations(data.organizations || []);
    localStorage.removeItem("reviewguard_org_id");
    return data.user;
  }, []);

  const login = useCallback(async (credentials) => {
    const { data } = await api.post("/auth/login", credentials);
    return acceptAuth(data);
  }, [acceptAuth]);

  const register = useCallback(async (payload) => {
    const { data } = await api.post("/auth/register", payload);
    return acceptAuth(data);
  }, [acceptAuth]);

  const updateProfile = useCallback(async (payload) => {
    const { data } = await api.patch("/auth/me", payload);
    setUser(data);
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem("reviewguard_access_token")) await api.post("/auth/logout");
    } catch {
      // Local token removal is authoritative for this stateless access-token setup.
    }
    localStorage.removeItem("reviewguard_access_token");
    localStorage.removeItem("reviewguard_org_id");
    setUser(null);
    setOrganizations([]);
  }, []);

  const value = useMemo(() => ({
    user, organizations, setOrganizations, loading, login, register, logout, loadOrganizations, updateProfile,
  }), [user, organizations, loading, login, register, logout, loadOrganizations, updateProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
