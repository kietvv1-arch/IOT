import axios from "axios";

const normalizeBaseUrl = (url) => url.replace(/\/+$/, "");

const rewriteLocalhostForBrowserHost = (url) => {
  if (typeof window === "undefined") {
    return url;
  }

  const pageHost = window.location.hostname;
  if (pageHost === "localhost" || pageHost === "127.0.0.1") {
    return url;
  }

  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      parsed.hostname = pageHost;
      return parsed.toString();
    }
  } catch (error) {
    return url;
  }

  return url;
};

const getFallbackBaseUrls = () => {
  const configuredUrl = import.meta.env.VITE_API_URL;
  if (typeof window === "undefined") {
    return [configuredUrl ? normalizeBaseUrl(configuredUrl) : "/api"];
  }

  const { protocol, hostname, port } = window.location;
  const urls = [];

  if (configuredUrl) {
    urls.push(rewriteLocalhostForBrowserHost(configuredUrl));
  }

  urls.push("/api");

  if (port !== "4000") {
    urls.push(`${protocol}//${hostname}:4000/api`);
  }

  if (hostname !== "localhost" && hostname !== "127.0.0.1") {
    urls.push("http://localhost:4000/api");
  }

  return [...new Set(urls.map(normalizeBaseUrl))];
};

const apiBaseUrls = getFallbackBaseUrls();

const api = axios.create({
  baseURL: apiBaseUrls[0],
  timeout: 8000
});

const createAuthHeaders = (token) => ({
  Authorization: `Bearer ${token}`
});

const requestWithFallback = async (request) => {
  let lastError;

  for (const baseURL of apiBaseUrls) {
    try {
      api.defaults.baseURL = baseURL;
      return await request();
    } catch (error) {
      lastError = error;

      const status = error.response?.status;
      if (status && status < 500 && status !== 404) {
        throw error;
      }
    }
  }

  throw lastError;
};

export const login = async ({ username, password }) => {
  const response = await requestWithFallback(() => api.post("/auth/login", { username, password }));
  return response.data.data;
};

export const fetchSystemState = async (token) => {
  const response = await requestWithFallback(() =>
    api.get("/state", {
      headers: createAuthHeaders(token)
    })
  );
  return response.data.data;
};

export const sendSystemCommand = async (command, token) => {
  const response = await requestWithFallback(() =>
    api.post("/control", { command }, {
      headers: createAuthHeaders(token)
    })
  );
  return response.data;
};

export const updateSystemSettings = async (settings, token) => {
  const response = await requestWithFallback(() =>
    api.put("/settings", settings, {
      headers: createAuthHeaders(token)
    })
  );
  return response.data;
};

export default api;
