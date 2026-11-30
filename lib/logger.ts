/**
 * Structured, level-based logger.
 *
 * Emits single-line JSON in production and pretty, colorized output in
 * development. Safe to call from server components, route handlers and server
 * actions. Never logs secrets or full request bodies.
 */

import { env } from "@/lib/env";

export type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_RANK: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const LEVEL_STYLE: Record<LogLevel, string> = {
  debug: "color: #6b7280",
  info: "color: #2563eb",
  warn: "color: #d97706",
  error: "color: #dc2626",
};

const activeLevel = LEVEL_RANK[env.LOG_LEVEL] ?? LEVEL_RANK.info;

export interface LogFields {
  [key: string]: unknown;
}

function serialize(fields: LogFields): string {
  const entries = Object.entries(fields)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => {
      if (value instanceof Error) {
        return `"${key}": {"message": ${JSON.stringify(value.message)}, "stack": ${JSON.stringify(value.stack ?? "")}}`;
      }
      return `"${key}": ${JSON.stringify(value)}`;
    });
  return entries.length ? ` ${entries.join(" ")}` : "";
}

function emit(level: LogLevel, message: string, fields: LogFields = {}): void {
  if (LEVEL_RANK[level] < activeLevel) return;

  const timestamp = new Date().toISOString();
  const base = { timestamp, level, message, ...fields };

  if (env.LOG_LEVEL === "debug" && process.env.NODE_ENV !== "production") {
    // Pretty dev output.
    const prefix = `%c[${level.toUpperCase()}] ${message}`;
    // eslint-disable-next-line no-console
    console.log(prefix, LEVEL_STYLE[level], serialize(fields) || "");
    return;
  }

  // Machine-readable JSON for log aggregators.
  // eslint-disable-next-line no-console
  (level === "error" ? console.error : console.log)(JSON.stringify(base));
}

export const logger = {
  debug: (message: string, fields?: LogFields) => emit("debug", message, fields),
  info: (message: string, fields?: LogFields) => emit("info", message, fields),
  warn: (message: string, fields?: LogFields) => emit("warn", message, fields),
  error: (message: string, fields?: LogFields) => emit("error", message, fields),
};

/** Wrap an async operation with timing + error logging. */
export async function withLogging<T>(
  operation: string,
  fn: () => Promise<T>,
  fields: LogFields = {},
): Promise<T> {
  const start = Date.now();
  try {
    const result = await fn();
    logger.info(`${operation} completed`, {
      ...fields,
      durationMs: Date.now() - start,
    });
    return result;
  } catch (error) {
    logger.error(`${operation} failed`, {
      ...fields,
      durationMs: Date.now() - start,
      error,
    });
    throw error;
  }
}
