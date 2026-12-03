import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../../js/indoor-graph.js', import.meta.url), 'utf8');
const context = { document: { addEventListener() {} } };
vm.runInNewContext(source + ';globalThis.__graph = IndoorGraph;', context);
const graph = context.__graph;

function node(id, floorId = 'floor-0', type = 'waypoint', x = 0, z = 0, floorName = 'Térreo') {
  return {
    id,
    buildingId: 'building-a',
    environmentId: floorId === 'floor-0' ? 'env-0' : 'env-1',
    floorId,
    floorName,
    floorLevel: floorId === 'floor-0' ? 0 : 1,
    type,
    name: id,
    x,
    z
  };
}

function edge(id, from, to, type = 'walk', extra = {}) {
  return { id, from, to, type, ...extra };
}

test('Dijkstra escolhe o caminho conectado de menor custo e ignora trecho bloqueado', () => {
  const input = {
    buildingId: 'building-a',
    nodes: [
      node('a', 'floor-0', 'waypoint', 0, 0),
      node('b', 'floor-0', 'waypoint', 10, 0),
      node('c', 'floor-0', 'waypoint', 0, 2)
    ],
    edges: [
      edge('ab', 'a', 'b', 'walk', { blocked: true }),
      edge('ac', 'a', 'c'),
      edge('cb', 'c', 'b')
    ]
  };
  const route = graph.shortestPath(input, 'a', 'b');
  assert.deepEqual(Array.from(route.nodeIds), ['a', 'c', 'b']);
  assert.deepEqual(Array.from(route.edgeIds), ['ac', 'cb']);
});

test('rota respeita conexões de mão única', () => {
  const input = {
    buildingId: 'building-a',
    nodes: [node('a'), node('b', 'floor-0', 'waypoint', 2, 0)],
    edges: [edge('ab', 'a', 'b', 'walk', { oneWay: true })]
  };
  assert.ok(graph.shortestPath(input, 'a', 'b'));
  assert.equal(graph.shortestPath(input, 'b', 'a'), null);
});

test('conexão entre pavimentos exige elevador, escada ou rampa e pontas compatíveis', () => {
  const valid = {
    buildingId: 'building-a',
    nodes: [
      node('e0', 'floor-0', 'elevator', 1, 1, 'Térreo'),
      node('e1', 'floor-1', 'elevator', 1, 1, '1º andar')
    ],
    edges: [edge('lift', 'e0', 'e1', 'elevator')]
  };
  assert.equal(graph.normalizeGraph(valid).edges.length, 1);

  const invalid = {
    buildingId: 'building-a',
    nodes: [
      node('a', 'floor-0', 'waypoint', 1, 1),
      node('b', 'floor-1', 'waypoint', 1, 1, '1º andar')
    ],
    edges: [edge('fake-floor-jump', 'a', 'b', 'walk')]
  };
  assert.equal(graph.normalizeGraph(invalid).edges.length, 0);
});

test('rota entre pavimentos usa somente o conector vertical cadastrado', () => {
  const input = {
    buildingId: 'building-a',
    nodes: [
      node('lobby', 'floor-0', 'waypoint', 0, 0, 'Térreo'),
      node('lift-0', 'floor-0', 'elevator', 2, 0, 'Térreo'),
      node('lift-1', 'floor-1', 'elevator', 2, 0, '1º andar'),
      node('room', 'floor-1', 'waypoint', 5, 0, '1º andar')
    ],
    edges: [
      edge('hall', 'lobby', 'lift-0'),
      edge('lift', 'lift-0', 'lift-1', 'elevator'),
      edge('upper-hall', 'lift-1', 'room')
    ]
  };
  const route = graph.shortestPath(input, 'lobby', 'room');
  assert.deepEqual(Array.from(route.nodeIds), ['lobby', 'lift-0', 'lift-1', 'room']);
  const steps = graph.directions(route).map(item => item.text);
  assert.ok(steps.some(text => text.includes('Use o elevador')));
  assert.ok(steps.some(text => text.includes('1º andar')));
});

test('modo acessível exclui escadas e mantém elevador/rampa acessíveis', () => {
  const input = {
    buildingId: 'building-a',
    nodes: [
      node('a'),
      node('stairs-0', 'floor-0', 'stair', 1, 0),
      node('stairs-1', 'floor-1', 'stair', 1, 0, '1º andar'),
      node('lift-0', 'floor-0', 'elevator', 2, 0),
      node('lift-1', 'floor-1', 'elevator', 2, 0, '1º andar'),
      node('b', 'floor-1', 'waypoint', 4, 0, '1º andar')
    ],
    edges: [
      edge('stairs-a', 'a', 'stairs-0'),
      edge('stairs-b', 'stairs-0', 'stairs-1', 'stair'),
      edge('stairs-c', 'stairs-1', 'b'),
      edge('lift-a', 'a', 'lift-0'),
      edge('lift-b', 'lift-0', 'lift-1', 'elevator'),
      edge('lift-c', 'lift-1', 'b')
    ]
  };
  const route = graph.shortestPath(input, 'a', 'b', { accessibleOnly: true });
  assert.ok(route);
  assert.ok(route.edges.every(item => item.accessible));
  assert.ok(route.edgeIds.includes('lift-b'));
  assert.ok(!route.edgeIds.includes('stairs-b'));
});

test('largura estreita ou tipo escada não é classificado como acessível', () => {
  const input = {
    buildingId: 'building-a',
    nodes: [node('a'), node('b', 'floor-0', 'waypoint', 2, 0)],
    edges: [edge('narrow', 'a', 'b', 'walk', { width: 0.7, accessible: true })]
  };
  const normalized = graph.normalizeGraph(input);
  assert.equal(normalized.edges[0].accessible, false);
});

