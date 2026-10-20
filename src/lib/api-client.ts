import { http } from "@/lib/axios";

export const api = {
  async get<T>(path: string, params?: Record<string, string>): Promise<T> {
    return (await http.get<T>(path, { params })).data;
  },
  async post<T>(path: string, data: unknown): Promise<T> {
    return (await http.post<T>(path, data)).data;
  },
  async patch<T>(path: string, data: unknown): Promise<T> {
    return (await http.patch<T>(path, data)).data;
  },
};
