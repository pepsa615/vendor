export interface ApiError {
  code: string;
  message: string;
  requestId: string;
  details?: Record<string, unknown>;
}
function resolveBaseUrl(): string {
  if (typeof window !== "undefined" && window.location) {
    const host = window.location.hostname;
    if (host === "vendor-sandbox.pepsa.co" || host.includes("sandbox")) {
      return "https://vendorsandbox-api.pepsa.co/api/v1";
    }
    if (
      host === "vendor.pepsa.co" ||
      (!host.includes("localhost") &&
        !host.includes("127.0.0.1") &&
        host.endsWith("pepsa.co"))
    ) {
      return "https://vendor-api.pepsa.co/api/v1";
    }
  }
  return import.meta.env.VITE_API_URL ?? "http://localhost:3000/api/v1";
}

const baseUrl = resolveBaseUrl();
let accessToken: string | null = null;
let refreshPromise: Promise<boolean> | null = null;
export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

async function refresh(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${baseUrl}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: {
        accept: "application/json",
        "x-request-id": crypto.randomUUID(),
      },
    })
      .then(async (response) => {
        if (!response.ok) {
          accessToken = null;
          return false;
        }
        const body = (await response.json()) as { accessToken: string };
        accessToken = body.accessToken;
        return true;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function bootstrapSession<T>(): Promise<T | null> {
  if (!(await refresh())) return null;
  return apiRequest<T>("/auth/me", { retryAuth: false });
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit & {
    token?: string;
    signal?: AbortSignal;
    retryAuth?: boolean;
  } = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("accept", "application/json");
  headers.set("x-request-id", crypto.randomUUID());
  const token = init.token ?? accessToken;
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (
    init.body &&
    !(init.body instanceof FormData) &&
    !headers.has("content-type")
  )
    headers.set("content-type", "application/json");
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });
  if (
    response.status === 401 &&
    init.retryAuth !== false &&
    !path.startsWith("/auth/")
  ) {
    if (await refresh())
      return apiRequest<T>(path, { ...init, retryAuth: false });
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      error?: ApiError;
    } | null;
    throw (
      body?.error ?? {
        code: "NETWORK_ERROR",
        message: "Request failed",
        requestId: response.headers.get("x-request-id") ?? "unknown",
      }
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function apiDownload(path: string): Promise<Blob> {
  const headers = new Headers({
    accept: "application/pdf,image/svg+xml,text/csv",
    "x-request-id": crypto.randomUUID(),
  });
  if (accessToken) headers.set("authorization", `Bearer ${accessToken}`);
  let response = await fetch(`${baseUrl}${path}`, {
    headers,
    credentials: "include",
  });
  if (response.status === 401 && (await refresh())) {
    if (accessToken) headers.set("authorization", `Bearer ${accessToken}`);
    response = await fetch(`${baseUrl}${path}`, {
      headers,
      credentials: "include",
    });
  }
  if (!response.ok) throw new Error("Unable to download file");
  return response.blob();
}

/** Multipart upload with real progress reporting (fetch cannot report it). */
export function apiUpload<T>(
  path: string,
  body: FormData,
  onProgress: (percent: number) => void,
): Promise<T> {
  const send = (retryAuth: boolean): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${baseUrl}${path}`);
      xhr.withCredentials = true;
      xhr.setRequestHeader("accept", "application/json");
      xhr.setRequestHeader("x-request-id", crypto.randomUUID());
      if (accessToken)
        xhr.setRequestHeader("authorization", `Bearer ${accessToken}`);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable)
          onProgress(Math.round((event.loaded / event.total) * 100));
      };
      xhr.onerror = () =>
        reject({
          code: "NETWORK_ERROR",
          message: "Upload failed. Check your connection and try again.",
          requestId: "unknown",
        } satisfies ApiError);
      xhr.onload = () => {
        let parsed: { error?: ApiError } | null = null;
        try {
          parsed = JSON.parse(xhr.responseText) as { error?: ApiError };
        } catch {
          parsed = null;
        }
        if (xhr.status === 401 && retryAuth && !path.startsWith("/auth/")) {
          void refresh().then((ok) =>
            ok ? send(false).then(resolve, reject) : reject(parsed?.error),
          );
          return;
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(100);
          resolve(parsed as T);
        } else {
          reject(
            parsed?.error ??
              ({
                code: "NETWORK_ERROR",
                message: "Upload failed. Please try again.",
                requestId: "unknown",
              } satisfies ApiError),
          );
        }
      };
      xhr.send(body);
    });
  return send(true);
}
