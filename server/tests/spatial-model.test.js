import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../../js/spatial-model.js', import.meta.url), 'utf8');
const context = {};
vm.runInNewContext(source + '\n globalThis.__spatialModel = SpatialModel;', context);
const model = context.__spatialModel;

function environment(overrides = {}) {
  return {
    id: 'mapa-a',
    nome: 'Mapa do pavimento',
    cliente: 'Hospital de Demonstração',
    unidade: 'Bloco A',
    andar: 'Térreo',
    escala: 24,
    cantos: [],
    equipamentos: [],
    ...overrides
  };
}

test('modelo local agrupa mapas do mesmo edifício sem misturar pavimentos', () => {
  const ground = environment({ id: 'ground', andar: 'Térreo' });
  const first = environment({ id: 'first', andar: '1º andar' });
  const groups = model.groupEnvironments([first, ground]);

  assert.equal(groups.length, 1);
  assert.equal(groups[0].environments.length, 2);
  assert.equal(model.normalizeEnvironment(groups[0].environments[0]).floor.name, 'Térreo');
});

test('identificadores de edifício são estáveis para os mesmos dados locais', () => {
  const a = model.normalizeEnvironment(environment({ id: 'a' }));
  const b = model.normalizeEnvironment(environment({ id: 'b' }));
  assert.equal(a.building.id, b.building.id);
  assert.equal(a.floor.id, b.floor.id);
  const firstFloor = model.normalizeEnvironment(environment({ id: 'first', andar: '1º andar' }));
  assert.notEqual(a.floor.id, firstFloor.floor.id);
});

test('modelo do reboot agrupa ambientes no mesmo edifício e pavimento sem misturar coordenadas', () => {
  const floors = model.groupFloorModels([
    { id: 'room-a', name: 'Sala A', building: 'Hospital Demo', floor: 'Terreo', type: 'Sala' },
    { id: 'room-b', name: 'Sala B', building: 'Hospital Demo', floor: 'Piso térreo', type: 'Sala' },
    { id: 'room-c', name: 'Sala C', building: 'Hospital Demo', floor: '1o andar', type: 'Sala' },
    { id: 'room-d', name: 'Sala D', building: 'Anexo', floor: 'Terreo', type: 'Sala' }
  ]);
  const ground = floors.find(item => item.building.name === 'Hospital Demo' && item.floor.level === 0);
  const first = floors.find(item => item.building.name === 'Hospital Demo' && item.floor.level === 1);

  assert.equal(floors.length, 3);
  assert.deepEqual(JSON.parse(JSON.stringify(ground.environmentIds)), ['room-a', 'room-b']);
  assert.notEqual(ground.id, first.id);
  assert.deepEqual(JSON.parse(JSON.stringify(ground.coordinateSystem.axes)), ['x', 'z']);
  assert.equal(ground.coordinateSystem.unit, 'm');
  assert.equal(ground.coordinateSystem.calibrated, false);
  const calibratedGround = {
    ...ground,
    coordinateSystem: {
      ...ground.coordinateSystem,
      pixelsPerMeter: 31.5,
      calibrated: true,
      calibrationMethod: 'two-point-distance'
    }
  };
  const isolated = model.groupFloorModels(
    [
      { id: 'room-a', name: 'Sala A', building: 'Hospital Demo', floor: 'Terreo', type: 'Sala' },
      { id: 'room-c', name: 'Sala C', building: 'Hospital Demo', floor: '1o andar', type: 'Sala' }
    ],
    [calibratedGround]
  );
  const isolatedGround = isolated.find(item => item.floor.level === 0);
  const isolatedFirst = isolated.find(item => item.floor.level === 1);
  assert.equal(isolatedGround.coordinateSystem.pixelsPerMeter, 31.5);
  assert.equal(isolatedFirst.coordinateSystem.pixelsPerMeter, 22);
  assert.equal(isolatedFirst.coordinateSystem.calibrated, false);
});

