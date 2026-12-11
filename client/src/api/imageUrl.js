import { api } from "./axios";

export function imageUrl(path, fallback = "") {
  if (!path) return fallback;
  if (/^https?:\/\//i.test(path)) return path;
  if (path.startsWith("/images/")) return path;
  return new URL(path, api.defaults.baseURL.replace(/\/api\/?$/, "")).toString();
}
