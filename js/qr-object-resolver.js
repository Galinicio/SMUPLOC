/* Interpreta QR Codes de sensores com identificador individual de 16 caracteres. */
(() => {
  const SENSITIVE_KEY = /(pass(word)?|token|secret|authorization|credential|api[_-]?key|cpf|phone|telefone)/i;

  function resolveObjectId(payload) {
    if (typeof payload !== "string" || payload.length > 2000) return { status: "unconfirmed", idObj: null };
    let parsed;
    try { parsed = JSON.parse(payload); } catch (_) { return { status: "unconfirmed", idObj: null }; }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) ||
        !Object.prototype.hasOwnProperty.call(parsed, "ID_OBJ")) {
      return { status: "unconfirmed", idObj: null };
    }
    const raw = parsed.ID_OBJ;
    const numeric = typeof raw === "number" ? raw :
      (typeof raw === "string" && /^\\d+$/.test(raw) ? Number(raw) : NaN);
    if (!Number.isSafeInteger(numeric) || numeric <= 0) return { status: "invalid-id", idObj: null };
    return { status: "explicit-id-obj", idObj: numeric };
  }

  function parseSensorQr(payload) {
    if (typeof payload !== "string" || !payload.trim() || payload.length > 2000) {
      return { status: "invalid-payload", identifier: null };
    }
    // QR Codes reais usam pipe (|) entre campos; outros podem usar espaços ou tabulações.
    // Não dividir por hífen ou '+', pois esses caracteres fazem parte dos modelos.
    const parts = payload.trim().split(/[\\s|]+/).filter(Boolean);
    const matches = [];
    for (let index = 0; index < parts.length; index += 1) {
      if (/^[A-Za-z0-9]{16}$/.test(parts[index])) matches.push(index);
    }
    if (matches.length === 0) return { status: "identifier-not-found", identifier: null };
    if (matches.length > 1) return { status: "ambiguous-identifier", identifier: null };
    const index = matches[0];
    return {
      status: "sensor-identifier",
      identifier: parts[index],
      sensorType: parts.slice(0, index).join(" ") || null,
      additionalInfo: parts.slice(index + 1).join(" "),
      rawPayload: payload.trim()
    };
  }

  function sanitizePayload(payload) {
    const raw = String(payload ?? "").slice(0, 2000);
    if (/^WIFI:/i.test(raw)) return raw.replace(/(;P:)[^;]*/i, "$1[REDACTED]");
    try {
      const parsed = JSON.parse(raw);
      const redact = value => {
        if (Array.isArray(value)) return value.map(redact);
        if (!value || typeof value !== "object") return value;
        return Object.fromEntries(Object.entries(value).map(([key, item]) =>
          [key, SENSITIVE_KEY.test(key) ? "[REDACTED]" : redact(item)]));
      };
      return JSON.stringify(redact(parsed));
    } catch (_) {}
    try {
      const url = new URL(raw);
      for (const key of [...url.searchParams.keys()]) {
        if (SENSITIVE_KEY.test(key)) url.searchParams.set(key, "[REDACTED]");
      }
      return url.toString();
    } catch (_) { return raw; }
  }

  window.SmupQrResolver = Object.freeze({
    resolveObjectId,
    parseSensorQr,
    sanitizePayload,
    isWifiPayload: payload => /^WIFI:/i.test(String(payload ?? "").trim())
  });
})();
