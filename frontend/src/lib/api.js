import axios from "axios";
import { API_URL } from "../config";

// One axios instance for the whole app: adds the login token to every request
// and signs the user out if the server says the session has expired.
export const api = axios.create({ baseURL: `${API_URL}/api` });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const url = error.config?.url || "";
    if (error.response?.status === 401 && !url.startsWith("/auth/")) {
      window.dispatchEvent(new Event("auth:expired"));
    }
    return Promise.reject(error);
  }
);

// Turns any request error into a sentence we can show the user.
export function errorMessage(error, fallback = "Something went wrong. Try again.") {
  if (!error?.response) return "Can't reach the server. Check that the backend is running.";
  return error.response.data?.message || fallback;
}
