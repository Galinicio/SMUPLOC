/**
 * Modelo espacial local do SMUPLOC.
 * Coordenadas métricas locais: X/Z, independentes de latitude/longitude.
 * Não faz chamadas de rede e não contém dados de autenticação.
 */
const SpatialModel = (() => {
  const VERSION = 1;
  const SPACE_TYPES = new Set(["room", "corridor", "area", "restricted", "door", "elevator", "stair", "ramp", "other"]);
  const POINT_TYPES = new Set(["door", "elevator", "stair", "ramp"]);
  const AREA_TYPES = new Set(["room", "corridor", "area", "restricted", "other"]);
  const TYPE_LABELS = {
    room: "Sala / ambiente",
    corridor: "Corredor",
    area: "Área",
    restricted: "Área restrita",
    door: "Porta / passagem",
    elevator: "Elevador",
    stair: "Escada",
    ramp: "Rampa",
    other: "Outro"
  };

  function cleanText(value, max = 120) {
    return String(value == null ? "" : value).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
  }

  function safeId(value, fallback = "local") {
    const id = cleanText(value, 120).replace(/[^a-zA-Z0-9_-]/g, "_");
    return id || fallback;
  }

  function hash(value) {
    let result = 2166136261;
    const text = String(value);
    for (let i = 0; i < text.length; i += 1) {
      result ^= text.charCodeAt(i);
      result = Math.imul(result, 16777619);
    }
    return (result >>> 0).toString(36);
  }

  function stableBuildingId(environment) {
    const client = cleanText(environment && (environment.cliente || environment.siteName), 100).toLocaleLowerCase("pt-BR");
    const building = cleanText(environment && (environment.unidade || environment.building), 100).toLocaleLowerCase("pt-BR");
    if (!client && !building) return "building_local_" + safeId(environment && environment.id);
    return "building_" + hash(client + "\u0000" + building);
  }

  function parseFloorLevel(label) {
    const value = cleanText(label, 60).toLocaleLowerCase("pt-BR")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (!value) return null;
    if (/\b(terreo|piso terreo|pavimento zero|andar zero)\b/.test(value)) return 0;

    const subsolo = /\b(subsolo|subterraneo|ss)\b/.test(value);
    const numbers = value.match(/-?\d+(?:[.,]\d+)?/);
    if (subsolo) {
      const level = numbers ? Math.abs(Number(numbers[0].replace(",", "."))) : 1;
      return Number.isFinite(level) ? -level : null;
    }
    if (!numbers) return null;
    const level = Number(numbers[0].replace(",", "."));
    return Number.isFinite(level) ? level : null;
  }

  function point(value) {
    if (!value || typeof value !== "object") return null;
    const rawX = Array.isArray(value) ? value[0] : value.x;
    const rawZ = Array.isArray(value) ? value[1] : (value.z !== undefined ? value.z : value.y);
    if (rawX === null || rawX === undefined || rawZ === null || rawZ === undefined ||
        (typeof rawX === "string" && !rawX.trim()) || (typeof rawZ === "string" && !rawZ.trim())) return null;
    const x = Number(rawX);
    const z = Number(rawZ);
    if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 100000 || Math.abs(z) > 100000) return null;
    return [Number(x.toFixed(4)), Number(z.toFixed(4))];
  }

  function samePoint(a, b) {
    return !!a && !!b && Math.abs(a[0] - b[0]) < 0.0001 && Math.abs(a[1] - b[1]) < 0.0001;
  }

  function normalizeGeometry(input) {
    if (!input || typeof input !== "object") return null;
    const type = String(input.type || "");
    const coordinates = input.coordinates;
    if (type === "Point") {
      const p = point(coordinates);
      return p ? { type: "Point", coordinates: p } : null;
    }
    if (type === "LineString") {
      if (!Array.isArray(coordinates) || coordinates.length < 2 || coordinates.length > 500) return null;
      const line = coordinates.map(point);
      if (line.some(item => !item)) return null;
      return { type: "LineString", coordinates: line };
    }
    if (type === "Polygon") {
      if (!Array.isArray(coordinates) || !coordinates.length) return null;
      const source = Array.isArray(coordinates[0]) && Array.isArray(coordinates[0][0]) ? coordinates[0] : coordinates;
      if (source.length < 3 || source.length > 500) return null;
      const ring = source.map(point);
      if (ring.some(item => !item)) return null;
      if (!samePoint(ring[0], ring[ring.length - 1])) ring.push([...ring[0]]);
      if (ring.length < 4) return null;
      let twiceArea = 0;
      for (let i = 0; i < ring.length - 1; i += 1) {
        twiceArea += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
      }
      if (Math.abs(twiceArea) < 0.0001) return null;
      return { type: "Polygon", coordinates: [ring] };
    }
    return null;
  }

  function normalizeSpace(input, environmentId, index = 0) {
    if (!input || typeof input !== "object") return null;
    const type = SPACE_TYPES.has(input.type) ? input.type : "area";
    const geometry = normalizeGeometry(input.geometry);
    if (!geometry) return null;
    if (POINT_TYPES.has(type) && geometry.type !== "Point") return null;
    if (AREA_TYPES.has(type) && geometry.type !== "Polygon") return null;
    const name = cleanText(input.name || input.nome, 100) || TYPE_LABELS[type];
    const id = safeId(input.id, "space_" + hash(environmentId + ":" + name + ":" + index));
    return {
      id,
      name,
      type,
      geometry,
      source: input.source === "legacy-outline" ? "legacy-outline" : "local",
      updatedAt: cleanText(input.updatedAt, 40) || null
    };
  }

  function legacyOutline(environment) {
    const corners = Array.isArray(environment.cantos) ? environment.cantos : [];
    const geometry = normalizeGeometry({
      type: "Polygon",
      coordinates: [corners.map(item => [item && item.x, item && item.z])]
    });
    if (!geometry) return null;
    return {
      id: "legacy_outline_" + safeId(environment.id),
      name: cleanText(environment.nome, 100) || "Área mapeada",
      type: "area",
      geometry,
      source: "legacy-outline",
      updatedAt: cleanText(environment.atualizadoEm, 40) || null
    };
  }

  function normalizeEnvironment(environment, spatialInput) {
    const env = environment && typeof environment === "object" ? environment : {};
    const spatial = spatialInput && typeof spatialInput === "object"
      ? spatialInput
      : (env.spatial && typeof env.spatial === "object" ? env.spatial : {});
    const buildingInput = spatial.building && typeof spatial.building === "object" ? spatial.building : {};
    const floorInput = spatial.floor && typeof spatial.floor === "object" ? spatial.floor : {};
    const coordinateInput = spatial.coordinateSystem && typeof spatial.coordinateSystem === "object"
      ? spatial.coordinateSystem : {};
    const floorName = cleanText(floorInput.name || env.andar || env.floor, 60) || "Pavimento não identificado";
    const rawScale = Number(env.escala);
    const pixelsPerMeter = Number.isFinite(rawScale) && rawScale >= 4 && rawScale <= 100 ? rawScale : 22;
    const buildingId = safeId(buildingInput.id, stableBuildingId(env));
    const buildingName = cleanText(buildingInput.name || env.unidade || env.building, 100) || "Edifício não identificado";
    const siteName = cleanText(buildingInput.siteName || env.cliente || env.siteName, 100) || "Instituição não identificada";
    const floorLevel = typeof floorInput.level === "number" && Number.isFinite(floorInput.level)
      ? floorInput.level
      : parseFloorLevel(floorName);
    const floorKey = floorLevel === null
      ? floorName.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      : "level:" + floorLevel;
    const spaces = Array.isArray(spatial.spaces)
      ? spatial.spaces.map((item, index) => normalizeSpace(item, env.id, index)).filter(Boolean)
      : [];
    const outline = legacyOutline(env);
    const withoutOldOutline = spaces.filter(item => item.source !== "legacy-outline");
    if (outline) withoutOldOutline.push(outline);

    return {
      schemaVersion: VERSION,
      building: {
        id: buildingId,
        name: buildingName,
        siteName
      },
      floor: {
        id: safeId(floorInput.id, "floor_" + hash(buildingId + "\u0000" + floorKey)),
        name: floorName,
        level: floorLevel
      },
      coordinateSystem: {
        id: "local-metric-xz",
        unit: "m",
        axes: ["x", "z"],
        origin: { x: 0, z: 0 },
        pixelsPerMeter,
        calibrated: coordinateInput.calibrated === true,
        calibrationMethod: coordinateInput.calibrationMethod === "two-point-distance" ? "two-point-distance" : null,
        calibratedAt: cleanText(coordinateInput.calibratedAt, 40) || null
      },
      spaces: withoutOldOutline,
      layerVisibility: {
        floorPlan: true,
        spaces: true,
        assets: true,
        anchors: true
      }
    };
  }

  function groupEnvironments(environments) {
    const groups = new Map();
    (Array.isArray(environments) ? environments : []).forEach(environment => {
      const spatial = normalizeEnvironment(environment, environment && environment.spatial);
      const id = spatial.building.id;
      if (!groups.has(id)) {
        groups.set(id, {
          id,
          label: [spatial.building.siteName, spatial.building.name].filter(Boolean).join(" / "),
          environments: []
        });
      }
      groups.get(id).environments.push(environment);
    });
    return Array.from(groups.values()).map(group => ({
      ...group,
      environments: group.environments.slice().sort((a, b) => {
        const sa = normalizeEnvironment(a, a && a.spatial).floor;
        const sb = normalizeEnvironment(b, b && b.spatial).floor;
        const la = sa.level;
        const lb = sb.level;
        if (Number.isFinite(la) && Number.isFinite(lb) && la !== lb) return la - lb;
        return sa.name.localeCompare(sb.name, "pt-BR");
      })
    })).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  }

  function normalizeCoordinateSystem(input, fallback) {
    const source = input && typeof input === "object" ? input : {};
    const defaults = fallback && typeof fallback === "object" ? fallback : {};
    const requestedScale = Number(source.pixelsPerMeter);
    const validScale = Number.isFinite(requestedScale) && requestedScale >= 4 && requestedScale <= 100;
    const fallbackScale = Number(defaults.pixelsPerMeter);
    const pixelsPerMeter = validScale
      ? requestedScale
      : Number.isFinite(fallbackScale) && fallbackScale >= 4 && fallbackScale <= 100 ? fallbackScale : 22;
    const origin = source.origin && typeof source.origin === "object" ? source.origin : {};
    const originX = Number(origin.x);
    const originZ = Number(origin.z);
    const calibrated = source.calibrated === true && validScale;
    return {
      id: "local-metric-xz",
      unit: "m",
      axes: ["x", "z"],
      origin: {
        x: Number.isFinite(originX) ? Number(originX.toFixed(4)) : 0,
        z: Number.isFinite(originZ) ? Number(originZ.toFixed(4)) : 0
      },
      pixelsPerMeter,
      calibrated,
      calibrationMethod: calibrated && source.calibrationMethod === "two-point-distance" ? "two-point-distance" : null,
      calibratedAt: calibrated ? cleanText(source.calibratedAt, 40) || null : null
    };
  }

  function createFloorModel(metadata, stored = {}) {
    return {
      schemaVersion: VERSION,
      id: metadata.floor.id,
      building: metadata.building,
      floor: metadata.floor,
      coordinateSystem: normalizeCoordinateSystem(stored.coordinateSystem, metadata.coordinateSystem),
      spaces: Array.isArray(stored.spaces)
        ? stored.spaces.map((space, index) => normalizeSpace(space, metadata.floor.id, index)).filter(Boolean)
        : [],
      environmentIds: []
    };
  }

  function normalizeStoredFloorModel(input) {
    if (!input || typeof input !== "object" || !input.building || !input.floor) return null;
    const environment = {
      id: input.id || input.floor.id || "stored-floor",
      building: input.building.name,
      siteName: input.building.siteName,
      floor: input.floor.name,
      spatial: {
        building: input.building,
        floor: input.floor,
        coordinateSystem: input.coordinateSystem,
        spaces: input.spaces
      }
    };
    const metadata = normalizeEnvironment(environment, environment.spatial);
    const model = createFloorModel(metadata, input);
    if (Array.isArray(input.environmentIds)) {
      model.environmentIds = Array.from(new Set(input.environmentIds.map(id => cleanText(id, 120)).filter(Boolean)));
    }
    return model;
  }

  function groupFloorModels(environments, storedModels = []) {
    const stored = new Map((Array.isArray(storedModels) ? storedModels : [])
      .map(normalizeStoredFloorModel)
      .filter(Boolean)
      .map(model => [model.id, model]));
    const floors = new Map();
    (Array.isArray(environments) ? environments : []).forEach(environment => {
      const metadata = normalizeEnvironment(environment, environment && environment.spatial);
      let model = floors.get(metadata.floor.id);
      if (!model) {
        model = createFloorModel(metadata, stored.get(metadata.floor.id));
        floors.set(model.id, model);
      }
      const id = cleanText(environment && environment.id, 120);
      if (id && !model.environmentIds.includes(id)) model.environmentIds.push(id);
    });
    stored.forEach(model => {
      if (!floors.has(model.id)) floors.set(model.id, { ...model, environmentIds: [] });
    });
    return Array.from(floors.values()).sort((a, b) => {
      const buildingOrder = [a.building.siteName, a.building.name].join(" / ")
        .localeCompare([b.building.siteName, b.building.name].join(" / "), "pt-BR");
      if (buildingOrder) return buildingOrder;
      const left = a.floor.level;
      const right = b.floor.level;
      if (Number.isFinite(left) && Number.isFinite(right) && left !== right) return left - right;
      return a.floor.name.localeCompare(b.floor.name, "pt-BR");
    });
  }

  function geometryPoints(geometry) {
    if (!geometry) return [];
    if (geometry.type === "Point") return [geometry.coordinates];
    if (geometry.type === "LineString") return geometry.coordinates || [];
    if (geometry.type === "Polygon") return (geometry.coordinates && geometry.coordinates[0]) || [];
    return [];
  }

  function centroid(geometry) {
    const points = geometryPoints(geometry).filter((item, index, all) =>
      !(geometry && geometry.type === "Polygon" && index === all.length - 1 && samePoint(item, all[0]))
    );
    if (!points.length) return null;
    const sum = points.reduce((acc, item) => ({ x: acc.x + item[0], z: acc.z + item[1] }), { x: 0, z: 0 });
    return { x: sum.x / points.length, z: sum.z / points.length };
  }

  function addSpace(environment, input) {
    if (!environment || typeof environment !== "object") return { ok: false, reason: "Ambiente inválido." };
    const spatial = normalizeEnvironment(environment, environment.spatial);
    const normalized = normalizeSpace(input, environment.id, spatial.spaces.length);
    if (!normalized) return { ok: false, reason: "Geometria inválida ou incompatível com o tipo selecionado." };
    if (spatial.spaces.some(item => item.id === normalized.id)) return { ok: false, reason: "Já existe um espaço com este identificador." };
    spatial.spaces.push(normalized);
    environment.spatial = spatial;
    return { ok: true, space: normalized };
  }

  function removeSpace(environment, id) {
    if (!environment || !environment.spatial || !Array.isArray(environment.spatial.spaces)) return false;
    const before = environment.spatial.spaces.length;
    environment.spatial.spaces = environment.spatial.spaces.filter(item =>
      item && String(item.id) !== String(id)
    );
    return environment.spatial.spaces.length !== before;
  }

  function registerCalibration(environment, pixelsPerMeter) {
    if (!environment || typeof environment !== "object") return false;
    const scale = Number(pixelsPerMeter);
    if (!Number.isFinite(scale) || scale < 4 || scale > 100) return false;
    const spatial = normalizeEnvironment(environment, environment.spatial);
    spatial.coordinateSystem.pixelsPerMeter = scale;
    spatial.coordinateSystem.calibrated = true;
    spatial.coordinateSystem.calibrationMethod = "two-point-distance";
    spatial.coordinateSystem.calibratedAt = new Date().toISOString();
    environment.spatial = spatial;
    return true;
  }

  function summary(environment) {
    const spatial = normalizeEnvironment(environment, environment && environment.spatial);
    return {
      building: spatial.building.name,
      site: spatial.building.siteName,
      floor: spatial.floor.name,
      level: spatial.floor.level,
      pixelsPerMeter: spatial.coordinateSystem.pixelsPerMeter,
      calibrated: spatial.coordinateSystem.calibrated,
      spaces: spatial.spaces.length,
      assets: Array.isArray(environment && environment.equipamentos) ? environment.equipamentos.length : 0
    };
  }

  return Object.freeze({
    VERSION,
    SPACE_TYPES,
    POINT_TYPES,
    TYPE_LABELS,
    cleanText,
    parseFloorLevel,
    normalizeGeometry,
    normalizeSpace,
    normalizeEnvironment,
    groupEnvironments,
    groupFloorModels,
    geometryPoints,
    centroid,
    addSpace,
    removeSpace,
    registerCalibration,
    summary
  });
})();
