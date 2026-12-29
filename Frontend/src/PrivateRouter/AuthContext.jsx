import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { jwtDecode } from "jwt-decode";
import { AUTH_EXPIRED_EVENT } from "../api";

export const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

function isTokenExpired(token) {
  try {
    const payload = jwtDecode(token);
    if (typeof payload?.exp !== "number") return false;
    return payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

function clearStoredSession() {
  localStorage.removeItem("user");
  localStorage.removeItem("token");
}

function getStoredUser() {
  const token = localStorage.getItem("token");
  const storedUser = localStorage.getItem("user");
  if (!token || !storedUser) return null;
  if (isTokenExpired(token)) {
    clearStoredSession();
    return null;
  }

  try {
    const user = JSON.parse(storedUser);
    return user && typeof user === "object" && !Array.isArray(user) ? user : null;
  } catch (error) {
    console.error("Stored user session is invalid:", error);
    return null;
  }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(getStoredUser);
  const [loginOpen, setLoginOpen] = useState(false);
  const loading = false;

  useEffect(() => {
    const syncStoredSession = (event) => {
      if (event.key !== null && event.key !== "user" && event.key !== "token") return;
      setUser(getStoredUser());
    };
    const handleAuthExpired = () => {
      setUser(null);
      setLoginOpen(false);
    };

    window.addEventListener("storage", syncStoredSession);
    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    return () => {
      window.removeEventListener("storage", syncStoredSession);
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    };
  }, []);

  const login = useCallback((userData, token) => {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(userData));
    setUser(userData);
    setLoginOpen(false);
  }, []);

  const updateUser = useCallback((userData) => {
    localStorage.setItem("user", JSON.stringify(userData));
    setUser(userData);
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setLoginOpen(false);
    clearStoredSession();
  }, []);

  // Map user data for Header/Sidebar compatibility
  const profileName = user?.username || user?.name || "Admin";
  const role = user?.role || "admin";
  const email = user?.email || "";
  const phone = user?.phone || "";

  return (
    <AuthContext.Provider
      value={{
        user,
        updateUser,
        login,
        logout,
        loading,
        loginOpen,
        setLoginOpen,
        profileName,
        role,
        email,
        phone
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};