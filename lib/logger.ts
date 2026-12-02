import crypto from "crypto";

type LogLevel = "info" | "warn" | "error" | "debug";

interface LogPayload {
  level: LogLevel;
  message: string;
  requestId: string;
  context?: string;
  meta?: Record<string, unknown>;
  timestamp: string;
}

const REDACTED_KEYS = new Set([
  "prompt",
  "userprompt",
  "systemprompt",
  "content",
  "message",
  "email",
  "password",
  "token",
  "secret",
  "authorization",
  "cookie",
]);

function sanitizeMeta(
  meta?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (REDACTED_KEYS.has(k.toLowerCase())) {
      clean[k] = "[REDACTED]";
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

export function getRequestId(request?: Request): string {
  const headerId = request?.headers.get("x-request-id")?.trim();
  if (headerId && headerId.length <= 64) return headerId;
  return crypto.randomUUID();
}

function formatLog(payload: LogPayload): string {
  return JSON.stringify(payload);
}

export const logger = {
  info(message: string, context?: string, meta?: Record<string, unknown>) {
    const requestId =
      typeof meta?.requestId === "string" ? meta.requestId : crypto.randomUUID();
    console.info(
      formatLog({
        level: "info",
        message,
        requestId,
        context,
        meta: sanitizeMeta(meta),
        timestamp: new Date().toISOString(),
      }),
    );
  },
  warn(message: string, context?: string, meta?: Record<string, unknown>) {
    const requestId =
      typeof meta?.requestId === "string" ? meta.requestId : crypto.randomUUID();
    console.warn(
      formatLog({
        level: "warn",
        message,
        requestId,
        context,
        meta: sanitizeMeta(meta),
        timestamp: new Date().toISOString(),
      }),
    );
  },
  error(message: string, context?: string, meta?: Record<string, unknown>) {
    const requestId =
      typeof meta?.requestId === "string" ? meta.requestId : crypto.randomUUID();
    console.error(
      formatLog({
        level: "error",
        message,
        requestId,
        context,
        meta: sanitizeMeta(meta),
        timestamp: new Date().toISOString(),
      }),
    );
  },
  debug(message: string, context?: string, meta?: Record<string, unknown>) {
    if (process.env.NODE_ENV !== "production") {
      const requestId =
        typeof meta?.requestId === "string"
          ? meta.requestId
          : crypto.randomUUID();
      console.debug(
        formatLog({
          level: "debug",
          message,
          requestId,
          context,
          meta: sanitizeMeta(meta),
          timestamp: new Date().toISOString(),
        }),
      );
    }
  },
};
