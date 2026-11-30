/**
 * IndoorGraph — rede caminhável indoor por edifício.
 * O grafo é cadastrado manualmente: somente conexões confirmadas pelo operador
 * são consideradas caminháveis. Não cria linhas retas entre pavimentos.
 *
 * Persistência: localStorage (um grafo por edifício), incluído na exportação
 * JSON de cada pavimento para transporte junto aos mapas locais.
 */
const IndoorGraph = (() => {
  const STORAGE_KEY = "smuploc_indoor_graphs_v1";
  const VERSION = 1;
  const NODE_TYPES = new Set(["waypoint", "door", "entrance", "elevator", "stair", "ramp"]);
  const EDGE_TYPES = new Set(["walk", "door", "elevator", "stair", "ramp"]);
  const VERTICAL_TYPES = new Set(["elevator", "stair", "ramp"]);
  const LABELS = {
    waypoint: "Ponto de passagem",
    door: "Porta",
    entrance: "Entrada",
    elevator: "Elevador",
    stair: "Escada",
    ramp: "Rampa",
    walk: "Caminho",
    stairs: "Escada",
    restricted: "Acesso restrito"
  };

  let cache = null;
  let captura = null;
  let rotaAtual = null;
  let rotaErro = "";
  let destinoSelecionado = "";
  let apenasAcessivel = false;
  const selectedVisits = new Set();

  function texto(value, max = 120) {
    return String(value == null ? "" : value).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
  }

  function idSeguro(value, fallback = "") {
    return texto(value, 120).replace(/[^a-zA-Z0-9_-]/g, "_") || fallback;
  }

  function novoId(prefix = "nav") {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return prefix + "_" + crypto.randomUUID();
    }
    return prefix + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 9);
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeNode(input) {
    if (!input || typeof input !== "object") return null;
    const hasCoordinate = value => value !== null && value !== undefined &&
      !(typeof value === "string" && value.trim() === "") && Number.isFinite(Number(value));
    if (!hasCoordinate(input.x) || !hasCoordinate(input.z)) return null;
    const x = Number(input.x);
    const z = Number(input.z);
    const type = String(input.type || "waypoint");
    const id = idSeguro(input.id);
    const environmentId = idSeguro(input.environmentId);
    const floorId = idSeguro(input.floorId);
    if (!id || !environmentId || !floorId || !NODE_TYPES.has(type) ||
        !Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 100000 || Math.abs(z) > 100000) return null;
    const level = typeof input.floorLevel === "number" && Number.isFinite(input.floorLevel)
      ? input.floorLevel : null;
    return {
      id,
      name: texto(input.name, 100) || LABELS[type],
      type,
      buildingId: idSeguro(input.buildingId),
      environmentId,
      floorId,
      floorName: texto(input.floorName, 60) || "Pavimento não identificado",
      floorLevel: level,
      x: Number(x.toFixed(4)),
      z: Number(z.toFixed(4)),
      createdAt: texto(input.createdAt, 40) || null
    };
  }

  function normalizeEdge(input, nodeMap) {
    if (!input || typeof input !== "object") return null;
    const id = idSeguro(input.id);
    const from = idSeguro(input.from);
    const to = idSeguro(input.to);
    const type = String(input.type || "walk");
    const a = nodeMap.get(from);
    const b = nodeMap.get(to);
    if (!id || !a || !b || from === to || !EDGE_TYPES.has(type)) return null;
    const crossFloor = a.floorId !== b.floorId;
    if (crossFloor) {
      if (!VERTICAL_TYPES.has(type) || a.type !== type || b.type !== type) return null;
    } else if (VERTICAL_TYPES.has(type)) {
      return null;
    }
    const width = Number(input.width);
    const requestedAccessible = input.accessible !== false;
    return {
      id,
      from,
      to,
      type,
      width: Number.isFinite(width) ? Math.max(0.4, Math.min(8, width)) : 1.2,
      accessible: requestedAccessible && type !== "stair" && (!Number.isFinite(width) || width >= 0.9),
      blocked: input.blocked === true,
      oneWay: input.oneWay === true,
      label: texto(input.label, 100) || (crossFloor ? LABELS[type] : LABELS[type === "door" ? "door" : "walk"]),
      cost: crossFloor
        ? (Number.isFinite(Number(input.cost)) ? Math.max(1, Math.min(1000, Number(input.cost))) : (type === "stair" ? 18 : type === "ramp" ? 12 : 8))
        : Math.hypot(b.x - a.x, b.z - a.z),
      createdAt: texto(input.createdAt, 40) || null
    };
  }

  function normalizeGraph(input, buildingId) {
    const graph = input && typeof input === "object" ? input : {};
    const nodes = (Array.isArray(graph.nodes) ? graph.nodes : [])
      .map(normalizeNode).filter(node => node && (!buildingId || !node.buildingId || node.buildingId === buildingId))
      .map(node => ({ ...node, buildingId: buildingId || node.buildingId }));
    const nodeMap = new Map(nodes.map(node => [node.id, node]));
    const edges = (Array.isArray(graph.edges) ? graph.edges : [])
      .map(edge => normalizeEdge(edge, nodeMap)).filter(Boolean);
    return {
      version: VERSION,
      buildingId: buildingId || idSeguro(graph.buildingId),
      nodes,
      edges,
      updatedAt: texto(graph.updatedAt, 40) || null
    };
  }

  function addNode(graphInput, input, idFactory = () => novoId("node")) {
    const graph = normalizeGraph(graphInput, graphInput && graphInput.buildingId);
    const node = normalizeNode({ ...input, id: input && input.id || idFactory(), buildingId: graph.buildingId });
    if (!node) return { ok: false, reason: "Ponto inválido: confira o pavimento, o tipo e as coordenadas." };
    if (graph.nodes.some(item => item.id === node.id)) return { ok: false, reason: "Já existe um ponto com esse identificador." };
    graph.nodes.push(node);
    return { ok: true, graph, node };
  }

  function addEdge(graphInput, input, idFactory = () => novoId("edge")) {
    const graph = normalizeGraph(graphInput, graphInput && graphInput.buildingId);
    const edge = normalizeEdge({ ...input, id: input && input.id || idFactory() }, new Map(graph.nodes.map(node => [node.id, node])));
    if (!edge) {
      return {
        ok: false,
        reason: "Conexão inválida. Em um mesmo pavimento use caminho/porta; entre pavimentos use o mesmo tipo de elevador, escada ou rampa nas duas pontas."
      };
    }
    if (graph.edges.some(item =>
      (item.from === edge.from && item.to === edge.to) ||
      (!item.oneWay && item.from === edge.to && item.to === edge.from)
    )) return { ok: false, reason: "Esses pontos já possuem uma conexão." };
    graph.edges.push(edge);
    return { ok: true, graph, edge };
  }

  function shortestPath(graphInput, startId, goalId, options = {}) {
    const graph = normalizeGraph(graphInput, graphInput && graphInput.buildingId);
    const nodes = new Map(graph.nodes.map(node => [node.id, node]));
    if (!nodes.has(startId) || !nodes.has(goalId)) return null;
    const adjacency = new Map(graph.nodes.map(node => [node.id, []]));
    for (const edge of graph.edges) {
      if (edge.blocked || (options.accessibleOnly && !edge.accessible)) continue;
      if (typeof options.edgeAllowed === "function" && !options.edgeAllowed(edge, nodes.get(edge.from), nodes.get(edge.to))) continue;
      adjacency.get(edge.from).push({ edge, next: edge.to, cost: edge.cost });
      if (!edge.oneWay) adjacency.get(edge.to).push({ edge, next: edge.from, cost: edge.cost });
    }

    const distances = new Map([[startId, 0]]);
    const previous = new Map();
    const pending = new Set([startId]);
    while (pending.size) {
      let current = null;
      let best = Infinity;
      pending.forEach(id => {
        const cost = distances.get(id);
        if (cost < best) {
          current = id;
          best = cost;
        }
      });
      if (current === null || best === Infinity) break;
      if (current === goalId) break;
      pending.delete(current);
      for (const item of adjacency.get(current) || []) {
        const candidate = best + item.cost;
        if (candidate < (distances.get(item.next) ?? Infinity)) {
          distances.set(item.next, candidate);
          previous.set(item.next, { from: current, edgeId: item.edge.id });
          pending.add(item.next);
        }
      }
    }
    if (!distances.has(goalId)) return null;

    const nodeIds = [goalId];
    const edgeIds = [];
    let cursor = goalId;
    while (cursor !== startId) {
      const step = previous.get(cursor);
      if (!step) return null;
      edgeIds.push(step.edgeId);
      cursor = step.from;
      nodeIds.push(cursor);
    }
    nodeIds.reverse();
    edgeIds.reverse();
    const edges = new Map(graph.edges.map(edge => [edge.id, edge]));
    return {
      nodeIds,
      nodes: nodeIds.map(id => nodes.get(id)),
      edgeIds,
      edges: edgeIds.map(id => edges.get(id)),
      score: distances.get(goalId)
    };
  }

  function optimizeVisitSequence(graphInput, startId, targetIds, options = {}) {
    const graph = normalizeGraph(graphInput, graphInput && graphInput.buildingId);
    const remaining = Array.from(new Set((Array.isArray(targetIds) ? targetIds : []).map(String)))
      .filter(id => id !== String(startId) && graph.nodes.some(node => node.id === id));
    const sequence = [];
    const legs = [];
    const unreachable = [];
    let current = String(startId);
    let totalScore = 0;

    while (remaining.length) {
      let best = null;
      remaining.forEach((targetId, index) => {
        const route = shortestPath(graph, current, targetId, options);
        if (!route) return;
        const approach = Number(options.approachDistances && options.approachDistances[targetId]) || 0;
        const score = route.score + approach;
        if (!best || score < best.score) best = { targetId, route, index, score };
      });
      if (!best) {
        unreachable.push(...remaining);
        break;
      }
      sequence.push(best.targetId);
      legs.push(best.route);
      totalScore += best.score;
      current = best.targetId;
      remaining.splice(best.index, 1);
    }
    return { sequence, legs, unreachable, totalScore, strategy: "nearest-next" };
  }

  function directions(route) {
    if (!route || !Array.isArray(route.nodes) || !route.nodes.length) return [];
    if (route.nodes.length === 1) return [{ type: "arrival", text: "Você já está no ponto de destino." }];
    const result = [];
    for (let i = 0; i < route.edges.length; i += 1) {
      const edge = route.edges[i];
      const from = route.nodes[i];
      const to = route.nodes[i + 1];
      if (from.floorId !== to.floorId) {
        const verb = edge.type === "elevator" ? "Use o elevador" : edge.type === "stair" ? "Siga pela escada" : "Use a rampa";
        result.push({
          type: "vertical",
          text: verb + " " + (edge.label && edge.label !== LABELS[edge.type] ? "(" + edge.label + ")" : "") +
            " para " + to.floorName + ".",
          fromFloor: from.floorName,
          toFloor: to.floorName
        });
        continue;
      }
      const distance = Math.hypot(to.x - from.x, to.z - from.z);
      const name = to.name || "próximo ponto";
      result.push({
        type: "walk",
        text: (i === 0 ? "Siga pelo caminho" : "Continue pelo caminho") +
          (edge.label ? " " + edge.label : "") + " por " + distance.toFixed(1) + " m até " + name + ".",
        distance: distance,
        floorName: from.floorName
      });
    }
    const last = route.nodes[route.nodes.length - 1];
    result.push({ type: "arrival", text: "Chegue ao destino: " + last.name + " · " + last.floorName + "." });
    return result;
  }

  function pointInPolygon(point, ring) {
    if (!Array.isArray(ring) || ring.length < 4) return false;
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = Number(ring[i] && ring[i][0]), zi = Number(ring[i] && ring[i][1]);
      const xj = Number(ring[j] && ring[j][0]), zj = Number(ring[j] && ring[j][1]);
      if (![xi, zi, xj, zj].every(Number.isFinite)) continue;
      const intersects = ((zi > point.z) !== (zj > point.z)) &&
        (point.x < (xj - xi) * (point.z - zi) / ((zj - zi) || Number.EPSILON) + xi);
      if (intersects) inside = !inside;
    }
    return inside;
  }

  function orientation(a, b, c) {
    return (b.z - a.z) * (c.x - b.x) - (b.x - a.x) * (c.z - b.z);
  }

  function onSegment(a, b, p) {
    return p.x <= Math.max(a.x, b.x) + 1e-8 && p.x >= Math.min(a.x, b.x) - 1e-8 &&
      p.z <= Math.max(a.z, b.z) + 1e-8 && p.z >= Math.min(a.z, b.z) - 1e-8;
  }

  function segmentsIntersect(a, b, c, d) {
    const o1 = orientation(a, b, c);
    const o2 = orientation(a, b, d);
    const o3 = orientation(c, d, a);
    const o4 = orientation(c, d, b);
    if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) &&
        ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) return true;
    return (Math.abs(o1) < 1e-8 && onSegment(a, b, c)) ||
      (Math.abs(o2) < 1e-8 && onSegment(a, b, d)) ||
      (Math.abs(o3) < 1e-8 && onSegment(c, d, a)) ||
      (Math.abs(o4) < 1e-8 && onSegment(c, d, b));
  }

  function intersectsRestrictedArea(a, b, spaces) {
    if (!Array.isArray(spaces) || !spaces.length) return false;
    for (const space of spaces) {
      if (!space || space.type !== "restricted" || !space.geometry || space.geometry.type !== "Polygon") continue;
      const ring = space.geometry.coordinates && space.geometry.coordinates[0];
      if (!Array.isArray(ring) || ring.length < 4) continue;
      if (pointInPolygon(a, ring) || pointInPolygon(b, ring)) return true;
      for (let index = 0; index < ring.length - 1; index += 1) {
        const first = { x: Number(ring[index][0]), z: Number(ring[index][1]) };
        const second = { x: Number(ring[index + 1][0]), z: Number(ring[index + 1][1]) };
        if (segmentsIntersect(a, b, first, second)) return true;
      }
    }
    return false;
  }

  function intersectsObstacle(a, b, obstacles) {
    if (!Array.isArray(obstacles) || !obstacles.length) return false;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const samples = Math.max(2, Math.ceil(length / 0.12));
    for (const wall of obstacles) {
      if (!wall || ![wall.x1, wall.z1, wall.x2, wall.z2].every(value => Number.isFinite(Number(value)))) continue;
      const width = Math.max(0.05, Number(wall.largura) || 0.12);
      for (let i = 0; i <= samples; i += 1) {
        const t = i / samples;
        const x = a.x + (b.x - a.x) * t;
        const z = a.z + (b.z - a.z) * t;
        const ax = Number(wall.x1), az = Number(wall.z1);
        const bx = Number(wall.x2), bz = Number(wall.z2);
        const dx = bx - ax, dz = bz - az;
        const denom = dx * dx + dz * dz;
        const projection = denom
          ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / denom))
          : 0;
        const distance = Math.hypot(x - (ax + projection * dx), z - (az + projection * dz));
        if (distance <= width / 2 + 0.04) return true;
      }
    }
    return false;
  }

  function profileCanEdit() {
    return State && ["admin", "tecnico"].includes(State.perfilAtual);
  }

  function currentEnvironment() {
    return State && typeof State.obterAmbienteAtual === "function" ? State.obterAmbienteAtual() : null;
  }

  function buildingId(environment) {
    if (!environment || typeof SpatialModel === "undefined") return "";
    return SpatialModel.normalizeEnvironment(environment, environment.spatial).building.id;
  }

  function floorInfo(environment) {
    const spatial = SpatialModel.normalizeEnvironment(environment, environment.spatial);
    return {
      id: spatial.floor.id,
      name: spatial.floor.name,
      level: spatial.floor.level,
      buildingId: spatial.building.id
    };
  }

  function loadAll() {
    if (cache) return cache;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      cache = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (error) {
      console.warn("SMUPLOC: não foi possível ler os grafos indoor.", error);
      cache = {};
    }
    return cache;
  }

  function graphFor(environment = currentEnvironment()) {
    if (!environment) return normalizeGraph({}, "");
    const id = buildingId(environment);
    const graphs = loadAll();
    return normalizeGraph(graphs[id] || { buildingId: id }, id);
  }

  function saveGraph(graph) {
    if (!graph || !graph.buildingId) return false;
    graph.updatedAt = new Date().toISOString();
    const all = loadAll();
    all[graph.buildingId] = graph;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
      cache = all;
      return true;
    } catch (error) {
      console.error("SMUPLOC: falha ao salvar o grafo indoor.", error);
      alert("Não foi possível salvar a rede de caminhos neste dispositivo.");
      return false;
    }
  }

  function environmentsForBuilding(id) {
    return (State.ambientes || []).filter(environment => buildingId(environment) === id);
  }

  function environmentForNode(node) {
    return (State.ambientes || []).find(environment => environment.id === node.environmentId) || null;
  }

  function edgeAllowed(edge, a, b) {
    if (!a || !b) return false;
    if (a.floorId === b.floorId) {
      const env = environmentForNode(a);
      const obstacles = env && Array.isArray(env.obstaculos) ? env.obstaculos : [];
      const spaces = env && env.spatial && Array.isArray(env.spatial.spaces) ? env.spatial.spaces : [];
      return !intersectsObstacle(a, b, obstacles) && !intersectsRestrictedArea(a, b, spaces);
    }
    return VERTICAL_TYPES.has(edge.type) && a.type === edge.type && b.type === edge.type;
  }

  function nearestNode(graph, environment, position, maxDistance = 12) {
    if (!environment || !position || !Number.isFinite(Number(position.x)) || !Number.isFinite(Number(position.z))) return null;
    const floor = floorInfo(environment);
    const candidates = graph.nodes
      .filter(node => node.environmentId === environment.id && node.floorId === floor.id)
      .map(node => ({ node, distance: Math.hypot(node.x - Number(position.x), node.z - Number(position.z)) }))
      .filter(item => item.distance <= maxDistance)
      .sort((a, b) => a.distance - b.distance);
    const obstacles = Array.isArray(environment.obstaculos) ? environment.obstaculos : [];
    const spaces = environment.spatial && Array.isArray(environment.spatial.spaces)
      ? environment.spatial.spaces : [];
    return candidates.find(item =>
      !intersectsObstacle(position, item.node, obstacles) &&
      !intersectsRestrictedArea(position, item.node, spaces)
    ) || null;
  }

  function targetFromSelection(graph, selection) {
    const value = String(selection || "");
    if (value.startsWith("node:")) {
      const id = value.slice(5);
      return graph.nodes.find(node => node.id === id) || null;
    }
    if (value.startsWith("asset:")) {
      const parts = value.split(":");
      const environmentId = parts[1];
      const assetId = parts.slice(2).join(":");
      const environment = (State.ambientes || []).find(item => item.id === environmentId);
      const asset = environment && (environment.equipamentos || []).find(item => String(item.id) === assetId && item.posicionado !== false);
      if (!environment || !asset || !Number.isFinite(Number(asset.x)) || !Number.isFinite(Number(asset.z))) return null;
      const nearest = nearestNode(graph, environment, asset, 12);
      return nearest ? { node: nearest.node, approachDistance: nearest.distance, asset, environment } : null;
    }
    return null;
  }

  function destinationFromSelection(graph) {
    return targetFromSelection(graph, destinoSelecionado);
  }

  function calculateRoute() {
    rotaAtual = null;
    rotaErro = "";
    const environment = currentEnvironment();
    if (!environment) return null;
    const graph = graphFor(environment);
    if (!destinoSelecionado) {
      rotaErro = "Escolha um destino para calcular o caminho pela rede cadastrada.";
      return null;
    }
    if (!State.posicaoUsuario) {
      rotaErro = "Marque sua posição ou leia uma referência QR antes de calcular a rota.";
      return null;
    }
    const start = nearestNode(graph, environment, State.posicaoUsuario, 12);
    const destination = destinationFromSelection(graph);
    if (!start) {
      rotaErro = "Não há ponto caminhável próximo da sua posição neste pavimento. Cadastre um ponto de passagem ou ajuste sua posição.";
      return null;
    }
    if (!destination) {
      rotaErro = "O destino não está associado a um ponto da rede. Cadastre uma conexão próxima ou selecione outro destino.";
      return null;
    }
    const route = shortestPath(graph, start.node.id, destination.node ? destination.node.id : destination.id, {
      accessibleOnly: apenasAcessivel,
      edgeAllowed
    });
    if (!route) {
      rotaErro = apenasAcessivel
        ? "Não existe rota acessível cadastrada entre esses pontos."
        : "Não existe caminho conectado entre sua posição e o destino. Confira as portas e conexões entre pavimentos.";
      return null;
    }
    const firstEnv = environment;
    const destinationNode = destination.node || destination;
    const approachStart = start.distance;
    const approachEnd = destination.approachDistance || 0;
    let horizontalDistance = approachStart + approachEnd;
    route.edges.forEach((edge, index) => {
      if (route.nodes[index].floorId === route.nodes[index + 1].floorId) horizontalDistance += edge.cost;
    });
    const destinationEnvironment = destination.environment || environmentForNode(destinationNode);
    const destinationPosition = destination.asset
      ? { x: Number(destination.asset.x), z: Number(destination.asset.z) }
      : { x: destinationNode.x, z: destinationNode.z };
    const instructions = directions(route);
    if (destination.asset) {
      instructions.push({
        type: "arrival",
        text: "Do ponto " + destinationNode.name + ", siga " + approachEnd.toFixed(1) +
          " m até o equipamento " + texto(destination.asset.nome || destination.asset.id, 100) + ".",
        distance: approachEnd,
        floorName: destinationNode.floorName
      });
    }
    rotaAtual = {
      ...route,
      buildingId: graph.buildingId,
      startPosition: { x: Number(State.posicaoUsuario.x), z: Number(State.posicaoUsuario.z) },
      startEnvironmentId: firstEnv.id,
      destinationNode,
      destinationAsset: destination.asset || null,
      destinationEnvironmentId: destinationEnvironment ? destinationEnvironment.id : destinationNode.environmentId,
      destinationPosition,
      horizontalDistance,
      verticalTransitions: route.edges.filter((edge, index) =>
        route.nodes[index].floorId !== route.nodes[index + 1].floorId
      ).length,
      instructions
    };
    return rotaAtual;
  }

  function refresh() {
    atualizarInterface();
    calculateRoute();
    refreshMapOnly();
    renderInstructions();
  }

  function startNodeCapture() {
    if (!profileCanEdit()) {
      alert("Somente administrador ou técnico pode editar a rede de caminhos.");
      return;
    }
    const environment = currentEnvironment();
    if (!environment) {
      setStatus("Selecione um ambiente antes de cadastrar pontos.");
      return;
    }
    const nameInput = document.getElementById("indoor-node-name");
    const typeInput = document.getElementById("indoor-node-type");
    const name = texto(nameInput && nameInput.value, 100);
    const type = typeInput && NODE_TYPES.has(typeInput.value) ? typeInput.value : "waypoint";
    if (!name) {
      setStatus("Informe o nome deste ponto antes de marcar no mapa.");
      if (nameInput) nameInput.focus();
      return;
    }
    captura = { environmentId: environment.id, name, type };
    setStatus("Toque uma vez no mapa para cadastrar: " + name + ".");
  }

  function registerCapture(event) {
    if (!captura || !event || event.target !== document.getElementById("canvas-expandido")) return false;
    const environment = currentEnvironment();
    if (!environment || environment.id !== captura.environmentId) {
      captura = null;
      setStatus("O pavimento mudou. Cadastro de ponto cancelado.");
      return true;
    }
    if (!profileCanEdit()) {
      captura = null;
      setStatus("Seu perfil não permite editar a rede.");
      return true;
    }
    if (event.cancelable) event.preventDefault();
    const point = MapearModule.obterPontoCanvas(event);
    const canvas = event.target;
    if (!point || !canvas) return true;
    const scale = Number(MapearModule.escalaPxPorMetro) || 22;
    const nodePoint = {
      x: Number(((point.x - canvas.width / 2) / scale).toFixed(3)),
      z: Number(((point.y - canvas.height / 2) / scale).toFixed(3))
    };
    const graph = graphFor(environment);
    const floor = floorInfo(environment);
    const added = addNode(graph, {
      id: novoId("node"),
      name: captura.name,
      type: captura.type,
      buildingId: graph.buildingId,
      environmentId: environment.id,
      floorId: floor.id,
      floorName: floor.name,
      floorLevel: floor.level,
      x: nodePoint.x,
      z: nodePoint.z,
      createdAt: new Date().toISOString()
    });
    captura = null;
    if (!added.ok || !saveGraph(added.graph)) {
      setStatus(added.reason || "Não foi possível salvar o ponto.");
      return true;
    }
    setStatus("Ponto cadastrado: " + added.node.name + ". Agora conecte-o a outros pontos.");
    refresh();
    return true;
  }

  function setStatus(message) {
    const element = document.getElementById("indoor-graph-status");
    if (element) element.textContent = message;
  }

  function refreshSelectors() {
    const environment = currentEnvironment();
    const graph = graphFor(environment);
    const fromSelect = document.getElementById("indoor-edge-from");
    const toSelect = document.getElementById("indoor-edge-to");
    const destinationSelect = document.getElementById("indoor-route-destination");
    const previousFrom = fromSelect && fromSelect.value;
    const previousTo = toSelect && toSelect.value;
    const previousDestination = destinationSelect && destinationSelect.value;
    const options = graph.nodes.slice().sort((a, b) =>
      (a.floorLevel ?? 9999) - (b.floorLevel ?? 9999) || a.floorName.localeCompare(b.floorName, "pt-BR") ||
      a.name.localeCompare(b.name, "pt-BR")
    ).map(node => ({
      value: node.id,
      label: node.name + " · " + node.floorName + " · " + node.type
    }));

    [fromSelect, toSelect].forEach((select, index) => {
      if (!select) return;
      select.replaceChildren();
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = index === 0 ? "Ponto de origem" : "Ponto de destino";
      select.appendChild(placeholder);
      options.forEach(item => {
        const option = document.createElement("option");
        option.value = item.value;
        option.textContent = item.label;
        select.appendChild(option);
      });
      const oldValue = index === 0 ? previousFrom : previousTo;
      if (oldValue && graph.nodes.some(node => node.id === oldValue)) select.value = oldValue;
    });

    if (destinationSelect) {
      destinationSelect.replaceChildren();
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "Escolha um ponto ou equipamento";
      destinationSelect.appendChild(placeholder);
      options.forEach(item => {
        const option = document.createElement("option");
        option.value = "node:" + item.value;
        option.textContent = "Ponto: " + item.label;
        destinationSelect.appendChild(option);
      });
      environmentsForBuilding(graph.buildingId).forEach(env => {
        (env.equipamentos || []).filter(asset => asset && asset.posicionado !== false &&
          Number.isFinite(Number(asset.x)) && Number.isFinite(Number(asset.z))).forEach(asset => {
          const option = document.createElement("option");
          option.value = "asset:" + env.id + ":" + String(asset.id);
          const floor = floorInfo(env);
          option.textContent = "Equipamento: " + texto(asset.nome || asset.id, 100) + " · " + floor.name;
          destinationSelect.appendChild(option);
        });
      });
      if (previousDestination && Array.from(destinationSelect.options).some(option => option.value === previousDestination)) {
        destinationSelect.value = previousDestination;
      } else if (destinoSelecionado && Array.from(destinationSelect.options).some(option => option.value === destinoSelecionado)) {
        destinationSelect.value = destinoSelecionado;
      }
      destinoSelecionado = destinationSelect.value;
    }
    renderNodeList(graph);
    renderEdgeList(graph);
    renderVisitTargets(graph);
  }

  function renderNodeList(graph) {
    const list = document.getElementById("indoor-node-list");
    if (!list) return;
    list.replaceChildren();
    if (!graph.nodes.length) {
      const empty = document.createElement("li");
      empty.className = "spatial-space-empty";
      empty.textContent = "Nenhum ponto de navegação cadastrado neste edifício.";
      list.appendChild(empty);
      return;
    }
    graph.nodes.forEach(node => {
      const item = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = node.name + " · " + node.floorName + " · " + (LABELS[node.type] || node.type);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "spatial-space-remove";
      remove.textContent = "Remover";
      remove.disabled = !profileCanEdit();
      remove.addEventListener("click", () => removeNode(node.id));
      item.append(label, remove);
      list.appendChild(item);
    });
  }

  function renderVisitTargets(graph) {
    const list = document.getElementById("indoor-visit-target-list");
    if (!list) return;
    list.replaceChildren();
    const targets = [];
    graph.nodes.forEach(node => targets.push({
      value: "node:" + node.id,
      label: node.name + " · " + node.floorName
    }));
    environmentsForBuilding(graph.buildingId).forEach(environment => {
      const floor = floorInfo(environment);
      (environment.equipamentos || []).filter(asset => asset && asset.posicionado !== false &&
        Number.isFinite(Number(asset.x)) && Number.isFinite(Number(asset.z))).forEach(asset => {
        targets.push({
          value: "asset:" + environment.id + ":" + String(asset.id),
          label: (asset.nome || asset.id) + " · " + floor.name
        });
      });
    });
    if (!targets.length) {
      const empty = document.createElement("li");
      empty.className = "spatial-space-empty";
      empty.textContent = "Cadastre pontos ou posicione equipamentos para montar uma sequência.";
      list.appendChild(empty);
      return;
    }
    targets.forEach(target => {
      const item = document.createElement("li");
      const label = document.createElement("label");
      label.className = "indoor-visit-option";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = selectedVisits.has(target.value);
      checkbox.disabled = !profileCanEdit();
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) selectedVisits.add(target.value);
        else selectedVisits.delete(target.value);
      });
      const name = document.createElement("span");
      name.textContent = target.label;
      label.append(checkbox, name);
      item.appendChild(label);
      list.appendChild(item);
    });
  }

  function renderVisitOrder(result, groups) {
    const list = document.getElementById("indoor-visit-order");
    const status = document.getElementById("indoor-visit-status");
    if (!list) return;
    list.replaceChildren();
    if (!result) {
      if (status) status.textContent = "Marque pelo menos dois destinos e calcule a ordem sugerida.";
      return;
    }
    result.sequence.forEach((nodeId, index) => {
      const node = result.legs[index].nodes[result.legs[index].nodes.length - 1];
      const group = groups.get(nodeId);
      const item = document.createElement("li");
      const distance = group && Number.isFinite(group.horizontalDistance)
        ? " · " + group.horizontalDistance.toFixed(1) + " m horizontais" : "";
      item.textContent = (group ? group.labels.join(" + ") : node.name) + " · " + node.floorName + distance;
      list.appendChild(item);
    });
    if (result.unreachable.length) {
      const item = document.createElement("li");
      item.textContent = result.unreachable.length + " destino(s) sem caminho conectado.";
      item.dataset.stepType = "blocked";
      list.appendChild(item);
    }
    if (status) {
      status.textContent = result.sequence.length + " parada(s) ordenada(s) pela heurística de menor próximo percurso. " +
        (result.unreachable.length ? result.unreachable.length + " não alcançável(is)." : "Confira a sequência antes de iniciar a primeira rota.");
    }
  }

  function optimizeVisits() {
    const environment = currentEnvironment();
    if (!environment) return;
    const graph = graphFor(environment);
    const start = nearestNode(graph, environment, State.posicaoUsuario, 12);
    if (!start) {
      const message = "Marque sua posição a até 12 m de um ponto da rede para otimizar as visitas.";
      const status = document.getElementById("indoor-visit-status");
      if (status) status.textContent = message;
      return;
    }
    const groups = new Map();
    selectedVisits.forEach(value => {
      const target = targetFromSelection(graph, value);
      if (!target) return;
      const node = target.node || target;
      if (!groups.has(node.id)) groups.set(node.id, { labels: [], selections: [], approachDistance: 0 });
      const group = groups.get(node.id);
      const label = target.asset ? (target.asset.nome || target.asset.id) : node.name;
      group.labels.push(texto(label, 100));
      group.selections.push(value);
      group.approachDistance = Math.max(group.approachDistance, target.approachDistance || 0);
    });
    if (!groups.size) {
      const status = document.getElementById("indoor-visit-status");
      if (status) status.textContent = "Selecione ao menos um ponto ou equipamento.";
      return;
    }
    const approachDistances = {};
    groups.forEach((group, nodeId) => { approachDistances[nodeId] = group.approachDistance; });
    const result = optimizeVisitSequence(graph, start.node.id, Array.from(groups.keys()), {
      accessibleOnly: apenasAcessivel,
      edgeAllowed,
      approachDistances
    });
    let previousApproach = start.distance;
    result.sequence.forEach((nodeId, index) => {
      const group = groups.get(nodeId);
      const route = result.legs[index];
      const horizontal = route.edges.reduce((sum, edge, edgeIndex) =>
        sum + (route.nodes[edgeIndex].floorId === route.nodes[edgeIndex + 1].floorId ? edge.cost : 0), 0);
      group.horizontalDistance = horizontal + previousApproach + group.approachDistance;
      previousApproach = group.approachDistance;
    });
    renderVisitOrder(result, groups);
    const firstNodeId = result.sequence[0];
    if (firstNodeId) {
      const firstGroup = groups.get(firstNodeId);
      const firstSelection = firstGroup && firstGroup.selections[0];
      if (firstSelection) setDestination(firstSelection);
    }
  }

  function renderEdgeList(graph) {
    const list = document.getElementById("indoor-edge-list");
    if (!list) return;
    list.replaceChildren();
    if (!graph.edges.length) {
      const empty = document.createElement("li");
      empty.className = "spatial-space-empty";
      empty.textContent = "Nenhuma conexão entre pontos cadastrada.";
      list.appendChild(empty);
      return;
    }
    const nodes = new Map(graph.nodes.map(node => [node.id, node]));
    graph.edges.forEach(edge => {
      const a = nodes.get(edge.from), b = nodes.get(edge.to);
      if (!a || !b) return;
      const item = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = a.name + " ↔ " + b.name + " · " +
        (a.floorId === b.floorId ? edge.cost.toFixed(1) + " m" : LABELS[edge.type]) +
        (edge.blocked ? " · bloqueada" : "") +
        (edge.accessible ? " · acessível" : " · não acessível");
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "spatial-space-remove";
      toggle.textContent = edge.blocked ? "Liberar" : "Bloquear";
      toggle.disabled = !profileCanEdit();
      toggle.addEventListener("click", () => toggleBlocked(edge.id));
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "spatial-space-remove";
      remove.textContent = "Excluir";
      remove.disabled = !profileCanEdit();
      remove.addEventListener("click", () => removeEdge(edge.id));
      item.append(label, toggle, remove);
      list.appendChild(item);
    });
  }

  function addConnection() {
    if (!profileCanEdit()) {
      alert("Somente administrador ou técnico pode editar a rede de caminhos.");
      return;
    }
    const environment = currentEnvironment();
    if (!environment) return;
    const graph = graphFor(environment);
    const from = document.getElementById("indoor-edge-from");
    const to = document.getElementById("indoor-edge-to");
    const type = document.getElementById("indoor-edge-type");
    const width = document.getElementById("indoor-edge-width");
    const accessible = document.getElementById("indoor-edge-accessible");
    const added = addEdge(graph, {
      from: from && from.value,
      to: to && to.value,
      type: type && type.value,
      width: width && width.value,
      accessible: accessible ? accessible.checked : true
    });
    if (!added.ok) {
      setStatus(added.reason);
      return;
    }
    const nodes = new Map(added.graph.nodes.map(node => [node.id, node]));
    const first = nodes.get(added.edge.from);
    const second = nodes.get(added.edge.to);
    if (!edgeAllowed(added.edge, first, second)) {
      setStatus("A conexão atravessa uma parede/obstáculo cadastrado. Ajuste os pontos ou a planta antes de conectar.");
      return;
    }
    if (saveGraph(added.graph)) {
      setStatus("Conexão salva. O sistema só roteará pelos trechos cadastrados.");
      refresh();
    }
  }

  function removeNode(id) {
    if (!profileCanEdit()) return;
    const environment = currentEnvironment();
    const graph = graphFor(environment);
    graph.nodes = graph.nodes.filter(node => node.id !== id);
    graph.edges = graph.edges.filter(edge => edge.from !== id && edge.to !== id);
    if (saveGraph(graph)) {
      setStatus("Ponto e conexões associadas removidos.");
      if (destinoSelecionado === "node:" + id) destinoSelecionado = "";
      refresh();
    }
  }

  function toggleBlocked(id) {
    if (!profileCanEdit()) return;
    const graph = graphFor(currentEnvironment());
    const edge = graph.edges.find(item => item.id === id);
    if (!edge) return;
    edge.blocked = !edge.blocked;
    if (saveGraph(graph)) {
      setStatus(edge.blocked ? "Trecho bloqueado; novas rotas evitarão essa conexão." : "Trecho liberado.");
      refresh();
    }
  }

  function removeEdge(id) {
    if (!profileCanEdit()) return;
    const graph = graphFor(currentEnvironment());
    const before = graph.edges.length;
    graph.edges = graph.edges.filter(edge => edge.id !== id);
    if (graph.edges.length === before) return;
    if (saveGraph(graph)) {
      setStatus("Conexão removida da rede.");
      refresh();
    }
  }


  function setDestination(value) {
    destinoSelecionado = String(value || "");
    calculateRoute();
    refreshMapOnly();
    renderInstructions();
  }

  function selectAssetDestination(environmentId, assetId) {
    const environment = (State.ambientes || []).find(item => item.id === String(environmentId));
    if (!environment) return false;
    const graph = graphFor(environment);
    // Mantém o roteador legado enquanto este edifício ainda não possui uma rede conectada.
    if (!graph.edges.length) return false;
    const value = "asset:" + environment.id + ":" + String(assetId);
    destinoSelecionado = value;
    const select = document.getElementById("indoor-route-destination");
    if (select && Array.from(select.options).some(option => option.value === value)) select.value = value;
    setDestination(value);
    return true;
  }

  function updateEdgeAccessibility() {
    const type = document.getElementById("indoor-edge-type");
    const width = document.getElementById("indoor-edge-width");
    const accessible = document.getElementById("indoor-edge-accessible");
    if (!accessible) return;
    const allowed = !!type && type.value !== "stair" && Number(width && width.value) >= 0.9;
    accessible.disabled = !allowed;
    if (!allowed) accessible.checked = false;
    else if (accessible.dataset.autoDisabled === "true") accessible.checked = true;
    accessible.dataset.autoDisabled = allowed ? "false" : "true";
  }

  function toggleAccessible(checked) {
    apenasAcessivel = checked === true;
    calculateRoute();
    refreshMapOnly();
    renderInstructions();
  }

  function renderInstructions() {
    const list = document.getElementById("indoor-route-steps");
    const status = document.getElementById("indoor-route-status");
    const route = rotaAtual || calculateRoute();
    if (status) {
      if (route) {
        const vertical = route.verticalTransitions;
        status.textContent = "Rota encontrada · " + route.horizontalDistance.toFixed(1) +
          " m em trechos horizontais" + (vertical ? " · " + vertical + " conector(es) vertical(is)" : "") +
          (apenasAcessivel ? " · acessibilidade ativada" : "");
      } else {
        status.textContent = rotaErro || "Selecione um destino e marque sua posição para calcular a rota.";
      }
    }
    if (!list) return;
    list.replaceChildren();
    if (!route) return;
    route.instructions.forEach((step, index) => {
      const item = document.createElement("li");
      item.textContent = step.text;
      item.dataset.stepType = step.type;
      list.appendChild(item);
    });
  }

  function draw(ctx, scale, centerX, centerY, expanded) {
    const environment = currentEnvironment();
    if (!environment || !ctx) return;
    const graph = graphFor(environment);
    const floor = floorInfo(environment);
    const nodes = new Map(graph.nodes.map(node => [node.id, node]));
    ctx.save();
    graph.edges.forEach(edge => {
      const a = nodes.get(edge.from), b = nodes.get(edge.to);
      if (!a || !b || a.floorId !== floor.id || b.floorId !== floor.id) return;
      ctx.beginPath();
      ctx.setLineDash(edge.blocked ? [4, 3] : []);
      ctx.strokeStyle = edge.blocked ? "rgba(220,65,65,.9)" : "rgba(67,168,223,.58)";
      ctx.lineWidth = expanded ? 2 : 1.2;
      ctx.moveTo(centerX + a.x * scale, centerY + a.z * scale);
      ctx.lineTo(centerX + b.x * scale, centerY + b.z * scale);
      ctx.stroke();
    });
    graph.nodes.filter(node => node.floorId === floor.id).forEach(node => {
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.fillStyle = node.type === "elevator" || node.type === "stair" || node.type === "ramp" ? "#f4bc04" : "#43a8df";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = expanded ? 1.5 : 0.8;
      ctx.arc(centerX + node.x * scale, centerY + node.z * scale, expanded ? 4.5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (expanded) {
        ctx.font = "600 9px sans-serif";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(node.name.slice(0, 22), centerX + node.x * scale + 6, centerY + node.z * scale - 5);
      }
    });

    const route = calculateRoute();
    if (route) {
      ctx.setLineDash([]);
      ctx.strokeStyle = "#f4bc04";
      ctx.lineWidth = expanded ? 4 : 2.3;
      ctx.lineCap = "round";
      ctx.beginPath();
      let started = false;
      const startNode = route.nodes[0];
      if (startNode.floorId === floor.id && route.startEnvironmentId === environment.id) {
        ctx.moveTo(centerX + route.startPosition.x * scale, centerY + route.startPosition.z * scale);
        ctx.lineTo(centerX + startNode.x * scale, centerY + startNode.z * scale);
        started = true;
      }
      route.edges.forEach((edge, index) => {
        const a = route.nodes[index], b = route.nodes[index + 1];
        if (a.floorId !== floor.id || b.floorId !== floor.id) {
          started = false;
          return;
        }
        if (!started) ctx.moveTo(centerX + a.x * scale, centerY + a.z * scale);
        else ctx.lineTo(centerX + a.x * scale, centerY + a.z * scale);
        ctx.lineTo(centerX + b.x * scale, centerY + b.z * scale);
        started = true;
      });
      ctx.stroke();
      ctx.setLineDash([]);
      if (route.destinationNode.floorId === floor.id) {
        ctx.beginPath();
        ctx.fillStyle = "#f4bc04";
        ctx.arc(centerX + route.destinationNode.x * scale, centerY + route.destinationNode.z * scale, expanded ? 7 : 4, 0, Math.PI * 2);
        ctx.fill();
        if (route.destinationAsset && route.destinationEnvironmentId === environment.id) {
          const target = route.destinationPosition;
          ctx.beginPath();
          ctx.strokeStyle = "#f4bc04";
          ctx.lineWidth = expanded ? 2 : 1.2;
          ctx.moveTo(centerX + route.destinationNode.x * scale, centerY + route.destinationNode.z * scale);
          ctx.lineTo(centerX + target.x * scale, centerY + target.z * scale);
          ctx.stroke();
          ctx.beginPath();
          ctx.fillStyle = "#ff3b5c";
          ctx.arc(centerX + target.x * scale, centerY + target.z * scale, expanded ? 6 : 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function refreshMapOnly() {
    if (typeof MinimapModule !== "undefined") {
      MinimapModule.renderExpandido();
      MinimapModule.renderPequeno();
    }
  }

  function initialize() {
    const destinationSelect = document.getElementById("indoor-route-destination");
    const accessibleInput = document.getElementById("indoor-accessible-only");
    if (destinationSelect) destinationSelect.addEventListener("change", event => setDestination(event.target.value));
    if (accessibleInput) accessibleInput.addEventListener("change", event => toggleAccessible(event.target.checked));
    const edgeType = document.getElementById("indoor-edge-type");
    const edgeWidth = document.getElementById("indoor-edge-width");
    if (edgeType) edgeType.addEventListener("change", updateEdgeAccessibility);
    if (edgeWidth) edgeWidth.addEventListener("input", updateEdgeAccessibility);
    updateEdgeAccessibility();
    refresh();
  }

  function exportForBuilding(environment) {
    const graph = graphFor(environment);
    return clone(graph);
  }

  function importBuildingGraph(environment, input) {
    const expectedId = buildingId(environment);
    if (!expectedId || !input || input.buildingId !== expectedId) return false;
    const incoming = normalizeGraph(input, expectedId);
    const current = graphFor(environment);
    const nodeMap = new Map(current.nodes.map(node => [node.id, node]));
    incoming.nodes.forEach(node => nodeMap.set(node.id, node));
    const edgeMap = new Map(current.edges.map(edge => [edge.id, edge]));
    incoming.edges.forEach(edge => edgeMap.set(edge.id, edge));
    const merged = normalizeGraph({
      buildingId: expectedId,
      nodes: Array.from(nodeMap.values()),
      edges: Array.from(edgeMap.values())
    }, expectedId);
    return saveGraph(merged);
  }

  function reset() {
    cache = {};
    destinoSelecionado = "";
    selectedVisits.clear();
    rotaAtual = null;
    rotaErro = "";
    try { localStorage.removeItem(STORAGE_KEY); } catch (error) {}
    refreshMapOnly();
  }

  function onEnvironmentChanged() {
    rotaAtual = null;
    rotaErro = "";
    captura = null;
    refresh();
  }

  return Object.freeze({
    VERSION,
    STORAGE_KEY,
    normalizeGraph,
    addNode,
    addEdge,
    shortestPath,
    directions,
    intersectsObstacle,
    intersectsRestrictedArea,
    graphFor,
    calculateRoute,
    exportForBuilding,
    importBuildingGraph,
    registerCapture,
    startNodeCapture,
    addConnection,
    setDestination,
    otimizarVisitas: optimizeVisits,
    optimizeVisitSequence,
    selecionarEquipamento: selectAssetDestination,
    toggleAccessible,
    refresh,
    atualizarInterface: refreshSelectors,
    renderizarLista: () => {
      const graph = graphFor(currentEnvironment());
      renderNodeList(graph);
      renderEdgeList(graph);
    },
    desenhar: draw,
    temDestinoSelecionado: () => !!destinoSelecionado,
    obterRota: () => rotaAtual,
    setStatus,
    reset,
    onEnvironmentChanged,
    init: initialize
  });
})();

document.addEventListener("DOMContentLoaded", () => IndoorGraph.init());
