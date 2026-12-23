import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { createSmupUserClient } from './smup-user-client.js';
import { findSmupObjectsByQrIdentifier, findSmupObjectDataByQrIdentifier } from './smup-qr-matcher.js';
import { createSmupUserSessionStore, readCookie, SMUP_SESSION_COOKIE } from './smup-user-sessions.js';

const { Pool } = pg;
const app = express();
const smupSessions = createSmupUserSessionStore();
const smupLoginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false });
const smupApiLimiter = rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false });
const port = Number(process.env.PORT || 10000);
const databaseUrl = process.env.DATABASE_URL;
const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const renderOrigin = process.env.RENDER_EXTERNAL_URL || '';
const allowedOrigins = (process.env.CORS_ORIGINS || '').split(',').map(v => v.trim()).filter(Boolean);
// Sincronização offline fica bloqueada até habilitação operacional e aprovação explícita do provedor de identidade.
const offlineSyncEnabled = process.env.ENABLE_OFFLINE_SYNC === 'true' &&
  process.env.SMUPLOC_SYNC_AUTH_APPROVED === 'true';
if (process.env.NODE_ENV === 'production' && allowedOrigins.length === 0 && !renderOrigin) throw new Error('A origem pública do serviço precisa estar configurada em produção.');

const pool = databaseUrl ? new Pool({
  connectionString: databaseUrl,
  // Render internal Postgres URLs usam rede privada; TLS externo pode ser habilitado
  // pela própria DATABASE_URL/PGSSLMODE sem desativar validação de certificado.
  max: Number(process.env.PG_POOL_MAX || 10),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000
}) : null;
pool?.on('error', error => console.error('PostgreSQL pool error:', error));

