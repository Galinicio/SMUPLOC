import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('perfil SMUPLOC deixa claro que apelido e avatar são locais e separados da identidade SMUP', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const profile = await readFile(new URL('../../js/profile-smuploc.js', import.meta.url), 'utf8');
  assert.match(html, /id="profile-dialog"/);
  assert.match(html, /id="profile-nickname"/);
  assert.match(html, /não altera seu nome, usuário ou permissões na nuvem SMUP/i);
  assert.match(html, /ainda bloqueadas/i);
  assert.match(profile, /smuploc-profile-v1:/);
  assert.match(profile, /window\.AuthUI\?\.usuario\?\.id/);
  assert.match(profile, /'device'/);
});

test('SMUPinho possui cena 3D procedural com marca frontal e paleta SMUP', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const model = await readFile(new URL('../../js/smupinho-3d.js', import.meta.url), 'utf8');
  assert.match(html, /type="module" src="js\/smupinho-3d\.js"/);
  assert.match(model, /CapsuleGeometry/);
  assert.match(model, /fillText\('SMUP'/);
  assert.match(model, /setColor\(value\)/);
  assert.match(model, /requestAnimationFrame/);
});