test('refresh atualiza seletores sem chamar uma função global inexistente', () => {
  const context = {
    document: {
      addEventListener() {},
      getElementById() { return null; }
    },
    State: {
      ambientes: [],
      obterAmbienteAtual() { return null; }
    }
  };
  vm.runInNewContext(source + ';globalThis.__graph = IndoorGraph;', context);
  assert.doesNotThrow(() => context.__graph.refresh());
});

test('otimizador sugere sequência de visitas pelo menor próximo percurso conectado', () => {
  const input = {
    buildingId: 'building-a',
    nodes: [
      node('start', 'floor-0', 'waypoint', 0, 0),
      node('near', 'floor-0', 'waypoint', 2, 0),
      node('middle', 'floor-0', 'waypoint', 2, 3),
      node('far', 'floor-0', 'waypoint', 10, 0)
    ],
    edges: [
      edge('start-near', 'start', 'near'),
      edge('near-middle', 'near', 'middle'),
      edge('middle-far', 'middle', 'far'),
      edge('start-far', 'start', 'far')
    ]
  };
  const result = graph.optimizeVisitSequence(input, 'start', ['far', 'middle', 'near']);
  assert.deepEqual(Array.from(result.sequence), ['near', 'middle', 'far']);
  assert.equal(result.legs.length, 3);
  assert.equal(result.unreachable.length, 0);
  assert.equal(result.strategy, 'nearest-next');
});

test('otimizador separa destinos sem caminho em vez de fingir uma sequência completa', () => {
  const input = {
    buildingId: 'building-a',
    nodes: [
      node('start', 'floor-0', 'waypoint', 0, 0),
      node('reachable', 'floor-0', 'waypoint', 2, 0),
      node('isolated', 'floor-1', 'waypoint', 2, 0, '1º andar')
    ],
    edges: [edge('start-reachable', 'start', 'reachable')]
  };
  const result = graph.optimizeVisitSequence(input, 'start', ['reachable', 'isolated']);
  assert.deepEqual(Array.from(result.sequence), ['reachable']);
  assert.deepEqual(Array.from(result.unreachable), ['isolated']);
});

test('segmento que cruza parede cadastrada é recusado; caminho livre continua válido', () => {
  const wall = { x1: 5, z1: -1, x2: 5, z2: 1, largura: 0.2 };
  assert.equal(graph.intersectsObstacle({ x: 0, z: 0 }, { x: 10, z: 0 }, [wall]), true);
  assert.equal(graph.intersectsObstacle({ x: 0, z: 3 }, { x: 10, z: 3 }, [wall]), false);
});

test('conexões que cruzam áreas restritas são recusadas mesmo sem parede desenhada', () => {
  const restricted = [{
    id: 'restricted-lab',
    type: 'restricted',
    geometry: {
      type: 'Polygon',
      coordinates: [[[4, -1], [6, -1], [6, 1], [4, 1], [4, -1]]]
    }
  }];
  assert.equal(graph.intersectsRestrictedArea({ x: 0, z: 0 }, { x: 10, z: 0 }, restricted), true);
  assert.equal(graph.intersectsRestrictedArea({ x: 0, z: 3 }, { x: 10, z: 3 }, restricted), false);
  assert.equal(graph.intersectsRestrictedArea({ x: 5, z: 0 }, { x: 10, z: 0 }, restricted), true);
});

test('pontos, conexões e bloqueios mantêm identificadores e estados normalizados', () => {
  const input = {
    buildingId: 'building-a',
    nodes: [node('a'), node('b', 'floor-0', 'waypoint', 3, 0)],
    edges: [edge('ab', 'a', 'b', 'walk', { blocked: true, width: 1.1 })]
  };
  const normalized = graph.normalizeGraph(input);
  assert.equal(normalized.nodes.length, 2);
  assert.equal(normalized.edges[0].blocked, true);
  assert.equal(normalized.edges[0].accessible, true);
  assert.equal(normalized.edges[0].cost, 3);
});

test('interface e integração carregam o grafo antes do controlador de eventos e exportam a rede', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const state = await readFile(new URL('../../js/state.js', import.meta.url), 'utf8');
  const environments = await readFile(new URL('../../js/environments.js', import.meta.url), 'utf8');
  assert.ok(html.indexOf('js/indoor-graph.js') < html.indexOf('js/app.js'));
  for (const id of ['indoor-node-name', 'indoor-node-list', 'indoor-edge-from', 'indoor-edge-to', 'indoor-route-destination', 'indoor-route-steps', 'indoor-visit-target-list', 'indoor-visit-order']) {
    assert.ok(html.includes('id="' + id + '"'), 'ID ausente: ' + id);
  }
  assert.match(state, /navegacao:\s*['"]smuploc_indoor_graphs_v1['"]/);
  assert.match(state, /importBuildingGraph/);
  assert.match(environments, /navegacaoEdificio/);
});

test('pontos com coordenadas ausentes ou vazias são recusados, sem convertê-las em origem', () => {
  const input = {
    buildingId: 'building-a',
    nodes: [
      node('valid', 'floor-0', 'waypoint', 0, 0),
      { ...node('blank-x'), x: '' },
      { ...node('null-z'), z: null }
    ],
    edges: []
  };
  const normalized = graph.normalizeGraph(input);
  assert.deepEqual(Array.from(normalized.nodes.map(item => item.id)), ['valid']);
});

test('encaixe de aproximação no nó também respeita áreas restritas', async () => {
  const source = await readFile(new URL('../../js/indoor-graph.js', import.meta.url), 'utf8');
  assert.match(source, /!intersectsObstacle\(position, item\.node, obstacles\)/);
  assert.match(source, /!intersectsRestrictedArea\(position, item\.node, spaces\)/);
});