app.disable('x-powered-by');
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    directives: {
      'script-src': ["'self'", 'https://cdn.jsdelivr.net', 'https://aframe.io', 'https://cdnjs.cloudflare.com', 'https://unpkg.com', 'https://cdn.sheetjs.com'],
      'style-src': ["'self'", "'unsafe-inline'", 'https://unpkg.com', 'https://cdnjs.cloudflare.com'],
      'img-src': ["'self'", 'data:', 'blob:', 'https:'],
      'connect-src': ["'self'", 'https:'],
      'media-src': ["'self'", 'blob:'],
      'worker-src': ["'self'", 'blob:'],
      ...(process.env.NODE_ENV === 'production' ? {} : { 'upgrade-insecure-requests': null })
    }
  }
}));
app.use(cors({
  origin(origin, callback) {
    if (!origin || origin === renderOrigin || allowedOrigins.includes(origin) || (process.env.NODE_ENV !== 'production' && allowedOrigins.length === 0)) return callback(null, true);
    return callback(new Error('Origem não autorizada pelo CORS.'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));
app.use(express.json({ limit: '4mb' }));

const idSchema = z.string().trim().min(1).max(120);
const environmentSchema = z.object({
  id: idSchema,
  name: z.string().trim().min(1).max(100),
  clientName: z.string().max(100).optional().default(''),
  unitName: z.string().max(100).optional().default(''),
  building: z.string().max(100).optional().default(''),
  floor: z.string().max(60).optional().default(''),
  sector: z.string().max(100).optional().default(''),
  planMetadata: z.record(z.string(), z.unknown()).optional().default({})
});
const assetSchema = z.object({
  id: idSchema,
  environmentId: idSchema,
  name: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(60).default('asset'),
  manufacturer: z.string().max(100).optional().default(''),
  model: z.string().max(100).optional().default(''),
  serialNumber: z.string().max(120).optional().default(''),
  qrSignature: z.string().max(120).optional().default(''),
  qrIdentifier: z.string().max(180).optional().default(''),
  x: z.number().finite().optional().nullable(),
  z: z.number().finite().optional().nullable(),
  positioned: z.boolean().optional().default(false),
  metadata: z.record(z.string(), z.unknown()).optional().default({})
});

const mapPositionSchema = z.object({
  assetId: idSchema,
  x: z.number().finite().min(0).max(100).nullable(),
  y: z.number().finite().min(0).max(100).nullable(),
  positioned: z.boolean().default(true)
}).strict().refine(value => value.positioned ? value.x !== null && value.y !== null : value.x === null && value.y === null, {
  message: 'Posições removidas devem usar x/y nulos; posições ativas exigem coordenadas.'
});
const floorplanPayloadSchema = z.object({
  plan: z.object({
    dataUrl: z.string().max(2800000),
    width: z.number().int().min(1).max(20000),
    height: z.number().int().min(1).max(20000)
  }).strict().nullable().optional(),
  positions: z.array(mapPositionSchema).max(500).optional()
}).strict().refine(value => value.plan !== undefined || value.positions !== undefined, {
  message: 'Informe a planta e/ou as posições.'
}).refine(value => !value.positions || new Set(value.positions.map(item => item.assetId)).size === value.positions.length, {
  message: 'Não repita o mesmo equipamento nas posições.'
});

function decodeFloorplanDataUrl(dataUrl) {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([a-z0-9+/]+=*)$/i.exec(dataUrl);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const data = Buffer.from(match[2], 'base64');
  if (!data.length || data.length > 2 * 1024 * 1024 || data.toString('base64').replace(/=+$/, '') !== match[2].replace(/=+$/, '')) return null;
  const validSignature = mime === 'image/png'
    ? data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : mime === 'image/jpeg'
      ? data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff
      : data.length >= 12 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP';
  return validSignature ? { mime, data } : null;
}

const offlineTaskPayloadSchema = z.object({
  id: idSchema,
  environmentId: idSchema,
  title: z.string().trim().min(1).max(140),
  notes: z.string().max(4000).optional().default(''),
  status: z.enum(['open', 'in_progress', 'completed', 'cancelled']),
  checklist: z.array(z.object({
    id: z.string().trim().min(1).max(80),
    label: z.string().trim().min(1).max(180),
    done: z.boolean()
  }).strict()).max(60),
  createdAt: z.string().max(40),
  updatedAt: z.string().max(40)
}).strict();

const offlineEventPayloadSchema = z.object({
  id: idSchema,
  environmentId: idSchema,
  eventType: z.enum(['check-in', 'check-out']),
  markerId: z.string().trim().min(1).max(160),
  markerName: z.string().trim().min(1).max(180),
  relatedEventId: z.string().trim().max(120).nullable().optional(),
  timestamp: z.string().max(40)
}).strict();

const offlineOperationSchema = z.object({
  operationId: z.string().uuid(),
  entityType: z.enum(['maintenance-task', 'field-event']),
  recordId: idSchema,
  expectedVersion: z.number().int().min(0).max(1000000),
  payload: z.record(z.string(), z.unknown())
}).strict();

const offlineSyncRequestSchema = z.object({
  operations: z.array(offlineOperationSchema).min(1).max(20)
}).strict();

function auth() {
  // Fail closed: nenhum JWT local ou token smuP de integração é aceito como identidade humana.
  // Este bloqueio só será removido após a integração oficial de identidade e permissões da nuvem SMUP.
  return (_req, res) => res.status(503).json({
    error: 'A autenticação institucional da SMUP ainda não foi configurada. Acesso protegido permanece bloqueado.',
    code: 'INSTITUTIONAL_AUTH_PENDING'
  });
}

async function audit(client, user, eventType, entityType, entityId, details = {}) {
  await client.query(
    'INSERT INTO audit_events (organization_id, actor_user_id, event_type, entity_type, entity_id, details) VALUES ($1,$2,$3,$4,$5,$6)',
    [user.organizationId, user.id, eventType, entityType, String(entityId), JSON.stringify(details)]
  );
}

app.get('/api/health', async (_req, res) => {
  if (!pool) return res.json({ status: 'ok', database: 'not-configured', institutionalAuth: 'pending', api: 'smuploc', officialSmupApi: 'individual-session' });
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected', institutionalAuth: 'pending', api: 'smuploc', officialSmupApi: 'individual-session' });
  } catch {
    res.status(503).json({ status: 'degraded', database: 'unavailable', institutionalAuth: 'pending' });
  }
});

// Sessões individuais criadas somente após o login oficial SMUP e uma consulta getObjs bem-sucedida.
// O identificador da sessão e o TOKEN_SESSION ficam exclusivamente no backend (memória do processo).
const smupCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/api',
  maxAge: 8 * 60 * 60 * 1000
};
const smupLoginSchema = z.object({
  username: z.string().trim().min(1).max(120),
  password: z.string().min(1).max(240)
}).strict();

function requireSmupSession(req, res, next) {
  const sessionId = readCookie(req.headers.cookie, SMUP_SESSION_COOKIE);
  const session = smupSessions.get(sessionId);
  if (!session) {
    res.clearCookie(SMUP_SESSION_COOKIE, smupCookieOptions);
    return res.status(401).json({ error: 'Entre novamente com sua conta institucional SMUP.', code: 'SMUP_LOGIN_REQUIRED' });
  }
  req.smupSessionId = sessionId;
  req.smupClient = session.client;
  next();
}

function safeText(value, max = 300) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}
function safeScalar(value) {
  return value === null || ['string', 'number', 'boolean'].includes(typeof value) ? value : null;
}
function publicSmupObject(item) {
  return {
    ID_OBJ: Number.isSafeInteger(Number(item?.ID_OBJ)) && Number(item.ID_OBJ) > 0 ? Number(item.ID_OBJ) : null,
    NAME_OBJ: safeText(item?.NAME_OBJ, 160),
    DESCRIPTION_OBJ: safeText(item?.DESCRIPTION_OBJ, 300),
    LAST_DATE_POST_OBJ: safeText(item?.LAST_DATE_POST_OBJ, 80)
  };
}
function summarizeSmupDataShape(value) {
  const paths = [];
  const state = { nodes: 0, truncated: false };
  const sensitive = /(pass(word)?|token|secret|authorization|credential|api[_-]?key|cpf|phone|telefone)/i;
  const safeKey = key => {
    if (/^[A-Za-z0-9]{16}$/.test(key)) return '<chave-com-16-caracteres>';
    if (sensitive.test(key)) return null;
    return /^[A-Za-z_$][A-Za-z0-9_$.-]{0,48}$/.test(key) ? key : '<chave>';
  };
  const visit = (item, path, depth) => {
    if (state.nodes >= 120 || depth > 4) { state.truncated = true; return; }
    state.nodes += 1;
    if (item === null) { paths.push(path + ':null'); return; }
    if (Array.isArray(item)) {
      paths.push(path + ':array(' + item.length + ')');
      if (item.length) visit(item[0], path + '[]', depth + 1);
      return;
    }
    if (typeof item !== 'object') { paths.push(path + ':' + typeof item); return; }
    const entries = Object.entries(item);
    paths.push(path + ':object(' + entries.length + ')');
    for (const [key, child] of entries) {
      const visibleKey = safeKey(key);
      if (visibleKey === null) continue;
      visit(child, path ? path + '.' + visibleKey : visibleKey, depth + 1);
      if (state.nodes >= 120) { state.truncated = true; break; }
    }
  };
  visit(value, '
  const hasSensorFields = value => value && typeof value === 'object' && !Array.isArray(value) &&
    ['current', 'description', 'isOnline', 'symbol', 'icon'].some(key =>
      Object.prototype.hasOwnProperty.call(value, key));

  let candidates;
  if (Array.isArray(data)) {
    candidates = data;
  } else if (hasSensorFields(data)) {
    candidates = [data];
  } else if (data && typeof data === 'object') {
    // A resposta observada no teste real vem como { "<chave>": { icon, symbol, ... } }.
    // Aceita um ou vários sensores nomeados, mas só quando cada valor tem campos de sensor reconhecidos.
    const values = Object.values(data);
    candidates = values.length > 0 && values.every(hasSensorFields) ? values : null;
  } else {
    candidates = null;
  }

  if (!candidates || candidates.length === 0 || !candidates.every(hasSensorFields)) {
    const error = new Error('A estrutura de dados atuais retornada pela SMUP ainda precisa ser confirmada.');
    error.code = 'SMUP_SENSOR_FORMAT_UNCONFIRMED';
    throw error;
  }

  return candidates.map(item => ({
    icon: safeText(item.icon, 80),
    symbol: safeText(item.symbol, 80),
    description: safeText(item.description, 180),
    max: safeScalar(item.max),
    min: safeScalar(item.min),
    current: safeScalar(item.current),
    isOnline: safeScalar(item.isOnline),
    mean: safeScalar(item.mean),
    lastAtt: safeScalar(item.lastAtt),
    color: safeText(item.color, 40),
    colorEvt: Array.isArray(item.colorEvt) ? item.colorEvt.filter(value => typeof value === 'string').slice(0, 20).map(value => value.slice(0, 40)) : []
  }));
}

app.post('/api/smup/session', smupLoginLimiter, async (req, res, next) => {
  const previousSessionId = readCookie(req.headers.cookie, SMUP_SESSION_COOKIE);
  if (previousSessionId) {
    smupSessions.destroy(previousSessionId);
    res.clearCookie(SMUP_SESSION_COOKIE, smupCookieOptions);
  }
  const parsed = smupLoginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Informe seu usuário e senha institucionais.' });
  const client = createSmupUserClient();
  try {
    await client.authenticate(parsed.data.username, parsed.data.password);
    const objects = await client.listObjects();
    if (!Array.isArray(objects)) {
      const error = new Error('A lista de objetos da SMUP veio em formato não reconhecido.');
      error.code = 'SMUP_OBJECT_FORMAT_UNCONFIRMED';
      throw error;
    }
    const session = smupSessions.create(client);
    res.cookie(SMUP_SESSION_COOKIE, session.id, smupCookieOptions);
    res.json({ authenticated: true, objectCount: objects.length, expiresAt: session.expiresAt });
  } catch (error) {
    client.logout();
    next(error);
  }
});

app.get('/api/smup/session', requireSmupSession, (_req, res) => {
  res.json({ authenticated: true, provider: 'SMUP', access: 'read-only' });
});

app.delete('/api/smup/session', (req, res) => {
  const sessionId = readCookie(req.headers.cookie, SMUP_SESSION_COOKIE);
  if (sessionId) smupSessions.destroy(sessionId);
  res.clearCookie(SMUP_SESSION_COOKIE, smupCookieOptions);
  res.status(204).end();
});

app.use('/api/smup', (_req, res, next) => {
  res.set('Cache-Control', 'no-store, private');
  res.set('Pragma', 'no-cache');
  next();
});

// Proxy individual e somente leitura: cada chamada usa a sessão SMUP da própria pessoa.
app.get('/api/smup/status', requireSmupSession, (_req, res) => {
  res.json({ configured: true, provider: 'SMUP', access: 'read-only' });
});

app.get('/api/smup/objects', requireSmupSession, smupApiLimiter, async (req, res, next) => {
  try {
    const items = await req.smupClient.listObjects();
    if (!Array.isArray(items)) return res.status(502).json({ error: 'Formato da lista de objetos não reconhecido.', code: 'SMUP_OBJECT_FORMAT_UNCONFIRMED' });
    res.json({ items: items.map(publicSmupObject).filter(item => item.ID_OBJ !== null) });
  } catch (error) { next(error); }
});

app.get('/api/smup/resolve-qr/:identifier', requireSmupSession, smupApiLimiter, async (req, res, next) => {
  const identifier = String(req.params.identifier || '');
  if (!/^[A-Za-z0-9]{16}$/.test(identifier)) {
    return res.status(400).json({ status: 'invalid-request', error: 'O identificador deve ter exatamente 16 caracteres alfanuméricos.' });
  }
  try {
    // Busca somente na lista bruta que a própria conta autenticada pode acessar.
    // Os campos originais não são enviados ao navegador.
    const objects = await req.smupClient.listObjects();
    if (!Array.isArray(objects)) {
      return res.status(502).json({ status: 'upstream-format-error', code: 'SMUP_OBJECT_FORMAT_UNCONFIRMED' });
    }
    const listShape = summarizeSmupDataShape(objects);
    let result = findSmupObjectsByQrIdentifier(objects, identifier);
    let matchedObject = result.status === 'matched' ? result.match : null;
    let matchedData = null;

    if (result.status === 'scan-incomplete') {
      return res.status(503).json({ status: 'scan-incomplete', code: 'SMUP_QR_SCAN_INCOMPLETE', error: 'A resposta da SMUP excedeu o limite seguro de análise. Não é possível confirmar ausência ou correspondência.' });
    }

    // Alguns cadastros não trazem o número de série em getObjs, mas podem trazê-lo
    // nos dados do próprio objeto. Só consultamos IDs devolvidos por getObjs
    // na sessão individual atual; nunca tentamos IDs vindos diretamente do QR.
    if (result.status === 'not-found') {
      const authorizedObjects = objects.filter(item =>
        Number.isSafeInteger(Number(item?.ID_OBJ)) && Number(item.ID_OBJ) > 0
      );
      const MAX_OBJECT_DATA_LOOKUPS = 20;
      if (authorizedObjects.length > MAX_OBJECT_DATA_LOOKUPS) {
        return res.status(503).json({
          status: 'scan-incomplete',
          code: 'SMUP_QR_SCAN_INCOMPLETE',
          error: 'A conta possui muitos objetos para uma busca segura neste teste. Nenhuma ausência foi presumida.'
        });
      }

      const dataMatches = [];
      const objectDataDiagnostics = [];
      for (const item of authorizedObjects) {
        const objectId = Number(item.ID_OBJ);
        const data = await req.smupClient.getObjectData(objectId);
        const dataResult = findSmupObjectDataByQrIdentifier(objectId, data, identifier);
        objectDataDiagnostics.push({ objectIndex: objectDataDiagnostics.length + 1, matchStatus: dataResult.status, shape: summarizeSmupDataShape(data) });
        if (dataResult.status === 'scan-incomplete') {
          return res.status(503).json({
            status: 'scan-incomplete',
            code: 'SMUP_QR_SCAN_INCOMPLETE',
            error: 'Os dados de um objeto excederam o limite seguro de análise.'
          });
        }
        if (dataResult.status === 'matched') {
          dataMatches.push({ ...dataResult.match, data });
        }
      }

      if (dataMatches.length > 1) {
        return res.status(409).json({
          status: 'ambiguous',
          error: 'O identificador aparece nos dados de mais de um objeto autorizado. Nenhum foi selecionado.'
        });
      }
      if (dataMatches.length === 0) {
        return res.status(404).json({
          status: 'not-found',
          error: 'O identificador não foi encontrado nem na lista nem nos dados dos objetos autorizados desta conta.',
          diagnostic: { stage: 'authorized-object-data-search', identifierLength: identifier.length, listObjectCount: objects.length, objectsWithValidId: authorizedObjects.length, listShape, objectData: objectDataDiagnostics }
        });
      }
      matchedObject = { objectId: dataMatches[0].objectId, matchedFields: dataMatches[0].matchedFields };
      matchedData = dataMatches[0].data;
    } else if (result.status === 'ambiguous') {
      return res.status(409).json({ status: 'ambiguous', error: 'O identificador aparece em mais de um objeto autorizado. Nenhum foi selecionado.' });
    } else if (result.status !== 'matched') {
      return res.status(400).json({ status: 'invalid-request', error: 'Não foi possível validar o identificador.' });
    }

    // O vínculo sempre deriva de um ID_OBJ autorizado pela lista da própria sessão.
    // Reutiliza dados já consultados no fallback ou consulta uma única vez no caminho direto.
    if (!matchedData) matchedData = await req.smupClient.getObjectData(matchedObject.objectId);
    res.json({
      status: 'matched',
      objectId: matchedObject.objectId,
      matchedFields: matchedObject.matchedFields,
      sensors: publicSensorReadings(matchedData)
    });
  } catch (error) { next(error); }
});

app.get('/api/smup/objects/:objectId/data', requireSmupSession, smupApiLimiter, async (req, res, next) => {
  const id = Number(req.params.objectId);
  if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ error: 'ID do objeto inválido.' });
  try {
    // Confere a lista autorizada da própria sessão antes de aceitar um ID vindo do QR.
    const allowedObjects = await req.smupClient.listObjects();
    if (!Array.isArray(allowedObjects) || !allowedObjects.some(item => Number(item?.ID_OBJ) === id)) {
      return res.status(404).json({ error: 'Este objeto não aparece na lista autorizada desta conta.', code: 'SMUP_OBJECT_NOT_IN_ACCOUNT' });
    }
    const data = await req.smupClient.getObjectData(id);
    res.json({ objectId: id, sensors: publicSensorReadings(data) });
  } catch (error) { next(error); }
});

