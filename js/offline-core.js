/**
 * Regras puras das operações offline. Persistência fica em OfflineOps;
 * este módulo normaliza entradas e resultados sem acessar navegador/servidor.
 */
const OfflineCore = (() => {
  const STATUSES = new Set(["open", "in_progress", "completed", "cancelled"]);
  const TYPES = new Set(["maintenance-task", "field-event"]);
  const text = (value, max) => String(value == null ? "" : value)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim().slice(0, max);

  function normalizeChecklist(items) {
    return (Array.isArray(items) ? items : []).slice(0, 60).map((item, index) => ({
      id: text(item && item.id, 80) || "check-" + index,
      label: text(item && (item.label || item.title), 180),
      done: item && item.done === true
    })).filter(item => item.label);
  }

  function normalizeTask(input, context, now = new Date().toISOString(), idFactory = () => "task-" + Date.now()) {
    if (!input || typeof input !== "object") return { ok: false, reason: "Tarefa inválida." };
    const title = text(input.title, 140);
    const environmentId = text(input.environmentId || context && context.environmentId, 120);
    if (!title) return { ok: false, reason: "Informe o título da tarefa." };
    if (!environmentId) return { ok: false, reason: "Selecione um ambiente antes de criar a tarefa." };
    const status = STATUSES.has(input.status) ? input.status : "open";
    const createdAt = input.createdAt || now;
    return { ok: true, task: {
      id: text(input.id, 120) || idFactory(),
      workspaceKey: text(context && context.workspaceKey, 240),
      actorId: text(context && context.actorId, 120),
      environmentId,
      title,
      notes: text(input.notes, 4000),
      status,
      checklist: normalizeChecklist(input.checklist),
      localVersion: Math.max(1, Number(input.localVersion) || 1),
      remoteVersion: Math.max(0, Number(input.remoteVersion) || 0),
      syncStatus: input.syncStatus === "conflict" ? "conflict" : (input.remoteVersion > 0 ? "synced" : "local"),
      conflict: input.conflict || null,
      createdAt,
      updatedAt: now
    }};
  }

  function createOperation(entityType, recordId, expectedVersion, payload, context, idFactory) {
    if (!TYPES.has(entityType)) throw new Error("Tipo de operação offline não permitido.");
    if (!recordId || !payload || typeof payload !== "object") throw new Error("Operação offline incompleta.");
    const makeId = idFactory || (() => crypto.randomUUID());
    return {
      id: makeId(),
      workspaceKey: text(context && context.workspaceKey, 240),
      actorId: text(context && context.actorId, 120),
      entityType,
      recordId: text(recordId, 120),
      expectedVersion: Math.max(0, Number(expectedVersion) || 0),
      payload,
      createdAt: new Date().toISOString(),
      status: "pending"
    };
  }

  function resolveServerTask(item) {
    if (!item || !item.payload || typeof item.payload !== "object") return null;
    return {
      ...item.payload,
      id: text(item.recordId || item.payload.id, 120),
      remoteVersion: Math.max(1, Number(item.version) || 1),
      syncStatus: "synced",
      conflict: null
    };
  }

  return { normalizeTask, normalizeChecklist, createOperation, resolveServerTask, STATUSES, TYPES };
})();
