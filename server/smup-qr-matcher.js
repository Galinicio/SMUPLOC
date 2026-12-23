const IDENTIFIER_PATTERN = /^[A-Za-z0-9]{16}$/;
const MAX_DEPTH = 6;
const MAX_NODES = 5000;

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&');
}

function collectMatches(value, identifier, path = '', depth = 0, state = { count: 0 }, found = []) {
  if (depth > MAX_DEPTH || state.count >= MAX_NODES || value === null || value === undefined) return found;
  state.count += 1;
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectMatches(item, identifier, path + '[' + index + ']', depth + 1, state, found));
    return found;
  }
  if (typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (key.toUpperCase() === 'ID_OBJ') continue;
      collectMatches(item, identifier, path ? path + '.' + key : key, depth + 1, state, found);
    }
    return found;
  }
  if (typeof value === 'string') {
    const token = new RegExp('(^|[^A-Za-z0-9])' + escapeRegExp(identifier) + '($|[^A-Za-z0-9])');
    if (token.test(value)) found.push(path || '(campo raiz)');
  }
  return found;
}

export function findSmupObjectsByQrIdentifier(objects, identifier) {
  if (!Array.isArray(objects) || !IDENTIFIER_PATTERN.test(String(identifier || ''))) {
    return { status: 'invalid-request', matches: [] };
  }
  const matches = [];
  for (const item of objects) {
    const id = Number(item?.ID_OBJ);
    if (!Number.isSafeInteger(id) || id <= 0) continue;
    const fields = [...new Set(collectMatches(item, identifier))];
    if (fields.length) matches.push({ objectId: id, matchedFields: fields.slice(0, 10) });
  }
  if (matches.length === 0) return { status: 'not-found', matches: [] };
  if (matches.length > 1) return { status: 'ambiguous', matches: matches.map(({objectId}) => ({objectId})) };
  return { status: 'matched', match: matches[0] };
}