app.get('/api/smup/objects/:objectId/history', requireSmupSession, smupApiLimiter, async (req, res, next) => {
  return res.status(501).json({ error: 'Histórico ficará indisponível neste piloto inicial.', code: 'SMUP_HISTORY_NOT_ENABLED' });
});

app.post('/api/auth/login', (_req, res) => res.status(410).json({
  error: 'O login local por e-mail e senha foi desativado. Utilize o fluxo institucional SMUP quando ele estiver integrado.',
  code: 'LOCAL_AUTH_DISABLED'
}));

app.get('/api/me', auth(), (req, res) => res.json({ user: req.user }));

app.get('/api/offline/records', auth(), async (req, res, next) => {
  if (!offlineSyncEnabled) return res.status(503).json({ error: 'Sincronização offline desabilitada até aprovação da autenticação institucional.' });
  const environment = idSchema.safeParse(String(req.query.environmentId || ''));
  if (!environment.success) return res.status(400).json({ error: 'Informe um ambiente válido.' });
  try {
    const exists = await pool.query(
      'SELECT 1 FROM environments WHERE organization_id=$1 AND id=$2',
      [req.user.organizationId, environment.data]
    );
    if (!exists.rowCount) return res.status(404).json({ error: 'Ambiente não encontrado nesta organização.' });
    const result = await pool.query(
      `SELECT entity_type AS "entityType", record_id AS "recordId", version, payload,
       updated_at AS "updatedAt"
       FROM offline_records
       WHERE organization_id=$1 AND environment_id=$2
       ORDER BY updated_at ASC LIMIT 1000`,
      [req.user.organizationId, environment.data]
    );
    res.json({ items: result.rows });
  } catch (error) { next(error); }
});

app.post('/api/offline/sync', auth(), async (req, res, next) => {
  if (!offlineSyncEnabled) return res.status(503).json({ error: 'Sincronização offline desabilitada até aprovação da autenticação institucional.' });
  const parsed = offlineSyncRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Lote de sincronização inválido.', details: parsed.error.flatten() });

  const normalized = [];
  for (const operation of parsed.data.operations) {
    const payloadSchema = operation.entityType === 'maintenance-task'
      ? offlineTaskPayloadSchema : offlineEventPayloadSchema;
    const validPayload = payloadSchema.safeParse(operation.payload);
    if (!validPayload.success || validPayload.data.id !== operation.recordId) {
      return res.status(400).json({ error: 'Conteúdo da operação offline inválido.', operationId: operation.operationId });
    }
    normalized.push({ ...operation, payload: validPayload.data });
  }

  const client = await pool.connect();
  const results = [];
  try {
    for (const operation of normalized) {
      await client.query('BEGIN');
      try {
        const previous = await client.query(
          'SELECT result_json FROM offline_operations WHERE organization_id=$1 AND operation_id=$2',
          [req.user.organizationId, operation.operationId]
        );
        if (previous.rowCount) {
          const stored = previous.rows[0].result_json;
          await client.query('COMMIT');
          results.push({ ...stored, status: stored.status === 'accepted' ? 'duplicate' : stored.status });
          continue;
        }

        const operationLockKey = req.user.organizationId + ':operation:' + operation.operationId;
        const lockKey = req.user.organizationId + ':' + operation.entityType + ':' + operation.recordId;
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [operationLockKey]);
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [lockKey]);

        // Reconsulta idempotência depois do lock para resolver duas requisições simultâneas com a mesma chave.
        const duplicateAfterLock = await client.query(
          'SELECT result_json FROM offline_operations WHERE organization_id=$1 AND operation_id=$2',
          [req.user.organizationId, operation.operationId]
        );
        if (duplicateAfterLock.rowCount) {
          const stored = duplicateAfterLock.rows[0].result_json;
          await client.query('COMMIT');
          results.push({ ...stored, status: stored.status === 'accepted' ? 'duplicate' : stored.status });
          continue;
        }

        const environmentId = operation.payload.environmentId;
        const environment = await client.query(
          'SELECT 1 FROM environments WHERE organization_id=$1 AND id=$2',
          [req.user.organizationId, environmentId]
        );
        if (!environment.rowCount) {
          await client.query('ROLLBACK');
          results.push({ operationId: operation.operationId, status: 'invalid-environment' });
          continue;
        }

        if (operation.entityType === 'field-event' && operation.payload.eventType === 'check-out') {
          const checkinLockKey = req.user.organizationId + ':checkin:' + String(operation.payload.relatedEventId || '');
          await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [checkinLockKey]);
          const related = await client.query(
            `SELECT 1 FROM offline_records
             WHERE organization_id=$1 AND entity_type='field-event' AND record_id=$2
               AND environment_id=$3 AND payload->>'eventType'='check-in'`,
            [req.user.organizationId, operation.payload.relatedEventId, environmentId]
          );
          const alreadyClosed = await client.query(
            `SELECT 1 FROM offline_records
             WHERE organization_id=$1 AND entity_type='field-event' AND environment_id=$2
               AND payload->>'eventType'='check-out' AND payload->>'relatedEventId'=$3`,
            [req.user.organizationId, environmentId, operation.payload.relatedEventId]
          );
          if (!related.rowCount || alreadyClosed.rowCount) {
            await client.query('ROLLBACK');
            results.push({ operationId: operation.operationId, status: 'invalid-checkin' });
            continue;
          }
        }

        const current = await client.query(
          `SELECT version, payload FROM offline_records
           WHERE organization_id=$1 AND entity_type=$2 AND record_id=$3 FOR UPDATE`,
          [req.user.organizationId, operation.entityType, operation.recordId]
        );
        const currentVersion = current.rowCount ? Number(current.rows[0].version) : 0;
        if (currentVersion !== operation.expectedVersion) {
          const currentPayload = current.rowCount ? current.rows[0].payload : null;
          await client.query('ROLLBACK');
          results.push({
            operationId: operation.operationId,
            status: 'conflict',
            serverVersion: currentVersion,
            serverPayload: currentPayload
          });
          continue;
        }

        const nextVersion = currentVersion + 1;
        await client.query(
          `INSERT INTO offline_records
           (organization_id, entity_type, record_id, environment_id, version, payload, updated_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (organization_id, entity_type, record_id)
           DO UPDATE SET environment_id=EXCLUDED.environment_id, version=EXCLUDED.version,
             payload=EXCLUDED.payload, updated_by=EXCLUDED.updated_by, updated_at=NOW()`,
          [req.user.organizationId, operation.entityType, operation.recordId, environmentId,
            nextVersion, JSON.stringify(operation.payload), req.user.id]
        );
        await audit(client, req.user, 'offline.' + operation.entityType + '.sync', operation.entityType,
          operation.recordId, { operationId: operation.operationId, version: nextVersion });
        const outcome = { operationId: operation.operationId, status: 'accepted', version: nextVersion };
        await client.query(
          'INSERT INTO offline_operations (organization_id, operation_id, entity_type, record_id, result_json) VALUES ($1,$2,$3,$4,$5)',
          [req.user.organizationId, operation.operationId, operation.entityType, operation.recordId, JSON.stringify(outcome)]
        );
        await client.query('COMMIT');
        results.push(outcome);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }
    res.json({ results });
  } catch (error) { next(error); }
  finally { client.release(); }
});



