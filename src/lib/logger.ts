type LogLevel = "info" | "warn" | "error";

interface LogPayload {
  event: string;
  route?: string;
  userId?: string;
  durationMs?: number;
  status?: number;
  details?: Record<string, unknown>;
  error?: string;
}

function redactSecrets(value: unknown): unknown {
  if (typeof value === "string") {
    return value
      .replace(/AIza[0-9A-Za-z-_]{20,}/g, "[REDACTED_GEMINI_KEY]")
      .replace(/re_[0-9A-Za-z_]{16,}/g, "[REDACTED_RESEND_KEY]")
      .replace(/gsk_[0-9A-Za-z_]{16,}/g, "[REDACTED_KEY]")
      .replace(/eyJ[0-9A-Za-z_-]{20,}\.[0-9A-Za-z_-]{20,}\.[0-9A-Za-z_-]{20,}/g, "[REDACTED_JWT]");
  }
  if (Array.isArray(value)) {
    return value.map(redactSecrets);
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (/key|secret|token|password|authorization/i.test(k)) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redactSecrets(v);
      }
    }
    return out;
  }
  return value;
}

function writeLog(level: LogLevel, payload: LogPayload) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    service: "receiptradar-ai",
    ...(redactSecrets(payload) as Record<string, unknown>),
  };
  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (payload: LogPayload) => writeLog("info", payload),
  warn: (payload: LogPayload) => writeLog("warn", payload),
  error: (payload: LogPayload) => writeLog("error", payload),
};
