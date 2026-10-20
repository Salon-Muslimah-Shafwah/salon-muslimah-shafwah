import axios from "axios";
import { httpErrorMessage } from "./http-errors";
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export function normalizeError(error: unknown): ApiError {
  if (!axios.isAxiosError(error)) return new ApiError("Terjadi kesalahan. Silakan coba lagi.", 0);
  const status = error.response?.status ?? 0;
  const serverMessage =
    typeof error.response?.data?.message === "string" ? error.response.data.message : undefined;
  const message = httpErrorMessage(status, error.code, serverMessage);
  return new ApiError(message, status);
}
export const http = axios.create({
  baseURL: "/api",
  timeout: 15000,
  headers: { "Content-Type": "application/json", Accept: "application/json" },
});
http.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(normalizeError(error)),
);
