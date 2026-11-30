/**
 * Núcleo determinístico de localização assistida.
 * Combina origem manual/QR com deslocamento estimado por passos.
 * A margem de erro é heurística, não uma precisão medida pelo aparelho.
 */
const IndoorPositioning = (() => {
  const MAX_ERROR_M = 15;
  const SOURCES = {
    "qr-environment": "QR do ambiente",
    "qr-anchor": "QR de referência espacial",
    manual: "posição marcada manualmente",
    pdr: "estimativa por passos"
  };
  const valid = value => value !== null && value !== undefined && !(typeof value === 'string' && value.trim() === '') && Number.isFinite(Number(value));
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const round = (value, places = 3) => Number(Number(value).toFixed(places));

  function criar(position, source = "manual", now = Date.now()) {
    if (!position || !valid(position.x) || !valid(position.z)) return null;
    const origin = Object.prototype.hasOwnProperty.call(SOURCES, source) ? source : "manual";
    const fromQr = origin === "qr-environment" || origin === "qr-anchor";
    return {
      x: round(Number(position.x)), z: round(Number(position.z)),
      steps: 0, stepsSinceAnchor: 0, distanceSinceAnchorM: 0, totalDistanceM: 0,
      errorM: fromQr ? 0.2 : 0.8, source: origin, anchorCount: 0,
      lastAnchorId: null, lastAnchorAt: null, updatedAt: Number(now) || Date.now()
    };
  }

  function aplicarPasso(input, headingDegrees, strideLength = 0.65, headingOffset = 0, now = Date.now()) {
    if (!input || !valid(input.x) || !valid(input.z)) return { ok: false, reason: "Origem de posição inválida." };
    if (!valid(headingDegrees)) return { ok: false, reason: "Orientação indisponível." };
    const stride = Number(strideLength);
    if (!Number.isFinite(stride) || stride < 0.3 || stride > 1.2) return { ok: false, reason: "Comprimento do passo fora do intervalo permitido." };
    const offset = valid(headingOffset) ? Number(headingOffset) : 0;
    const heading = ((Number(headingDegrees) - offset) % 360 + 360) % 360;
    const radians = heading * Math.PI / 180;
    const dx = Math.sin(radians) * stride, dz = -Math.cos(radians) * stride;
    return { ok: true, state: {
      ...input, x: round(Number(input.x) + dx), z: round(Number(input.z) + dz),
      steps: Math.max(0, Number(input.steps) || 0) + 1,
      stepsSinceAnchor: Math.max(0, Number(input.stepsSinceAnchor) || 0) + 1,
      distanceSinceAnchorM: round((Number(input.distanceSinceAnchorM) || 0) + stride),
      totalDistanceM: round((Number(input.totalDistanceM) || 0) + stride),
      errorM: round(clamp((Number(input.errorM) || 0.8) + Math.max(0.04, stride * 0.07), 0.2, MAX_ERROR_M), 2),
      source: "pdr", updatedAt: Number(now) || Date.now()
    }};
  }

  function corrigirPorAncora(input, anchor, now = Date.now()) {
    if (!anchor || !valid(anchor.x) || !valid(anchor.z)) return { ok: false, reason: "Coordenadas da referência inválidas." };
    const base = input && valid(input.x) && valid(input.z) ? input : criar(anchor, "qr-anchor", now);
    return { ok: true, state: {
      ...base, x: round(Number(anchor.x)), z: round(Number(anchor.z)),
      stepsSinceAnchor: 0, distanceSinceAnchorM: 0, errorM: 0.2, source: "qr-anchor",
      anchorCount: Math.max(0, Number(base && base.anchorCount) || 0) + 1,
      lastAnchorId: String(anchor.id || anchor.anchorId || "").slice(0, 160) || null,
      lastAnchorAt: Number(now) || Date.now(), updatedAt: Number(now) || Date.now()
    }};
  }

  function corrigirManualmente(position, now = Date.now()) {
    const state = criar(position, "manual", now);
    return state ? { ok: true, state } : { ok: false, reason: "Coordenadas manuais inválidas." };
  }

  function suavizarDirecao(previous, next, alpha = 0.25) {
    if (!valid(next)) return valid(previous) ? ((Number(previous) % 360) + 360) % 360 : null;
    const current = ((Number(next) % 360) + 360) % 360;
    if (!valid(previous)) return current;
    const prior = ((Number(previous) % 360) + 360) % 360;
    const weight = clamp(Number(alpha) || 0.25, 0.01, 1);
    const delta = ((current - prior + 540) % 360) - 180;
    return ((prior + delta * weight) % 360 + 360) % 360;
  }

  function calibrarComprimentoPasso(steps, distanceM) {
    const count = Number(steps), distance = Number(distanceM);
    if (!Number.isInteger(count) || count < 3 || count > 10000) return { ok: false, reason: "Informe pelo menos 3 passos contados." };
    if (!Number.isFinite(distance) || distance <= 0 || distance > 5000) return { ok: false, reason: "Informe uma distância medida maior que zero." };
    const strideLength = distance / count;
    if (strideLength < 0.3 || strideLength > 1.2) return { ok: false, reason: "O resultado ficou fora de 0,30 m a 1,20 m por passo. Confira a contagem e a distância." };
    return { ok: true, strideLength: round(strideLength, 3) };
  }

  function resumo(state) {
    if (!state) return "Posição ainda não inicializada.";
    const origin = SOURCES[state.source] || "posição estimada";
    const error = valid(state.errorM) ? Number(state.errorM).toFixed(1) : "—";
    const steps = Math.max(0, Number(state.stepsSinceAnchor) || 0);
    return origin + " · " + steps + " passo(s) desde a última referência · incerteza heurística ±" + error + " m";
  }

  return { criar, aplicarPasso, corrigirPorAncora, corrigirManualmente, suavizarDirecao, calibrarComprimentoPasso, resumo, MAX_ERROR_M };
})();
