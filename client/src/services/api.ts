export const API_BASE = (import.meta.env.VITE_API_URL ?? "") + "/api";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isForm = init.body instanceof FormData;
  const res = await fetch(API_BASE + path, {
    credentials: "include", // httpOnly session cookie
    ...init,
    headers: { ...(isForm ? {} : { "Content-Type": "application/json" }), ...init.headers },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message = data?.error?.message ?? (
      res.status >= 500 ? "The service is temporarily unavailable. Please try again." : "Request failed."
    );
    throw new ApiError(res.status, data?.error?.code ?? "ERROR", message);
  }
  return data as T;
}

export function uploadFile<T>(path: string, file: File, onProgress: (progress: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", API_BASE + path);
    request.withCredentials = true;
    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    });
    request.addEventListener("load", () => {
      let data: { error?: { code?: string; message?: string } } | T | null = null;
      try {
        data = JSON.parse(request.responseText) as typeof data;
      } catch {
        data = null;
      }

      if (request.status < 200 || request.status >= 300) {
        const error = data as { error?: { code?: string; message?: string } } | null;
        const message = error?.error?.message ?? (
          request.status >= 500 ? "The service is temporarily unavailable. Please try again." : "Upload failed."
        );
        reject(new ApiError(request.status, error?.error?.code ?? "UPLOAD_FAILED", message));
        return;
      }

      if (data === null) {
        reject(new ApiError(request.status, "INVALID_RESPONSE", "Quizora returned an invalid upload response."));
        return;
      }
      resolve(data as T);
    });
    request.addEventListener("error", () => {
      reject(new ApiError(0, "NETWORK_ERROR", "Could not reach Quizora. Check your connection and try again."));
    });
    const form = new FormData();
    form.append("file", file);
    request.send(form);
  });
}