app.get('/api/environments', auth(), async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, name, client_name AS "clientName", unit_name AS "unitName", building, floor, sector, plan_metadata AS "planMetadata", updated_at AS "updatedAt" FROM environments WHERE organization_id=$1 ORDER BY name',
      [req.user.organizationId]
    );
    res.json({ items: result.rows });
  } catch (error) { next(error); }
});

app.post('/api/environments', auth(), async (req, res, next) => {
  const parsed = environmentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Dados de ambiente inválidos.', details: parsed.error.flatten() });
  const v = parsed.data;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO environments (id, organization_id, name, client_name, unit_name, building, floor, sector, plan_metadata, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (organization_id,id) DO UPDATE SET name=EXCLUDED.name, client_name=EXCLUDED.client_name,
       unit_name=EXCLUDED.unit_name, building=EXCLUDED.building, floor=EXCLUDED.floor, sector=EXCLUDED.sector,
       plan_metadata=EXCLUDED.plan_metadata, updated_at=NOW()`,
      [v.id, req.user.organizationId, v.name, v.clientName, v.unitName, v.building, v.floor, v.sector, JSON.stringify(v.planMetadata), req.user.id]
    );
    await audit(client, req.user, 'environment.upsert', 'environment', v.id);
    await client.query('COMMIT');
    res.status(201).json({ item: v });
  } catch (error) { await client.query('ROLLBACK'); next(error); }
  finally { client.release(); }
});

// Persistência compartilhada exclusiva dos mapas SMUPLOC. Continua protegida pelo login institucional.
app.get('/api/environments/:environmentId/map', auth(), async (req, res, next) => {
  if (!pool) return res.status(503).json({ error: 'PostgreSQL do SMUPLOC ainda não foi configurado.', code: 'SMUPLOC_DATABASE_PENDING' });
  try {
    const environment = await pool.query(
      'SELECT id, name FROM environments WHERE organization_id=$1 AND id=$2',
      [req.user.organizationId, req.params.environmentId]
    );
    if (!environment.rowCount) return res.status(404).json({ error: 'Ambiente não encontrado.' });
    const [plan, assets] = await Promise.all([
      pool.query(
        'SELECT image_mime AS mime, replace(encode(image_data, \'base64\'), chr(10), \'\') AS data, image_width AS width, image_height AS height, updated_at AS \"updatedAt\" FROM environment_floorplans WHERE organization_id=$1 AND environment_id=$2',
        [req.user.organizationId, req.params.environmentId]
      ),
      pool.query(
        'SELECT id AS \"assetId\", x, z AS y, positioned FROM assets WHERE organization_id=$1 AND environment_id=$2 ORDER BY name',
        [req.user.organizationId, req.params.environmentId]
      )
    ]);
    const savedPlan = plan.rows[0];
    res.json({
      environment: environment.rows[0],
      plan: savedPlan ? {
        dataUrl: 'data:' + savedPlan.mime + ';base64,' + savedPlan.data,
        width: savedPlan.width,
        height: savedPlan.height,
        updatedAt: savedPlan.updatedAt
      } : null,
      positions: assets.rows.map(item => ({
        assetId: item.assetId,
        x: item.x,
        y: item.y,
        positioned: item.positioned
      }))
    });
  } catch (error) { next(error); }
});

app.put('/api/environments/:environmentId/map', auth(), async (req, res, next) => {
  if (!pool) return res.status(503).json({ error: 'PostgreSQL do SMUPLOC ainda não foi configurado.', code: 'SMUPLOC_DATABASE_PENDING' });
  const parsed = floorplanPayloadSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Dados do mapa inválidos.', details: parsed.error.flatten() });
  let decodedPlan = null;
  if (parsed.data.plan && parsed.data.plan !== null) {
    decodedPlan = decodeFloorplanDataUrl(parsed.data.plan.dataUrl);
    if (!decodedPlan) return res.status(400).json({ error: 'Imagem inválida. Envie PNG, JPG ou WebP real de até 2 MB.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const environment = await client.query(
      'SELECT 1 FROM environments WHERE organization_id=$1 AND id=$2 FOR UPDATE',
      [req.user.organizationId, req.params.environmentId]
    );
    if (!environment.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Ambiente não encontrado.' });
    }

    if (parsed.data.plan !== undefined) {
      if (parsed.data.plan === null) {
        await client.query(
          'DELETE FROM environment_floorplans WHERE organization_id=$1 AND environment_id=$2',
          [req.user.organizationId, req.params.environmentId]
        );
      } else {
        await client.query(
          `INSERT INTO environment_floorplans
           (organization_id, environment_id, image_mime, image_data, image_width, image_height, updated_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (organization_id, environment_id) DO UPDATE SET
             image_mime=EXCLUDED.image_mime, image_data=EXCLUDED.image_data,
             image_width=EXCLUDED.image_width, image_height=EXCLUDED.image_height,
             updated_by=EXCLUDED.updated_by, updated_at=NOW()`,
          [req.user.organizationId, req.params.environmentId, decodedPlan.mime, decodedPlan.data,
            parsed.data.plan.width, parsed.data.plan.height, req.user.id]
        );
      }
    }

    for (const position of parsed.data.positions || []) {
      const updated = await client.query(
        `UPDATE assets SET x=$1, z=$2, positioned=$3, updated_at=NOW()
         WHERE organization_id=$4 AND environment_id=$5 AND id=$6`,
        [position.x, position.y, position.positioned, req.user.organizationId, req.params.environmentId, position.assetId]
      );
      if (!updated.rowCount) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Um equipamento informado não pertence a este ambiente.', assetId: position.assetId });
      }
    }

    await audit(client, req.user, 'environment.map.updated', 'environment', req.params.environmentId, {
      planChanged: parsed.data.plan !== undefined,
      positionsChanged: parsed.data.positions?.length || 0
    });
    await client.query('COMMIT');
    res.json({ saved: true, environmentId: req.params.environmentId });
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally { client.release(); }
});

app.get('/api/environments/:environmentId/assets', auth(), async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, environment_id AS "environmentId", name, category, manufacturer, model,
       serial_number AS "serialNumber", qr_signature AS "qrSignature", qr_identifier AS "qrIdentifier",
       x, z, positioned, metadata, updated_at AS "updatedAt"
       FROM assets WHERE organization_id=$1 AND environment_id=$2 ORDER BY name`,
      [req.user.organizationId, req.params.environmentId]
    );
    res.json({ items: result.rows });
  } catch (error) { next(error); }
});

