import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../../js/indoor-positioning.js', import.meta.url), 'utf8');
const context = {};
vm.runInNewContext(source + ';globalThis.__positioning = IndoorPositioning;', context);
const positioning = context.__positioning;

test('origem manual e QR criam estados com fontes e margens diferentes', () => {
  const manual = positioning.criar({ x: 4, z: 8 }, 'manual', 100);
  const qr = positioning.criar({ x: 4, z: 8 }, 'qr-environment', 100);
  assert.equal(manual.source, 'manual'); assert.equal(manual.errorM, 0.8);
  assert.equal(qr.source, 'qr-environment'); assert.equal(qr.errorM, 0.2);
  assert.equal(positioning.criar({ x: NaN, z: 2 }), null);
});

test('passos projetam deslocamento coerente nos quatro pontos cardeais', () => {
  const start = positioning.criar({ x: 0, z: 0 }, 'qr-environment');
  const north = positioning.aplicarPasso(start, 0, 1, 0, 200).state;
  const east = positioning.aplicarPasso(start, 90, 1, 0, 200).state;
  const south = positioning.aplicarPasso(start, 180, 1, 0, 200).state;
  const west = positioning.aplicarPasso(start, 270, 1, 0, 200).state;
  assert.ok(Math.abs(north.x) < 0.001); assert.equal(north.z, -1);
  assert.equal(east.x, 1); assert.ok(Math.abs(east.z) < 0.001);
  assert.equal(south.z, 1); assert.equal(west.x, -1);
});

test('offset da planta é aplicado e entradas inválidas não deslocam posição', () => {
  const start = positioning.criar({ x: 2, z: 3 });
  const shifted = positioning.aplicarPasso(start, 90, 0.5, 90);
  assert.ok(Math.abs(shifted.state.x - 2) < 0.001); assert.equal(shifted.state.z, 2.5);
  assert.equal(positioning.aplicarPasso(start, null, 0.65).ok, false);
  assert.equal(positioning.aplicarPasso(start, 90, 2).ok, false);
});

test('incerteza cresce com passos e QR corrige deriva e zera passos desde âncora', () => {
  let state = positioning.criar({ x: 0, z: 0 }, 'qr-environment');
  for (let i = 0; i < 20; i += 1) state = positioning.aplicarPasso(state, 90, 0.65, 0).state;
  assert.ok(state.errorM > 0.2); assert.equal(state.stepsSinceAnchor, 20);
  const fixed = positioning.corrigirPorAncora(state, { id: 'ref-1', x: 8, z: 12 }, 500).state;
  assert.equal(fixed.x, 8); assert.equal(fixed.z, 12); assert.equal(fixed.errorM, 0.2);
  assert.equal(fixed.stepsSinceAnchor, 0); assert.equal(fixed.lastAnchorId, 'ref-1');
  assert.equal(fixed.anchorCount, 1);
});

test('correção por âncora recusa coordenadas inválidas', () => {
  assert.equal(positioning.corrigirPorAncora(null, { x: 'bad', z: 1 }).ok, false);
});

test('suavização da bússola cruza 359° para 1° pelo menor arco', () => {
  const value = positioning.suavizarDirecao(359, 1, 0.5);
  assert.ok(Math.min(value, 360 - value) < 1);
  assert.equal(positioning.suavizarDirecao(10, null), 10);
});

test('calibração calcula passo médio e rejeita amostras impraticáveis', () => {
  const result = positioning.calibrarComprimentoPasso(20, 13);
  assert.equal(result.ok, true); assert.equal(result.strideLength, 0.65);
  assert.equal(positioning.calibrarComprimentoPasso(2, 5).ok, false);
  assert.equal(positioning.calibrarComprimentoPasso(10, 30).ok, false);
});

test('resumo distingue origem e deixa claro que a incerteza é heurística', () => {
  const summary = positioning.resumo(positioning.criar({ x: 1, z: 2 }, 'manual'));
  assert.match(summary, /posição marcada manualmente/);
  assert.match(summary, /incerteza heurística/);
});

test('HTML carrega núcleo antes do tracker e oferece controles de QR/calibração', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const equipment = await readFile(new URL('../../js/equipments.js', import.meta.url), 'utf8');
  const anchors = await readFile(new URL('../../js/spatial-anchors.js', import.meta.url), 'utf8');
  const tracker = await readFile(new URL('../../js/indoor-tracker.js', import.meta.url), 'utf8');
  assert.ok(html.indexOf('js/indoor-positioning.js') < html.indexOf('js/indoor-tracker.js'));
  assert.ok(html.includes('id="spatial-anchor-qr"')); assert.ok(html.includes('id="indoor-position-quality"'));
  assert.ok(html.includes('IndoorTracker.calibrarPassoComDistancia()'));
  assert.match(equipment, /Gerar QR da referência/); assert.match(anchors, /smuploc-spatial-anchor/);
  assert.match(anchors, /environmentId/); assert.match(tracker, /IndoorPositioning\.aplicarPasso/);
});
