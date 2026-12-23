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