app.post('/api/assets', auth(), async (req, res, next) => {
  const parsed = assetSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Dados do ativo inválidos.', details: parsed.error.flatten() });
  const v = parsed.data;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const exists = await client.query('SELECT 1 FROM environments WHERE organization_id=$1 AND id=$2', [req.user.organizationId, v.environmentId]);
    if (!exists.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Ambiente não encontrado nesta organização.' });
    }
    await client.query(
      `INSERT INTO assets (id, organization_id, environment_id, name, category, manufacturer, model,
       serial_number, qr_signature, qr_identifier, x, z, positioned, metadata, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [v.id, req.user.organizationId, v.environmentId, v.name, v.category, v.manufacturer, v.model,
       v.serialNumber, v.qrSignature, v.qrIdentifier, v.x, v.z, v.positioned, JSON.stringify(v.metadata), req.user.id]
    );
    await audit(client, req.user, 'asset.created', 'asset', v.id, { category: v.category, qrSignature: v.qrSignature });
    await client.query('COMMIT');
    res.status(201).json({ item: v });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') return res.status(409).json({ error: 'Ativo ou identificador QR já cadastrado neste ambiente.' });
    next(error);
  } finally { client.release(); }
});

app.patch('/api/assets/:assetId', auth(), async (req, res, next) => {
  const parsed = assetSchema.partial().omit({ id: true, environmentId: true }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Atualização inválida.', details: parsed.error.flatten() });
  const fields = {
    name: 'name', category: 'category', manufacturer: 'manufacturer', model: 'model',
    serialNumber: 'serial_number', qrSignature: 'qr_signature', qrIdentifier: 'qr_identifier',
    x: 'x', z: 'z', positioned: 'positioned', metadata: 'metadata'
  };
  const entries = Object.entries(parsed.data).filter(([key]) => fields[key]);
  if (!entries.length) return res.status(400).json({ error: 'Nenhum campo válido informado.' });
  const values = [req.user.organizationId, req.params.assetId];
  const sets = entries.map(([key, value]) => {
    values.push(key === 'metadata' ? JSON.stringify(value) : value);
    return `${fields[key]}=$${values.length}`;
  });
  values.push(new Date().toISOString());
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const updated = await client.query(
      `UPDATE assets SET ${sets.join(', ')}, updated_at=$${values.length}
       WHERE organization_id=$1 AND id=$2 RETURNING id`, values
    );
    if (!updated.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Ativo não encontrado.' }); }
    await audit(client, req.user, 'asset.updated', 'asset', req.params.assetId, { fields: entries.map(([key]) => key) });
    await client.query('COMMIT');
    res.json({ updated: true });
  } catch (error) { await client.query('ROLLBACK'); next(error); }
  finally { client.release(); }
});

app.delete('/api/assets/:assetId', auth(), async (req, res, next) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const removed = await client.query('DELETE FROM assets WHERE organization_id=$1 AND id=$2 RETURNING id', [req.user.organizationId, req.params.assetId]);
    if (!removed.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Ativo não encontrado.' }); }
    await audit(client, req.user, 'asset.deleted', 'asset', req.params.assetId);
    await client.query('COMMIT');
    res.json({ deleted: true });
  } catch (error) { await client.query('ROLLBACK'); next(error); }
  finally { client.release(); }
});

// O Web Service pode servir o frontend e a API na mesma origem. Isso permite cookie
// HttpOnly SameSite=Strict sem depender de cookies de terceiros entre subdomínios.
for (const directory of ['assets', 'css', 'js']) {
  app.use('/' + directory, express.static(resolve(projectRoot, directory), {
    dotfiles: 'deny',
    index: false,
    fallthrough: true
  }));
}
app.get(['/', '/index.html'], (_req, res) => res.sendFile(resolve(projectRoot, 'index.html')));
app.get(['/reader.html', '/offline.html', '/manifest.webmanifest', '/service-worker.js'], (req, res, next) => {
  const filename = req.path.slice(1);
  res.sendFile(resolve(projectRoot, filename), error => { if (error) next(error); });
});

app.use((error, req, res, _next) => {
  if (error instanceof SyntaxError && Object.prototype.hasOwnProperty.call(error, 'body')) return res.status(400).json({ error: 'JSON inválido.' });
  if (error instanceof z.ZodError) return res.status(400).json({ error: 'Requisição inválida.', details: error.flatten() });
  if (error.message === 'Origem não autorizada pelo CORS.') return res.status(403).json({ error: error.message });
  if (error.code === 'SMUP_LOGIN_REJECTED') return res.status(401).json({ error: 'A SMUP não aceitou o usuário e a senha informados.', code: error.code });
  if (error.code === 'SMUP_INVALID_CREDENTIALS') return res.status(400).json({ error: error.message, code: error.code });
  if (error.code === 'SMUP_ACCESS_DENIED') return res.status(403).json({ error: 'A conta não tem autorização para esta consulta.', code: error.code });
  if (error.code === 'SMUP_SESSION_EXPIRED') {
    if (req.smupSessionId) smupSessions.destroy(req.smupSessionId);
    res.clearCookie(SMUP_SESSION_COOKIE, smupCookieOptions);
    return res.status(401).json({ error: error.message, code: error.code });
  }
  if (error.code === 'SMUP_SENSOR_FORMAT_UNCONFIRMED' || error.code === 'SMUP_OBJECT_FORMAT_UNCONFIRMED') return res.status(502).json({ error: error.message, code: error.code });
  if (error.code === 'SMUP_UPSTREAM_ERROR') return res.status(502).json({ error: 'A SMUP não concluiu a consulta. Tente novamente mais tarde.', code: error.code });

  console.error('SMUPLOC API error:', error);
  res.status(500).json({ error: 'Erro interno. Consulte os logs do servidor.' });
});

async function bootstrap() {
  // O banco é opcional para o proxy de consulta à smuP. Recursos locais que dependem
  // de PostgreSQL só poderão ser habilitados depois de provisionamento e autenticação institucional.
  if (pool) {
    const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
    await pool.query(schema);
  }
  const server = app.listen(port, '0.0.0.0', () => console.log(`SMUPLOC API ouvindo na porta ${port}`));
  process.once('SIGTERM', () => server.close(async () => { await pool?.end(); process.exit(0); }));
  process.once('SIGINT', () => server.close(async () => { await pool?.end(); process.exit(0); }));
}

if (process.env.NODE_ENV !== 'test') bootstrap().catch(error => { console.error('Falha ao iniciar API:', error); process.exit(1); });

export { app, pool };
, 0);
  return { rootType: Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value, inspectedNodes: state.nodes, paths: [...new Set(paths)].slice(0, 30), truncated: state.truncated || paths.length > 30 };
}

function publicSensorReadings(data) {
  const hasSensorFields = value => value && typeof value === 'object' && !Array.isArray(value) &&
    ['current', 'description', 'isOnline', 'symbol', 'icon'].some(key =>
      Object.prototype.hasOwnProperty.call(value, key));

  let candidates;
  if (Array.isArray(data)) {
    candidates = data;
  } else if (hasSensorFields(data)) {
    candidates = [data];
  } else if (data && typeof data === 'object') {
    // A resposta observada no teste real vem como { "<chave>": { icon, symbol, ... } }.
    // Aceita um ou vários sensores nomeados, mas só quando cada valor tem campos de sensor reconhecidos.
    const values = Object.values(data);
    candidates = values.length > 0 && values.every(hasSensorFields) ? values : null;
  } else {
    candidates = null;
  }

  if (!candidates || candidates.length === 0 || !candidates.every(hasSensorFields)) {
    const error = new Error('A estrutura de dados atuais retornada pela SMUP ainda precisa ser confirmada.');
    error.code = 'SMUP_SENSOR_FORMAT_UNCONFIRMED';
    throw error;
  }

  return candidates.map(item => ({
    icon: safeText(item.icon, 80),
    symbol: safeText(item.symbol, 80),
    description: safeText(item.description, 180),
    max: safeScalar(item.max),
    min: safeScalar(item.min),
    current: safeScalar(item.current),
    isOnline: safeScalar(item.isOnline),
    mean: safeScalar(item.mean),
    lastAtt: safeScalar(item.lastAtt),
    color: safeText(item.color, 40),
    colorEvt: Array.isArray(item.colorEvt) ? item.colorEvt.filter(value => typeof value === 'string').slice(0, 20).map(value => value.slice(0, 40)) : []
  }));
}

app.post('/api/smup/session', smupLoginLimiter, async (req, res, next) => {
  const previousSessionId = readCookie(req.headers.cookie, SMUP_SESSION_COOKIE);
  if (previousSessionId) {
    smupSessions.destroy(previousSessionId);
    res.clearCookie(SMUP_SESSION_COOKIE, smupCookieOptions);
  }
  const parsed = smupLoginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Informe seu usuário e senha institucionais.' });
  const client = createSmupUserClient();
  try {
    await client.authenticate(parsed.data.username, parsed.data.password);
    const objects = await client.listObjects();
    if (!Array.isArray(objects)) {
      const error = new Error('A lista de objetos da SMUP veio em formato não reconhecido.');
      error.code = 'SMUP_OBJECT_FORMAT_UNCONFIRMED';
      throw error;
    }
    const session = smupSessions.create(client);
    res.cookie(SMUP_SESSION_COOKIE, session.id, smupCookieOptions);
    res.json({ authenticated: true, objectCount: objects.length, expiresAt: session.expiresAt });
  } catch (error) {
    client.logout();
    next(error);
  }
});

app.get('/api/smup/session', requireSmupSession, (_req, res) => {
  res.json({ authenticated: true, provider: 'SMUP', access: 'read-only' });
});

app.delete('/api/smup/session', (req, res) => {
  const sessionId = readCookie(req.headers.cookie, SMUP_SESSION_COOKIE);
  if (sessionId) smupSessions.destroy(sessionId);
  res.clearCookie(SMUP_SESSION_COOKIE, smupCookieOptions);
  res.status(204).end();
});

app.use('/api/smup', (_req, res, next) => {
  res.set('Cache-Control', 'no-store, private');
  res.set('Pragma', 'no-cache');
  next();
});

// Proxy individual e somente leitura: cada chamada usa a sessão SMUP da própria pessoa.
app.get('/api/smup/status', requireSmupSession, (_req, res) => {
  res.json({ configured: true, provider: 'SMUP', access: 'read-only' });
});

app.get('/api/smup/objects', requireSmupSession, smupApiLimiter, async (req, res, next) => {
  try {
    const items = await req.smupClient.listObjects();
    if (!Array.isArray(items)) return res.status(502).json({ error: 'Formato da lista de objetos não reconhecido.', code: 'SMUP_OBJECT_FORMAT_UNCONFIRMED' });
    res.json({ items: items.map(publicSmupObject).filter(item => item.ID_OBJ !== null) });
  } catch (error) { next(error); }
});

app.get('/api/smup/resolve-qr/:identifier', requireSmupSession, smupApiLimiter, async (req, res, next) => {
  const identifier = String(req.params.identifier || '');
  if (!/^[A-Za-z0-9]{16}$/.test(identifier)) {
    return res.status(400).json({ status: 'invalid-request', error: 'O identificador deve ter exatamente 16 caracteres alfanuméricos.' });
  }
  try {
    // Busca somente na lista bruta que a própria conta autenticada pode acessar.
    // Os campos originais não são enviados ao navegador.
    const objects = await req.smupClient.listObjects();
    if (!Array.isArray(objects)) {
      return res.status(502).json({ status: 'upstream-format-error', code: 'SMUP_OBJECT_FORMAT_UNCONFIRMED' });
    }
    let result = findSmupObjectsByQrIdentifier(objects, identifier);
    let matchedObject = result.status === 'matched' ? result.match : null;
    let matchedData = null;

    if (result.status === 'scan-incomplete') {
      return res.status(503).json({ status: 'scan-incomplete', code: 'SMUP_QR_SCAN_INCOMPLETE', error: 'A resposta da SMUP excedeu o limite seguro de análise. Não é possível confirmar ausência ou correspondência.' });
    }

    // Alguns cadastros não trazem o número de série em getObjs, mas podem trazê-lo
    // nos dados do próprio objeto. Só consultamos IDs devolvidos por getObjs
    // na sessão individual atual; nunca tentamos IDs vindos diretamente do QR.
    if (result.status === 'not-found') {
      const authorizedObjects = objects.filter(item =>
        Number.isSafeInteger(Number(item?.ID_OBJ)) && Number(item.ID_OBJ) > 0
      );
      const MAX_OBJECT_DATA_LOOKUPS = 20;
      if (authorizedObjects.length > MAX_OBJECT_DATA_LOOKUPS) {
        return res.status(503).json({
          status: 'scan-incomplete',
          code: 'SMUP_QR_SCAN_INCOMPLETE',
          error: 'A conta possui muitos objetos para uma busca segura neste teste. Nenhuma ausência foi presumida.'
        });
      }

      const dataMatches = [];
      for (const item of authorizedObjects) {
        const objectId = Number(item.ID_OBJ);
        const data = await req.smupClient.getObjectData(objectId);
        const dataResult = findSmupObjectDataByQrIdentifier(objectId, data, identifier);
        if (dataResult.status === 'scan-incomplete') {
          return res.status(503).json({
            status: 'scan-incomplete',
            code: 'SMUP_QR_SCAN_INCOMPLETE',
            error: 'Os dados de um objeto excederam o limite seguro de análise.'
          });
        }
        if (dataResult.status === 'matched') {
          dataMatches.push({ ...dataResult.match, data });
        }
      }

      if (dataMatches.length > 1) {
        return res.status(409).json({
          status: 'ambiguous',
          error: 'O identificador aparece nos dados de mais de um objeto autorizado. Nenhum foi selecionado.'
        });
      }
      if (dataMatches.length === 0) {
        return res.status(404).json({
          status: 'not-found',
          error: 'O identificador não foi encontrado nem na lista nem nos dados dos objetos autorizados desta conta.'
        });
      }
      matchedObject = { objectId: dataMatches[0].objectId, matchedFields: dataMatches[0].matchedFields };
      matchedData = dataMatches[0].data;
    } else if (result.status === 'ambiguous') {
      return res.status(409).json({ status: 'ambiguous', error: 'O identificador aparece em mais de um objeto autorizado. Nenhum foi selecionado.' });
    } else if (result.status !== 'matched') {
      return res.status(400).json({ status: 'invalid-request', error: 'Não foi possível validar o identificador.' });
    }

    // O vínculo sempre deriva de um ID_OBJ autorizado pela lista da própria sessão.
    // Reutiliza dados já consultados no fallback ou consulta uma única vez no caminho direto.
    if (!matchedData) matchedData = await req.smupClient.getObjectData(matchedObject.objectId);
    res.json({
      status: 'matched',
      objectId: matchedObject.objectId,
      matchedFields: matchedObject.matchedFields,
      sensors: publicSensorReadings(matchedData)
    });
  } catch (error) { next(error); }
});

app.get('/api/smup/objects/:objectId/data', requireSmupSession, smupApiLimiter, async (req, res, next) => {
  const id = Number(req.params.objectId);
  if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ error: 'ID do objeto inválido.' });
  try {
    // Confere a lista autorizada da própria sessão antes de aceitar um ID vindo do QR.
    const allowedObjects = await req.smupClient.listObjects();
    if (!Array.isArray(allowedObjects) || !allowedObjects.some(item => Number(item?.ID_OBJ) === id)) {
      return res.status(404).json({ error: 'Este objeto não aparece na lista autorizada desta conta.', code: 'SMUP_OBJECT_NOT_IN_ACCOUNT' });
    }
    const data = await req.smupClient.getObjectData(id);
    res.json({ objectId: id, sensors: publicSensorReadings(data) });
  } catch (error) { next(error); }
});

app.get('/api/smup/objects/:objectId/history', requireSmupSession, smupApiLimiter, async (req, res, next) => {
  return res.status(501).json({ error: 'Histórico ficará indisponível neste piloto inicial.', code: 'SMUP_HISTORY_NOT_ENABLED' });
});

app.post('/api/auth/login', (_req, res) => res.status(410).json({
  error: 'O login local por e-mail e senha foi desativado. Utilize o fluxo institucional SMUP quando ele estiver integrado.',
  code: 'LOCAL_AUTH_DISABLED'
}));

app.get('/api/me', auth(), (req, res) => res.json({ user: req.user }));

app.get('/api/offline/records', auth(), async (req, res, next) => {
  if (!offlineSyncEnabled) return res.status(503).json({ error: 'Sincronização offline desabilitada até aprovação da autenticação institucional.' });
  const environment = idSchema.safeParse(String(req.query.environmentId || ''));
  if (!environment.success) return res.status(400).json({ error: 'Informe um ambiente válido.' });
  try {
    const exists = await pool.query(
      'SELECT 1 FROM environments WHERE organization_id=$1 AND id=$2',
      [req.user.organizationId, environment.data]
    );
    if (!exists.rowCount) return res.status(404).json({ error: 'Ambiente não encontrado nesta organização.' });
    const result = await pool.query(
      `SELECT entity_type AS "entityType", record_id AS "recordId", version, payload,
       updated_at AS "updatedAt"
       FROM offline_records
       WHERE organization_id=$1 AND environment_id=$2
       ORDER BY updated_at ASC LIMIT 1000`,
      [req.user.organizationId, environment.data]
    );
    res.json({ items: result.rows });
  } catch (error) { next(error); }
});

app.post('/api/offline/sync', auth(), async (req, res, next) => {
  if (!offlineSyncEnabled) return res.status(503).json({ error: 'Sincronização offline desabilitada até aprovação da autenticação institucional.' });
  const parsed = offlineSyncRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Lote de sincronização inválido.', details: parsed.error.flatten() });

  const normalized = [];
  for (const operation of parsed.data.operations) {
    const payloadSchema = operation.entityType === 'maintenance-task'
      ? offlineTaskPayloadSchema : offlineEventPayloadSchema;
    const validPayload = payloadSchema.safeParse(operation.payload);
    if (!validPayload.success || validPayload.data.id !== operation.recordId) {
      return res.status(400).json({ error: 'Conteúdo da operação offline inválido.', operationId: operation.operationId });
    }
    normalized.push({ ...operation, payload: validPayload.data });
  }

  const client = await pool.connect();
  const results = [];
  try {
    for (const operation of normalized) {
      await client.query('BEGIN');
      try {
        const previous = await client.query(
          'SELECT result_json FROM offline_operations WHERE organization_id=$1 AND operation_id=$2',
          [req.user.organizationId, operation.operationId]
        );
        if (previous.rowCount) {
          const stored = previous.rows[0].result_json;
          await client.query('COMMIT');
          results.push({ ...stored, status: stored.status === 'accepted' ? 'duplicate' : stored.status });
          continue;
        }

        const operationLockKey = req.user.organizationId + ':operation:' + operation.operationId;
        const lockKey = req.user.organizationId + ':' + operation.entityType + ':' + operation.recordId;
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [operationLockKey]);
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [lockKey]);

        // Reconsulta idempotência depois do lock para resolver duas requisições simultâneas com a mesma chave.
        const duplicateAfterLock = await client.query(
          'SELECT result_json FROM offline_operations WHERE organization_id=$1 AND operation_id=$2',
          [req.user.organizationId, operation.operationId]
        );
        if (duplicateAfterLock.rowCount) {
          const stored = duplicateAfterLock.rows[0].result_json;
          await client.query('COMMIT');
          results.push({ ...stored, status: stored.status === 'accepted' ? 'duplicate' : stored.status });
          continue;
        }

        const environmentId = operation.payload.environmentId;
        const environment = await client.query(
          'SELECT 1 FROM environments WHERE organization_id=$1 AND id=$2',
          [req.user.organizationId, environmentId]
        );
        if (!environment.rowCount) {
          await client.query('ROLLBACK');
          results.push({ operationId: operation.operationId, status: 'invalid-environment' });
          continue;
        }

        if (operation.entityType === 'field-event' && operation.payload.eventType === 'check-out') {
          const checkinLockKey = req.user.organizationId + ':checkin:' + String(operation.payload.relatedEventId || '');
          await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [checkinLockKey]);
          const related = await client.query(
            `SELECT 1 FROM offline_records
             WHERE organization_id=$1 AND entity_type='field-event' AND record_id=$2
               AND environment_id=$3 AND payload->>'eventType'='check-in'`,
            [req.user.organizationId, operation.payload.relatedEventId, environmentId]
          );
          const alreadyClosed = await client.query(
            `SELECT 1 FROM offline_records
             WHERE organization_id=$1 AND entity_type='field-event' AND environment_id=$2
               AND payload->>'eventType'='check-out' AND payload->>'relatedEventId'=$3`,
            [req.user.organizationId, environmentId, operation.payload.relatedEventId]
          );
          if (!related.rowCount || alreadyClosed.rowCount) {
            await client.query('ROLLBACK');
            results.push({ operationId: operation.operationId, status: 'invalid-checkin' });
            continue;
          }
        }

        const current = await client.query(
          `SELECT version, payload FROM offline_records
           WHERE organization_id=$1 AND entity_type=$2 AND record_id=$3 FOR UPDATE`,
          [req.user.organizationId, operation.entityType, operation.recordId]
        );
        const currentVersion = current.rowCount ? Number(current.rows[0].version) : 0;
        if (currentVersion !== operation.expectedVersion) {
          const currentPayload = current.rowCount ? current.rows[0].payload : null;
          await client.query('ROLLBACK');
          results.push({
            operationId: operation.operationId,
            status: 'conflict',
            serverVersion: currentVersion,
            serverPayload: currentPayload
          });
          continue;
        }

        const nextVersion = currentVersion + 1;
        await client.query(
          `INSERT INTO offline_records
           (organization_id, entity_type, record_id, environment_id, version, payload, updated_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (organization_id, entity_type, record_id)
           DO UPDATE SET environment_id=EXCLUDED.environment_id, version=EXCLUDED.version,
             payload=EXCLUDED.payload, updated_by=EXCLUDED.updated_by, updated_at=NOW()`,
          [req.user.organizationId, operation.entityType, operation.recordId, environmentId,
            nextVersion, JSON.stringify(operation.payload), req.user.id]
        );
        await audit(client, req.user, 'offline.' + operation.entityType + '.sync', operation.entityType,
          operation.recordId, { operationId: operation.operationId, version: nextVersion });
        const outcome = { operationId: operation.operationId, status: 'accepted', version: nextVersion };
        await client.query(
          'INSERT INTO offline_operations (organization_id, operation_id, entity_type, record_id, result_json) VALUES ($1,$2,$3,$4,$5)',
          [req.user.organizationId, operation.operationId, operation.entityType, operation.recordId, JSON.stringify(outcome)]
        );
        await client.query('COMMIT');
        results.push(outcome);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }
    res.json({ results });
  } catch (error) { next(error); }
  finally { client.release(); }
});



app.get('/api/environments', auth(), async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, name, client_name AS "clientName", unit_name AS "unitName", building, floor, sector, plan_metadata AS "planMetadata", updated_at AS "updatedAt" FROM environments WHERE organization_id=$1 ORDER BY name',
      [req.user.organizationId]
    );
    res.json({ items: result.rows });
  } catch (error) { next(error); }
});

app.post('/api/environments', auth(), async (req, res, next) => {
  const parsed = environmentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Dados de ambiente inválidos.', details: parsed.error.flatten() });
  const v = parsed.data;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO environments (id, organization_id, name, client_name, unit_name, building, floor, sector, plan_metadata, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (organization_id,id) DO UPDATE SET name=EXCLUDED.name, client_name=EXCLUDED.client_name,
       unit_name=EXCLUDED.unit_name, building=EXCLUDED.building, floor=EXCLUDED.floor, sector=EXCLUDED.sector,
       plan_metadata=EXCLUDED.plan_metadata, updated_at=NOW()`,
      [v.id, req.user.organizationId, v.name, v.clientName, v.unitName, v.building, v.floor, v.sector, JSON.stringify(v.planMetadata), req.user.id]
    );
    await audit(client, req.user, 'environment.upsert', 'environment', v.id);
    await client.query('COMMIT');
    res.status(201).json({ item: v });
  } catch (error) { await client.query('ROLLBACK'); next(error); }
  finally { client.release(); }
});

