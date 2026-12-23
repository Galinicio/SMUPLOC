const IDENTIFIER_PATTERN = /^[A-Za-z0-9]{16}$/;
const MAX_DEPTH = 6;
const MAX_NODES = 5000;

function hasExactIdentifierToken(value, identifier) {
  const token = new RegExp('(^|[^A-Za-z0-9])' + identifier + '($|[^A-Za-z0-9])');
  return token.test(value);
}

function collectMatches(value, identifier, path, depth, state, found) {
  if (value === null || value === undefined) return found;
  if (state.incomplete) return found;
  if (depth > MAX_DEPTH || state.count >= MAX_NODES) {
    state.incomplete = true;
    return found;
  }
  state.count += 1;
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length && !state.incomplete; index += 1) {
      collectMatches(value[index], identifier, path + '[' + index + ']', depth + 1, state, found);
    }
    return found;
  }
  if (typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (state.incomplete) break;
      if (key.toUpperCase() === 'ID_OBJ') continue;

      // A API pode devolver sensores indexados pelo próprio serial:
      // { "SERIAL_DE_16_CARACTERES": { icon, symbol, current, ... } }.
      // Por isso, além dos valores, também verificamos as chaves dos objetos.
      if (hasExactIdentifierToken(key, identifier)) {
        found.push((path ? path + '.' : '') + '{chave:' + key + '}');
      }
      collectMatches(item, identifier, path ? path + '.' + key : key, depth + 1, state, found);
    }
    return found;
  }
  if (typeof value === 'string' && hasExactIdentifierToken(value, identifier)) {
    found.push(path || '(campo raiz)');
  }
  return found;
}

export function findSmupObjectsByQrIdentifier(objects, identifier) {
  if (!Array.isArray(objects) || !IDENTIFIER_PATTERN.test(String(identifier || ''))) {
    return { status: 'invalid-request', matches: [] };
  }
  const matches = [];
  const state = { count: 0, incomplete: false };
  for (const item of objects) {
    if (state.incomplete) break;
    const id = Number(item?.ID_OBJ);
    if (!Number.isSafeInteger(id) || id <= 0) continue;
    const fields = [...new Set(collectMatches(item, identifier, '', 0, state, []))];
    if (fields.length) matches.push({ objectId: id, matchedFields: fields.slice(0, 10) });
  }
  if (state.incomplete) return { status: 'scan-incomplete', matches: [] };
  if (matches.length === 0) return { status: 'not-found', matches: [] };
  if (matches.length > 1) return { status: 'ambiguous', matches: matches.map(({ objectId }) => ({ objectId })) };
  return { status: 'matched', match: matches[0] };
}

/**
 * Procura o identificador dentro dos dados de um único objeto previamente
 * autorizado por getObjs. O ID_OBJ nunca é obtido a partir do QR Code.
 */
export function findSmupObjectDataByQrIdentifier(objectId, data, identifier) {
  const id = Number(objectId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return { status: 'invalid-request', matches: [] };
  }
  return findSmupObjectsByQrIdentifier([{ ID_OBJ: id, DATA_OBJ: data }], identifier);
}
