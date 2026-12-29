import axios from "axios";

export const AUTH_EXPIRED_EVENT = "qtechx:auth-expired";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api"
});

const PUBLIC_AUTH_PATHS = ["/auth/login", "/auth/register", "/auth/google"];

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = String(error.config?.url || "");
    const isPublicAuthCall = PUBLIC_AUTH_PATHS.some((path) => url.includes(path));
    const authHeader = error.config?.headers?.Authorization || error.config?.headers?.authorization;

    if (status === 401 && !isPublicAuthCall && authHeader && localStorage.getItem("token")) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }

    return Promise.reject(error);
  },
);

export default api;