// Persistência compartilhada exclusiva dos mapas SMUPLOC. Continua protegida pelo login institucional.
app.get('/api/environments/:environmentId/map', auth(), async (req, res, next) => {
  if (!pool) return res.status(503).json({ error: 'PostgreSQL do SMUPLOC ainda não foi configurado.', code: 'SMUPLOC_DATABASE_PENDING' });
  try {
    const environment = await pool.query(
      'SELECT id, name FROM environments WHERE organization_id=$1 AND id=$2',
      [req.user.organizationId, req.params.environmentId]
    );
    if (!environment.rowCount) return res.status(404).json({ error: 'Ambiente não encontrado.' });
    const [plan, assets] = await Promise.all([
      pool.query(
        'SELECT image_mime AS mime, replace(encode(image_data, \'base64\'), chr(10), \'\') AS data, image_width AS width, image_height AS height, updated_at AS \"updatedAt\" FROM environment_floorplans WHERE organization_id=$1 AND environment_id=$2',
        [req.user.organizationId, req.params.environmentId]
      ),
      pool.query(
        'SELECT id AS \"assetId\", x, z AS y, positioned FROM assets WHERE organization_id=$1 AND environment_id=$2 ORDER BY name',
        [req.user.organizationId, req.params.environmentId]
      )
    ]);
    const savedPlan = plan.rows[0];
    res.json({
      environment: environment.rows[0],
      plan: savedPlan ? {
        dataUrl: 'data:' + savedPlan.mime + ';base64,' + savedPlan.data,
        width: savedPlan.width,
        height: savedPlan.height,
        updatedAt: savedPlan.updatedAt
      } : null,
      positions: assets.rows.map(item => ({
        assetId: item.assetId,
        x: item.x,
        y: item.y,
        positioned: item.positioned
      }))
    });
  } catch (error) { next(error); }
});

