type LogLevel = "info" | "warn" | "error" | "debug";

interface LogPayload {
  level: LogLevel;
  message: string;
  context?: string;
  meta?: Record<string, unknown>;
  timestamp: string;
}

function formatLog(payload: LogPayload): string {
  return JSON.stringify(payload);
}

export const logger = {
  info(message: string, context?: string, meta?: Record<string, unknown>) {
    console.info(
      formatLog({
        level: "info",
        message,
        context,
        meta,
        timestamp: new Date().toISOString(),
      }),
    );
  },
  warn(message: string, context?: string, meta?: Record<string, unknown>) {
    console.warn(
      formatLog({
        level: "warn",
        message,
        context,
        meta,
        timestamp: new Date().toISOString(),
      }),
    );
  },
  error(message: string, context?: string, meta?: Record<string, unknown>) {
    console.error(
      formatLog({
        level: "error",
        message,
        context,
        meta,
        timestamp: new Date().toISOString(),
      }),
    );
  },
  debug(message: string, context?: string, meta?: Record<string, unknown>) {
    if (process.env.NODE_ENV !== "production") {
      console.debug(
        formatLog({
          level: "debug",
          message,
          context,
          meta,
          timestamp: new Date().toISOString(),
        }),
      );
    }
  },
};
