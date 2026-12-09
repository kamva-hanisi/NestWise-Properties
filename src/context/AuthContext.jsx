import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { changePassword as updatePassword, confirmEmailVerification, getMe, signIn, signUp } from "../services/api.js";

const AuthContext = createContext(null);
const TOKEN_KEY = "nestwise:token";
const USER_KEY = "nestwise:user";

const readUser = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readUser);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));

  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();
    getMe(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setUser(data.user);
        localStorage.setItem(USER_KEY, JSON.stringify(data.user));
      })
      .catch((error) => {
        if (controller.signal.aborted || error.status !== 401) return;
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        setToken("");
        setUser(null);
      });

    return () => controller.abort();
  }, [token]);

  const saveSession = (data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
  };

  const register = async (payload, options) => {
    const data = await signUp(payload, options);
    if (data.token) saveSession(data);
    return data;
  };

  const verifyEmail = async (payload) => {
    const data = await confirmEmailVerification(payload);
    saveSession(data);
    return data;
  };

  const login = async (payload, options) => {
    const data = await signIn(payload, options);
    saveSession(data);
    return data;
  };

  const changePassword = async (payload) => {
    const data = await updatePassword(payload);
    saveSession(data);
    return data;
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken("");
    setUser(null);
  };

  const updateUser = (nextUser) => {
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setUser(nextUser);
  };

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      register,
      verifyEmail,
      login,
      changePassword,
      logout,
      updateUser
    }),
    [user, token]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