app.put('/api/environments/:environmentId/map', auth(), async (req, res, next) => {
  if (!pool) return res.status(503).json({ error: 'PostgreSQL do SMUPLOC ainda não foi configurado.', code: 'SMUPLOC_DATABASE_PENDING' });
  const parsed = floorplanPayloadSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Dados do mapa inválidos.', details: parsed.error.flatten() });
  let decodedPlan = null;
  if (parsed.data.plan && parsed.data.plan !== null) {
    decodedPlan = decodeFloorplanDataUrl(parsed.data.plan.dataUrl);
    if (!decodedPlan) return res.status(400).json({ error: 'Imagem inválida. Envie PNG, JPG ou WebP real de até 2 MB.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const environment = await client.query(
      'SELECT 1 FROM environments WHERE organization_id=$1 AND id=$2 FOR UPDATE',
      [req.user.organizationId, req.params.environmentId]
    );
    if (!environment.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Ambiente não encontrado.' });
    }

    if (parsed.data.plan !== undefined) {
      if (parsed.data.plan === null) {
        await client.query(
          'DELETE FROM environment_floorplans WHERE organization_id=$1 AND environment_id=$2',
          [req.user.organizationId, req.params.environmentId]
        );
      } else {
        await client.query(
          `INSERT INTO environment_floorplans
           (organization_id, environment_id, image_mime, image_data, image_width, image_height, updated_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (organization_id, environment_id) DO UPDATE SET
             image_mime=EXCLUDED.image_mime, image_data=EXCLUDED.image_data,
             image_width=EXCLUDED.image_width, image_height=EXCLUDED.image_height,
             updated_by=EXCLUDED.updated_by, updated_at=NOW()`,
          [req.user.organizationId, req.params.environmentId, decodedPlan.mime, decodedPlan.data,
            parsed.data.plan.width, parsed.data.plan.height, req.user.id]
        );
      }
    }

    for (const position of parsed.data.positions || []) {
      const updated = await client.query(
        `UPDATE assets SET x=$1, z=$2, positioned=$3, updated_at=NOW()
         WHERE organization_id=$4 AND environment_id=$5 AND id=$6`,
        [position.x, position.y, position.positioned, req.user.organizationId, req.params.environmentId, position.assetId]
      );
      if (!updated.rowCount) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Um equipamento informado não pertence a este ambiente.', assetId: position.assetId });
      }
    }

    await audit(client, req.user, 'environment.map.updated', 'environment', req.params.environmentId, {
      planChanged: parsed.data.plan !== undefined,
      positionsChanged: parsed.data.positions?.length || 0
    });
    await client.query('COMMIT');
    res.json({ saved: true, environmentId: req.params.environmentId });
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally { client.release(); }
});

app.get('/api/environments/:environmentId/assets', auth(), async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, environment_id AS "environmentId", name, category, manufacturer, model,
       serial_number AS "serialNumber", qr_signature AS "qrSignature", qr_identifier AS "qrIdentifier",
       x, z, positioned, metadata, updated_at AS "updatedAt"
       FROM assets WHERE organization_id=$1 AND environment_id=$2 ORDER BY name`,
      [req.user.organizationId, req.params.environmentId]
    );
    res.json({ items: result.rows });
  } catch (error) { next(error); }
});

app.post('/api/assets', auth(), async (req, res, next) => {
  const parsed = assetSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Dados do ativo inválidos.', details: parsed.error.flatten() });
  const v = parsed.data;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const exists = await client.query('SELECT 1 FROM environments WHERE organization_id=$1 AND id=$2', [req.user.organizationId, v.environmentId]);
    if (!exists.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Ambiente não encontrado nesta organização.' });
    }
    await client.query(
      `INSERT INTO assets (id, organization_id, environment_id, name, category, manufacturer, model,
       serial_number, qr_signature, qr_identifier, x, z, positioned, metadata, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [v.id, req.user.organizationId, v.environmentId, v.name, v.category, v.manufacturer, v.model,
       v.serialNumber, v.qrSignature, v.qrIdentifier, v.x, v.z, v.positioned, JSON.stringify(v.metadata), req.user.id]
    );
    await audit(client, req.user, 'asset.created', 'asset', v.id, { category: v.category, qrSignature: v.qrSignature });
    await client.query('COMMIT');
    res.status(201).json({ item: v });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') return res.status(409).json({ error: 'Ativo ou identificador QR já cadastrado neste ambiente.' });
    next(error);
  } finally { client.release(); }
});

