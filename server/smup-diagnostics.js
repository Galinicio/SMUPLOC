const IDENTIFIER_KEY_PATTERN = /^[A-Za-z0-9]{16}$/;
const MAX_NODES = 5000;
const MAX_DEPTH = 6;
const SENSOR_FIELDS = new Set(['current', 'description', 'isOnline', 'symbol', 'icon']);
const SENSITIVE_KEY_PATTERN = /(pass(word)?|token|secret|authorization|credential|api[_-]?key|cpf|phone|telefone)/i;

/**
 * Returns only counts and a boolean. Never returns dynamic key names or values.
 */
export function summarizeSmupIdentifierShape(value, identifier) {
  const state = {
    nodes: 0,
    truncated: false,
    sixteenCharacterKeyCount: 0,
    identifierKeyMatch: false,
    sensorLikeObjectCount: 0
  };
  const visit = (item, depth) => {
    if (item === null || item === undefined || typeof item !== 'object') return;
    if (depth > MAX_DEPTH || state.nodes >= MAX_NODES) {
      state.truncated = true;
      return;
    }
    state.nodes += 1;
    if (Array.isArray(item)) {
      for (const child of item) {
        visit(child, depth + 1);
        if (state.truncated) break;
      }
      return;
    }

    const entries = Object.entries(item);
    if (entries.some(([key]) => SENSOR_FIELDS.has(key))) state.sensorLikeObjectCount += 1;

    for (const [key, child] of entries) {
      if (!SENSITIVE_KEY_PATTERN.test(key) && IDENTIFIER_KEY_PATTERN.test(key)) {
        state.sixteenCharacterKeyCount += 1;
        if (key === identifier) state.identifierKeyMatch = true;
      }
      visit(child, depth + 1);
      if (state.truncated) break;
    }
  };

  visit(value, 0);
  return {
    sixteenCharacterKeyCount: state.sixteenCharacterKeyCount,
    identifierKeyMatch: state.identifierKeyMatch,
    sensorLikeObjectCount: state.sensorLikeObjectCount,
    truncated: state.truncated
  };
}
