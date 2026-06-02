import { useEffect, useState } from "react";

const STORAGE_KEY = "smart-tarp-auth";

const readStoredAuth = () => {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch (error) {
    window.localStorage.removeItem(STORAGE_KEY);
    return null;
  }
};

export default function useAuth() {
  const [auth, setAuthState] = useState(readStoredAuth);

  const setAuth = (nextAuth) => {
    setAuthState(nextAuth);
  };

  const logout = () => {
    setAuthState(null);
  };

  useEffect(() => {
    if (auth?.token && auth?.user) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
      return;
    }

    window.localStorage.removeItem(STORAGE_KEY);
  }, [auth]);

  return {
    auth,
    setAuth,
    logout
  };
}