app.patch('/api/assets/:assetId', auth(), async (req, res, next) => {
  const parsed = assetSchema.partial().omit({ id: true, environmentId: true }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Atualização inválida.', details: parsed.error.flatten() });
  const fields = {
    name: 'name', category: 'category', manufacturer: 'manufacturer', model: 'model',
    serialNumber: 'serial_number', qrSignature: 'qr_signature', qrIdentifier: 'qr_identifier',
    x: 'x', z: 'z', positioned: 'positioned', metadata: 'metadata'
  };
  const entries = Object.entries(parsed.data).filter(([key]) => fields[key]);
  if (!entries.length) return res.status(400).json({ error: 'Nenhum campo válido informado.' });
  const values = [req.user.organizationId, req.params.assetId];
  const sets = entries.map(([key, value]) => {
    values.push(key === 'metadata' ? JSON.stringify(value) : value);
    return `${fields[key]}=$${values.length}`;
  });
  values.push(new Date().toISOString());
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const updated = await client.query(
      `UPDATE assets SET ${sets.join(', ')}, updated_at=$${values.length}
       WHERE organization_id=$1 AND id=$2 RETURNING id`, values
    );
    if (!updated.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Ativo não encontrado.' }); }
    await audit(client, req.user, 'asset.updated', 'asset', req.params.assetId, { fields: entries.map(([key]) => key) });
    await client.query('COMMIT');
    res.json({ updated: true });
  } catch (error) { await client.query('ROLLBACK'); next(error); }
  finally { client.release(); }
});

app.delete('/api/assets/:assetId', auth(), async (req, res, next) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const removed = await client.query('DELETE FROM assets WHERE organization_id=$1 AND id=$2 RETURNING id', [req.user.organizationId, req.params.assetId]);
    if (!removed.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Ativo não encontrado.' }); }
    await audit(client, req.user, 'asset.deleted', 'asset', req.params.assetId);
    await client.query('COMMIT');
    res.json({ deleted: true });
  } catch (error) { await client.query('ROLLBACK'); next(error); }
  finally { client.release(); }
});

// O Web Service pode servir o frontend e a API na mesma origem. Isso permite cookie
// HttpOnly SameSite=Strict sem depender de cookies de terceiros entre subdomínios.
for (const directory of ['assets', 'css', 'js']) {
  app.use('/' + directory, express.static(resolve(projectRoot, directory), {
    dotfiles: 'deny',
    index: false,
    fallthrough: true
  }));
}
app.get(['/', '/index.html'], (_req, res) => res.sendFile(resolve(projectRoot, 'index.html')));
app.get(['/reader.html', '/offline.html', '/manifest.webmanifest', '/service-worker.js'], (req, res, next) => {
  const filename = req.path.slice(1);
  res.sendFile(resolve(projectRoot, filename), error => { if (error) next(error); });
});

app.use((error, req, res, _next) => {
  if (error instanceof SyntaxError && Object.prototype.hasOwnProperty.call(error, 'body')) return res.status(400).json({ error: 'JSON inválido.' });
  if (error instanceof z.ZodError) return res.status(400).json({ error: 'Requisição inválida.', details: error.flatten() });
  if (error.message === 'Origem não autorizada pelo CORS.') return res.status(403).json({ error: error.message });
  if (error.code === 'SMUP_LOGIN_REJECTED') return res.status(401).json({ error: 'A SMUP não aceitou o usuário e a senha informados.', code: error.code });
  if (error.code === 'SMUP_INVALID_CREDENTIALS') return res.status(400).json({ error: error.message, code: error.code });
  if (error.code === 'SMUP_ACCESS_DENIED') return res.status(403).json({ error: 'A conta não tem autorização para esta consulta.', code: error.code });
  if (error.code === 'SMUP_SESSION_EXPIRED') {
    if (req.smupSessionId) smupSessions.destroy(req.smupSessionId);
    res.clearCookie(SMUP_SESSION_COOKIE, smupCookieOptions);
    return res.status(401).json({ error: error.message, code: error.code });
  }
  if (error.code === 'SMUP_SENSOR_FORMAT_UNCONFIRMED' || error.code === 'SMUP_OBJECT_FORMAT_UNCONFIRMED') return res.status(502).json({ error: error.message, code: error.code });
  if (error.code === 'SMUP_UPSTREAM_ERROR') return res.status(502).json({ error: 'A SMUP não concluiu a consulta. Tente novamente mais tarde.', code: error.code });

  console.error('SMUPLOC API error:', error);
  res.status(500).json({ error: 'Erro interno. Consulte os logs do servidor.' });
});

async function bootstrap() {
  // O banco é opcional para o proxy de consulta à smuP. Recursos locais que dependem
  // de PostgreSQL só poderão ser habilitados depois de provisionamento e autenticação institucional.
  if (pool) {
    const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
    await pool.query(schema);
  }
  const server = app.listen(port, '0.0.0.0', () => console.log(`SMUPLOC API ouvindo na porta ${port}`));
  process.once('SIGTERM', () => server.close(async () => { await pool?.end(); process.exit(0); }));
  process.once('SIGINT', () => server.close(async () => { await pool?.end(); process.exit(0); }));
}

if (process.env.NODE_ENV !== 'test') bootstrap().catch(error => { console.error('Falha ao iniciar API:', error); process.exit(1); });

export { app, pool };