test('modelos espaciais existentes continuam disponíveis e não são perdidos ao desvincular um pavimento', () => {
  const environment = { id: 'room-a', name: 'Sala A', building: 'Hospital Demo', floor: 'Terreo', type: 'Sala' };
  const initial = model.groupFloorModels([environment]);
  const stored = [{
    ...initial[0],
    coordinateSystem: {
      ...initial[0].coordinateSystem,
      pixelsPerMeter: 31.5,
      calibrated: true,
      calibrationMethod: 'two-point-distance',
      calibratedAt: '2026-12-08T12:00:00.000Z'
    },
    spaces: [{
      id: 'room-polygon',
      name: 'Sala desenhada',
      type: 'room',
      geometry: { type: 'Polygon', coordinates: [[[0, 0], [4, 0], [4, 3], [0, 3]]] }
    }]
  }];
  const updated = model.groupFloorModels([environment], stored);
  const orphaned = model.groupFloorModels([], updated);

  assert.equal(updated[0].coordinateSystem.calibrated, true);
  assert.equal(updated[0].coordinateSystem.pixelsPerMeter, 31.5);
  assert.equal(updated[0].spaces[0].name, 'Sala desenhada');
  assert.deepEqual(JSON.parse(JSON.stringify(orphaned[0].environmentIds)), []);
  assert.equal(orphaned[0].spaces[0].name, 'Sala desenhada');
});

test('níveis conhecidos são interpretados sem inventar nível para nomes livres', () => {
  assert.equal(model.parseFloorLevel('Térreo'), 0);
  assert.equal(model.parseFloorLevel('2º andar'), 2);
  assert.equal(model.parseFloorLevel('1º subsolo'), -1);
  assert.equal(model.parseFloorLevel('Subsolo 2'), -2);
  assert.equal(model.parseFloorLevel('Mezanino técnico'), null);
  assert.equal(model.normalizeEnvironment(environment({ andar: 'Mezanino técnico' })).floor.level, null);
});

test('coordenadas são métricas locais X/Z e a escala não é marcada como calibrada sem medição', () => {
  const spatial = model.normalizeEnvironment(environment({ escala: 42 }));
  assert.deepEqual(JSON.parse(JSON.stringify(spatial.coordinateSystem.axes)), ['x', 'z']);
  assert.equal(spatial.coordinateSystem.unit, 'm');
  assert.equal(spatial.coordinateSystem.pixelsPerMeter, 42);
  assert.equal(spatial.coordinateSystem.calibrated, false);
});

test('contorno legado é preservado como área mapeada ao normalizar o cadastro', () => {
  const spatial = model.normalizeEnvironment(environment({
    cantos: [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 3 }, { x: 0, z: 3 }]
  }));
  const outline = spatial.spaces.find(item => item.source === 'legacy-outline');
  assert.ok(outline);
  assert.equal(outline.geometry.type, 'Polygon');
  assert.equal(outline.geometry.coordinates[0].length, 5);
});

test('polígonos inválidos ou degenerados são recusados', () => {
  assert.equal(model.normalizeGeometry({
    type: 'Polygon',
    coordinates: [[[0, 0], [1, 1], [2, 2]]]
  }), null);
  assert.equal(model.normalizeGeometry({
    type: 'Polygon',
    coordinates: [[[0, 0], [1, 0]]]
  }), null);
});

test('coordenadas ausentes não são convertidas silenciosamente em zero', () => {
  assert.equal(model.normalizeGeometry({ type: 'Point', coordinates: [null, null] }), null);
  assert.equal(model.normalizeGeometry({ type: 'Point', coordinates: ['', ''] }), null);
  assert.equal(model.normalizeGeometry({ type: 'Point', coordinates: [0, 0] }).coordinates[0], 0);
});

