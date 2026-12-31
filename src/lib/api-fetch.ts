export type ApiErrorCode =
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "payload_too_large"
  | "validation"
  | "rate_limited"
  | "server"
  | "network"
  | "timeout";

export interface ApiError {
  status: number;
  code: ApiErrorCode;
  message: string;
  requiresReauth?: boolean;
}

export type ApiResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; error: ApiError };

export interface ApiFetchOptions extends RequestInit {
  timeoutMs?: number;
}

function sanitizeServerMessage(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 220) return null;
  // Never surface stack traces, SQL errors, or raw JSON/HTML to the user
  if (
    trimmed.includes("\n    at ") ||
    trimmed.startsWith("<") ||
    /postgres|sql|jwt|secret|stack|supabase_service/i.test(trimmed)
  ) {
    return null;
  }
  return trimmed;
}

export function mapHttpStatusToError(
  status: number,
  serverPayload?: Record<string, unknown> | null
): ApiError {
  const safeServerMsg =
    sanitizeServerMessage(serverPayload?.error) ??
    sanitizeServerMessage(serverPayload?.message);
  const requiresReauth = Boolean(serverPayload?.requiresReauth);

  if (status === 401) {
    return {
      status,
      code: "unauthorized",
      message: requiresReauth
        ? safeServerMsg || "Please verify your session to continue."
        : "Your session expired. Sign in again.",
      requiresReauth,
    };
  }
  if (status === 403) {
    return {
      status,
      code: "forbidden",
      message: safeServerMsg || "You don't have access to this.",
    };
  }
  if (status === 404) {
    return {
      status,
      code: "not_found",
      message: safeServerMsg || "We couldn't find that.",
    };
  }
  if (status === 409) {
    return {
      status,
      code: "conflict",
      message:
        safeServerMsg || "This changed while you were editing. Refresh and try again.",
    };
  }
  if (status === 413 || status === 415) {
    return {
      status,
      code: "payload_too_large",
      message: safeServerMsg || "File too large or wrong type.",
    };
  }
  if (status === 422 || status === 400) {
    return {
      status,
      code: "validation",
      message: safeServerMsg || "Please check your details and try again.",
    };
  }
  if (status === 429) {
    return {
      status,
      code: "rate_limited",
      message: safeServerMsg || "Too many attempts. Wait a minute and try again.",
    };
  }
  return {
    status,
    code: "server",
    message: "Something went wrong on our side. Try again.",
  };
}

export async function apiFetch<T = unknown>(
  input: RequestInfo | URL,
  options: ApiFetchOptions = {}
): Promise<ApiResult<T>> {
  const { timeoutMs = 15_000, signal: externalSignal, ...fetchInit } = options;
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      return {
        ok: false,
        error: {
          status: 0,
          code: "network",
          message: "Something went wrong on our side. Try again.",
        },
      };
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    const res = await fetch(input, {
      ...fetchInit,
      signal: controller.signal,
    });
    const payload = (await res.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;

    if (!res.ok) {
      return {
        ok: false,
        error: mapHttpStatusToError(res.status, payload),
      };
    }

    return {
      ok: true,
      status: res.status,
      data: (payload ?? {}) as T,
    };
  } catch {
    return {
      ok: false,
      error: {
        status: 0,
        code: timedOut ? "timeout" : "network",
        message: timedOut
          ? "Request timed out. Check your connection and try again."
          : "Something went wrong on our side. Try again.",
      },
    };
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}
