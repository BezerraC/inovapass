const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export const getAuthToken = () => {
  if (typeof window !== "undefined") {
    return localStorage.getItem("inova_token");
  }
  return null;
};

export const setAuthToken = (token) => {
  if (typeof window !== "undefined") {
    if (token) {
      localStorage.setItem("inova_token", token);
    } else {
      localStorage.removeItem("inova_token");
    }
  }
};

export const getUserInfo = () => {
  if (typeof window !== "undefined") {
    const user = localStorage.getItem("inova_user");
    return user ? JSON.parse(user) : null;
  }
  return null;
};

export const setUserInfo = (user) => {
  if (typeof window !== "undefined") {
    if (user) {
      localStorage.setItem("inova_user", JSON.stringify(user));
    } else {
      localStorage.removeItem("inova_user");
    }
  }
};

export const logout = () => {
  setAuthToken(null);
  setUserInfo(null);
  if (typeof window !== "undefined") {
    window.location.href = "/";
  }
};

export const apiRequest = async (endpoint, options = {}) => {
  const token = getAuthToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    // Session expired or invalid
    setAuthToken(null);
    setUserInfo(null);
    if (typeof window !== "undefined" && window.location.pathname !== "/") {
      window.location.href = "/";
    }
    throw new Error("Sessão expirada. Faça login novamente.");
  }

  const data = await response.json();
  
  if (!response.ok) {
    throw new Error(data.detail || "Ocorreu um erro no servidor.");
  }

  return data;
};
