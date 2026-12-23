import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('schema cria isolamento por organização e chave composta de ambiente/ativo', async () => {
  const sql = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
  assert.match(sql, /PRIMARY KEY \(organization_id, id\)/);
  assert.match(sql, /FOREIGN KEY \(organization_id, environment_id\)/);
  assert.match(sql, /assets_qr_identifier_unique/);
  assert.match(sql, /audit_events/);
});

test('schema não armazena senha de Access Point em coluna dedicada', async () => {
  const sql = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
  assert.doesNotMatch(sql, /access_point_password|wifi_password|password_qr/i);
});

test('schema não cria identidade local nem armazena senha ou perfil de usuário', async () => {
  const sql = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
  assert.doesNotMatch(sql, /CREATE TABLE IF NOT EXISTS users/i);
  assert.doesNotMatch(sql, /password_hash|users_email_global_unique/i);
  assert.doesNotMatch(sql, /REFERENCES users\s*\(/i);
  assert.match(sql, /actor_user_id TEXT/);
});

test('schema mantém plantas próprias em armazenamento separado e limitado', async () => {
  const sql = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS environment_floorplans/);
  assert.match(sql, /image_data BYTEA NOT NULL/);
  assert.match(sql, /image_mime IN \('image\/png', 'image\/jpeg', 'image\/webp'\)/);
  assert.match(sql, /octet_length\(image_data\) BETWEEN 1 AND 2097152/);
  assert.match(sql, /FOREIGN KEY \(organization_id, environment_id\)/);
});

test('mapa compartilhado possui leitura e gravação autenticadas, isoladas por organização', async () => {
  const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(source, /app\.get\('\/api\/environments\/:environmentId\/map', auth\(\)/);
  assert.match(source, /app\.put\('\/api\/environments\/:environmentId\/map', auth\(\)/);
  assert.match(source, /environment_floorplans/);
  assert.match(source, /WHERE organization_id=\$1 AND environment_id=\$2/);
  assert.match(source, /image_data/);
  assert.match(source, /2 \* 1024 \* 1024/);
  assert.ok(source.includes(String.raw`image\/(?:png|jpeg|webp)`));
  assert.match(source, /position\.positioned, req\.user\.organizationId/);
  assert.doesNotMatch(source.slice(source.indexOf("app.get('/api/environments/:environmentId/map'"), source.indexOf("app.get('/api/environments/:environmentId/assets'")), /smupApi\.(?:create|update|delete|send)/);
});

test('resolução do QR só consulta dados após vínculo único e trata varredura incompleta', async () => {
  const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  const routeStart = source.indexOf("app.get('/api/smup/resolve-qr/:identifier'");
  const routeEnd = source.indexOf("app.get('/api/smup/objects/:objectId/data'", routeStart);
  const route = source.slice(routeStart, routeEnd);
  assert.ok(routeStart >= 0 && routeEnd > routeStart);
  assert.match(route, /result\.status === 'scan-incomplete'/);
  assert.match(route, /result\.status === 'ambiguous'/);
  assert.match(route, /result\.status === 'not-found'/);
  assert.match(route, /getObjectData\(objectId\)/);
  assert.match(route, /getObjectData\(matchedObject\.objectId\)/);
  assert.match(route, /diagnostic: \{ stage: 'authorized-object-data-search'/);
  assert.match(route, /summarizeSmupDataShape\(data\)/);
  assert.match(route, /sensors: publicSensorReadings\(matchedData\)/);
});
