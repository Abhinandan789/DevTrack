export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T | null;
  errors?: unknown;
};

type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

type RequestOptions = {
  body?: unknown;
  headers?: HeadersInit;
  skipAuthRedirect?: boolean;
};

function getBaseUrl() {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL;

  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_API_URL is not configured.");
  }

  return baseUrl;
}

function handleUnauthorized(): never {
  if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
    const redirect = encodeURIComponent(window.location.pathname);
    window.location.assign(`/login?redirect=${redirect}`);
  }

  throw new Error("Your session expired. Please log in again.");
}

async function performFetch(
  method: HttpMethod,
  path: string,
  options: RequestOptions = {},
): Promise<Response> {
  const headers = new Headers(options.headers);
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;

  let body: BodyInit | undefined;
  if (isFormData) {
    body = options.body as FormData;
  } else if (options.body !== undefined) {
    if (!headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    body = JSON.stringify(options.body);
  }

  try {
    return await fetch(`${getBaseUrl()}${path}`, {
      method,
      headers,
      body,
      credentials: "include",
    });
  } catch {
    throw new Error("Unable to reach the API right now.");
  }
}

async function parseResponseBody(response: Response): Promise<unknown> {
  const raw = await response.text();
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

async function request<T>(
  method: HttpMethod,
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const response = await performFetch(method, path, options);
  const data = await parseResponseBody(response);

  if (!response.ok) {
    if (response.status === 401 && !options.skipAuthRedirect) {
      handleUnauthorized();
    }

    const message =
      data && typeof data === "object" && "message" in data
        ? String(data.message)
        : `Request failed with status ${response.status}`;

    throw new ApiError(message, response.status);
  }

  return data as T;
}

async function requestBlob(
  path: string,
  options: Omit<RequestOptions, "body"> = {},
): Promise<Blob> {
  const response = await performFetch("GET", path, options);

  if (!response.ok) {
    if (response.status === 401 && !options.skipAuthRedirect) {
      handleUnauthorized();
    }

    const data = await parseResponseBody(response);
    const message =
      data && typeof data === "object" && "message" in data
        ? String(data.message)
        : `Download failed with status ${response.status}`;

    throw new ApiError(message, response.status);
  }

  return response.blob();
}

export const apiClient = {
  get: <T>(path: string, options?: Omit<RequestOptions, "body">) =>
    request<T>("GET", path, options),
  post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "body">) =>
    request<T>("POST", path, { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "body">) =>
    request<T>("PUT", path, { ...options, body }),
  delete: <T>(path: string, options?: Omit<RequestOptions, "body">) =>
    request<T>("DELETE", path, options),
  getBlob: (path: string, options?: Omit<RequestOptions, "body">) =>
    requestBlob(path, options),
};