test('tipo de espaço exige a geometria correspondente', () => {
  const salaComoPonto = model.normalizeSpace({
    name: 'Sala inválida',
    type: 'room',
    geometry: { type: 'Point', coordinates: [1, 2] }
  }, 'mapa-a');
  assert.equal(salaComoPonto, null);
});
test('pontos de porta e elevador são armazenados sem depender de serviço externo', () => {
  const door = model.normalizeSpace({
    id: 'door-1',
    name: 'Porta do laboratório',
    type: 'door',
    geometry: { type: 'Point', coordinates: [2.5, -1.25] }
  }, 'mapa-a');
  const invalidDoor = model.normalizeSpace({
    name: 'Porta inválida',
    type: 'door',
    geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1]]] }
  }, 'mapa-a');

  assert.equal(door.geometry.type, 'Point');
  assert.deepEqual(JSON.parse(JSON.stringify(door.geometry.coordinates)), [2.5, -1.25]);
  assert.equal(invalidDoor, null);
});

test('espaços locais podem ser adicionados, listados e removidos sem apagar o contorno legado', () => {
  const env = environment({
    cantos: [{ x: 0, z: 0 }, { x: 6, z: 0 }, { x: 6, z: 4 }, { x: 0, z: 4 }]
  });
  env.spatial = model.normalizeEnvironment(env);
  const result = model.addSpace(env, {
    name: 'Corredor principal',
    type: 'corridor',
    geometry: { type: 'Polygon', coordinates: [[[0, 0], [6, 0], [6, 1], [0, 1]]] }
  });

  assert.equal(result.ok, true);
  assert.ok(env.spatial.spaces.some(item => item.name === 'Corredor principal'));
  assert.equal(model.removeSpace(env, result.space.id), true);
  assert.ok(env.spatial.spaces.some(item => item.source === 'legacy-outline'));
});

test('calibração de dois pontos é persistida como metadado explícito', () => {
  const env = environment();
  assert.equal(model.registerCalibration(env, 31.5), true);
  assert.equal(env.spatial.coordinateSystem.calibrated, true);
  assert.equal(env.spatial.coordinateSystem.calibrationMethod, 'two-point-distance');
  assert.equal(env.spatial.coordinateSystem.pixelsPerMeter, 31.5);
  assert.equal(model.registerCalibration(env, 101), false);
});

test('reboot carrega o modelo espacial, mas mantém o editor de canvas legado fora da interface', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  assert.match(html, /js\/spatial-model\.js/);
  assert.doesNotMatch(html, /js\/spatial-editor\.js/);
  assert.match(html, /id="view-mapa"/);
  assert.match(html, /id="building-select"/);
  assert.match(html, /id="floor-select"/);
});

test('marcadores de portas e conectores verticais são desenhados no minimapa', async () => {
  const editorSource = await readFile(new URL('../../js/spatial-editor.js', import.meta.url), 'utf8');
  const environment = {
    id: 'mapa-a',
    spatial: {
      layerVisibility: { spaces: true },
      spaces: [{
        id: 'elevador-1',
        name: 'Elevador principal',
        type: 'elevator',
        geometry: { type: 'Point', coordinates: [2, 3] },
        source: 'local'
      }]
    }
  };
  const editorContext = {
    State: { ambienteAtualId: 'mapa-a', obterAmbienteAtual: () => environment },
    SpatialModel: model,
    document: { addEventListener() {} }
  };
  vm.runInNewContext(editorSource + ';globalThis.__editor = SpatialEditor;', editorContext);
  const calls = [];
  const canvas = {
    save() {}, restore() {}, setLineDash() {}, beginPath() {},
    rect() { calls.push('rect'); }, arc() { calls.push('arc'); },
    moveTo() {}, lineTo() {}, closePath() {}, fill() {},
    stroke() {}, fillRect() {}, fillText() {},
    measureText() { return { width: 40 }; }
  };
  editorContext.__editor.desenhar(canvas, 8, 60, 60, false);
  assert.ok(calls.includes('rect'), 'o elevador deve ter um marcador visível no minimapa');
});
