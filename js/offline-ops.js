/**
 * Operações de campo offline-first.
 * Tarefas, check-ins e evidências ficam no IndexedDB deste dispositivo.
 * Sincronização remota exige habilitação explícita no cliente e no servidor.
 */
const OfflineOps = {
  dbPromise: null,
  context: null,
  awaitingMarker: null,
  syncing: false,

  async abrirBanco() {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error("Este navegador não oferece IndexedDB."));
      const request = indexedDB.open("smuploc-operations-v1", 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("tasks")) {
          const store = db.createObjectStore("tasks", { keyPath: "id" });
          store.createIndex("workspaceKey", "workspaceKey", { unique: false });
        }
        if (!db.objectStoreNames.contains("outbox")) {
          const store = db.createObjectStore("outbox", { keyPath: "id" });
          store.createIndex("workspaceKey", "workspaceKey", { unique: false });
          store.createIndex("recordId", "recordId", { unique: false });
        }
        if (!db.objectStoreNames.contains("events")) {
          const store = db.createObjectStore("events", { keyPath: "id" });
          store.createIndex("workspaceKey", "workspaceKey", { unique: false });
        }
        if (!db.objectStoreNames.contains("evidence")) {
          const store = db.createObjectStore("evidence", { keyPath: "id" });
          store.createIndex("workspaceKey", "workspaceKey", { unique: false });
          store.createIndex("taskId", "taskId", { unique: false });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); this.dbPromise = null; };
        resolve(db);
      };
      request.onerror = () => reject(request.error || new Error("Não foi possível abrir o armazenamento offline."));
    });
    return this.dbPromise;
  },

  async listar(storeName) {
    const db = await this.abrirBanco();
    const tx = db.transaction(storeName, "readonly");
    const request = tx.objectStore(storeName).getAll();
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  },

  async obter(storeName, id) {
    const db = await this.abrirBanco();
    const tx = db.transaction(storeName, "readonly");
    const request = tx.objectStore(storeName).get(id);
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  },

  async salvar(storeName, value) {
    const db = await this.abrirBanco();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve(value);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("Gravação offline cancelada."));
    });
  },

  async salvarPacote(task, operation) {
    const db = await this.abrirBanco();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(["tasks", "outbox"], "readwrite");
      tx.objectStore("tasks").put(task);
      if (operation) tx.objectStore("outbox").put(operation);
      tx.oncomplete = () => resolve(task);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("Não foi possível gravar a tarefa e sua fila."));
    });
  },

  ativarContexto(user, localDemo = false) {
    if (!user) return this.bloquear();
    const actorId = String(user.id || (localDemo ? "demo-local" : ""));
    if (!actorId) return this.bloquear();
    const organizationId = String(user.organizationId || user.organization_id || "");
    this.context = {
      actorId,
      organizationId,
      workspaceKey: localDemo
        ? "demo-local"
        : "org:" + (organizationId || "sem-org") + ":user:" + actorId,
      localDemo: localDemo === true,
      role: localDemo ? "demo" : String(user.role || "")
    };
    this.renderizar().catch(error => this.status(error.message, true));
  },

  bloquear() {
    this.context = null;
    this.awaitingMarker = null;
    this.renderizar().catch(() => {});
  },

  contextoValido() {
    return !!(this.context && this.context.workspaceKey && this.context.actorId);
  },

  podeEditar() {
    if (!this.contextoValido()) return false;
    return this.context.localDemo || ["admin", "technician", "admin_local", "tecnico"].includes(this.context.role) ||
      ["admin", "tecnico"].includes(State.perfilAtual);
  },

  podeSincronizar() {
    const config = window.SMUPLOC_CONFIG || {};
    return !!(navigator.onLine && !this.context?.localDemo &&
      !(window.AuthUI && AuthUI.offlineOnly) &&
      config.offlineSyncEnabled === true &&
      this.context && ["admin", "technician"].includes(this.context.role) &&
      window.SmupLocApi && SmupLocApi.configurado() && SmupLocApi.autenticado());
  },

  async init() {
    document.getElementById("offline-task-form")?.addEventListener("submit", event => this.criarTarefa(event));
    document.getElementById("offline-evidence-attach-button")?.addEventListener("click", () => this.anexarArquivos());
    document.getElementById("offline-sync-button")?.addEventListener("click", () => this.sincronizar());
    document.getElementById("offline-report-button")?.addEventListener("click", () => this.exportarRelatorio());
    document.getElementById("offline-checkin-button")?.addEventListener("click", () => this.aguardarMarcador("check-in"));
    document.getElementById("offline-checkout-button")?.addEventListener("click", () => this.aguardarMarcador("check-out"));
    window.addEventListener("online", () => this.renderizar().catch(() => {}));
    window.addEventListener("offline", () => this.renderizar().catch(() => {}));
    try { await this.abrirBanco(); }
    catch (error) { this.status(error.message, true); }
    this.renderizar().catch(error => this.status(error.message, true));
  },

  status(message, error = false) {
    const element = document.getElementById("offline-ops-status");
    if (!element) return;
    element.textContent = message;
    element.dataset.state = error ? "error" : "info";
  },

  async tarefasDoContexto(environmentId) {
    if (!this.contextoValido()) return [];
    const items = await this.listar("tasks");
    return items.filter(item => item.workspaceKey === this.context.workspaceKey &&
      (!environmentId || item.environmentId === environmentId))
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  },

  async eventosDoContexto(environmentId) {
    if (!this.contextoValido()) return [];
    const items = await this.listar("events");
    return items.filter(item => item.workspaceKey === this.context.workspaceKey &&
      (!environmentId || item.environmentId === environmentId))
      .sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
  },

  async filaDoContexto() {
    if (!this.contextoValido()) return [];
    return (await this.listar("outbox"))
      .filter(item => item.workspaceKey === this.context.workspaceKey)
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  },

  async enfileirar(entityType, recordId, payload, expectedVersion = 0) {
    const operation = OfflineCore.createOperation(
      entityType, recordId, expectedVersion, payload, this.context
    );
    await this.salvar("outbox", operation);
    return operation;
  },

  async enfileirarTarefa(task) {
    const queue = await this.filaDoContexto();
    const preceding = queue.filter(item => item.entityType === "maintenance-task" &&
      item.recordId === task.id && item.status === "pending").length;
    const expectedVersion = Math.max(0, Number(task.remoteVersion) || 0) + preceding;
    return this.enfileirar("maintenance-task", task.id, {
      id: task.id,
      environmentId: task.environmentId,
      title: task.title,
      notes: task.notes,
      status: task.status,
      checklist: task.checklist,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt
    }, expectedVersion);
  },

  async criarTarefa(event) {
    event.preventDefault();
    if (!this.podeEditar()) return this.status("Esta conta não tem permissão para criar tarefas locais.", true);
    const form = event.currentTarget;
    const environment = State.obterAmbienteAtual();
    const checklist = String(document.getElementById("offline-task-checklist").value || "")
      .split("\n").map((label, index) => ({ id: "check-" + index, label: label.trim(), done: false }))
      .filter(item => item.label);
    const result = OfflineCore.normalizeTask({
      title: document.getElementById("offline-task-title").value,
      notes: document.getElementById("offline-task-notes").value,
      checklist
    }, { workspaceKey: this.context.workspaceKey, actorId: this.context.actorId, environmentId: environment && environment.id });
    if (!result.ok) return this.status(result.reason, true);
    const task = result.task;
    task.syncStatus = "pending";
    const newEvidenceInput = document.getElementById("offline-new-task-evidence");
    const files = Array.from(newEvidenceInput?.files || []);
    const operation = await this.enfileirarTarefa(task);
    try {
      await this.salvarPacote(task, operation);
      form.reset();
      if (files.length) await this.salvarEvidencias(task.id, files);
      await this.renderizar();
      this.status("Tarefa salva neste dispositivo. Ela permanece pendente até uma sincronização autorizada.");
    } catch (error) {
      await this.status(error.message, true);
    }
  },

  async salvarEvidencias(taskId, files) {
    if (!this.contextoValido()) throw new Error("Sessão offline bloqueada.");
    const existentes = (await this.listar("evidence")).filter(item =>
      item.workspaceKey === this.context.workspaceKey && item.taskId === taskId);
    const novos = files.slice(0, Math.max(0, 4 - existentes.length));
    for (const file of novos) {
      if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
        this.status("Cada evidência deve ser uma imagem de até 5 MB. Arquivo ignorado: " + file.name, true);
        continue;
      }
      await this.salvar("evidence", {
        id: crypto.randomUUID(),
        workspaceKey: this.context.workspaceKey,
        taskId,
        fileName: String(file.name || "evidencia").slice(0, 160),
        mimeType: file.type,
        size: file.size,
        blob: file,
        createdAt: new Date().toISOString()
      });
    }
    if (files.length > novos.length) this.status("Limite de quatro imagens por tarefa atingido.", true);
  },

  async anexarArquivos() {
    const input = document.getElementById("offline-evidence-input");
    const taskId = String(document.getElementById("offline-evidence-task").value || "");
    const files = Array.from(input?.files || []);
    if (!taskId) {
      this.status("Selecione uma tarefa antes de anexar evidências.", true);
      if (input) input.value = "";
      return;
    }
    if (!files.length) return this.status("Selecione ao menos uma imagem para anexar.", true);
    try {
      await this.salvarEvidencias(taskId, files);
      if (input) input.value = "";
      await this.renderizar();
      this.status("Evidência anexada à tarefa local.");
    } catch (error) { this.status(error.message, true); }
  },

  async alterarTarefa(taskId, changes) {
    if (!this.podeEditar()) return;
    const task = await this.obter("tasks", taskId);
    if (!task || task.workspaceKey !== this.context.workspaceKey) return;
    if (task.syncStatus === "conflict") return this.status("Resolva o conflito antes de alterar esta tarefa.", true);
    Object.assign(task, changes);
    task.localVersion = (Number(task.localVersion) || 0) + 1;
    task.updatedAt = new Date().toISOString();
    task.syncStatus = task.remoteVersion > 0 ? "pending" : "local";
    const operation = await this.enfileirarTarefa(task);
    await this.salvarPacote(task, operation);
    await this.renderizar();
  },

  async alternarChecklist(taskId, itemId, done) {
    const task = await this.obter("tasks", taskId);
    if (!task || task.workspaceKey !== this.context?.workspaceKey) return;
    const checklist = (task.checklist || []).map(item => item.id === itemId ? { ...item, done } : item);
    await this.alterarTarefa(taskId, { checklist });
  },

  async registrarOcorrencia(taskId) {
    const task = await this.obter("tasks", taskId);
    if (!task || task.workspaceKey !== this.context?.workspaceKey) return;
    const note = prompt("Descreva a ocorrência ou observação da tarefa:");
    if (note === null || !note.trim()) return;
    const stamp = new Date().toLocaleString("pt-BR");
    const notes = [task.notes, "[" + stamp + "] " + note.trim()].filter(Boolean).join("\n\n");
    await this.alterarTarefa(taskId, { notes });
  },

  async obterEvidencias(taskId) {
    if (!this.contextoValido()) return [];
    return (await this.listar("evidence")).filter(item =>
      item.workspaceKey === this.context.workspaceKey && item.taskId === taskId);
  },

  async baixarEvidencia(id) {
    const item = await this.obter("evidence", id);
    if (!item || item.workspaceKey !== this.context?.workspaceKey) return;
    const url = URL.createObjectURL(item.blob);
    const link = document.createElement("a");
    link.href = url; link.download = item.fileName; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  },

  async aguardarMarcador(eventType) {
    if (!this.contextoValido()) return this.status("Entre em uma sessão para registrar atividade de campo.", true);
    this.awaitingMarker = eventType;
    const label = eventType === "check-in" ? "check-in" : "check-out";
    this.status("Aponte a câmera para um QR de ambiente ou referência espacial para confirmar o " + label + ".");
  },

  processarQr(payload) {
    if (!this.awaitingMarker) return false;
    this._processarQr(payload).catch(error => this.status(error.message, true));
    return true;
  },

  async _processarQr(payload) {
    let environmentId = "";
    let markerId = "";
    let markerName = "QR reconhecido";
    const raw = String(payload || "").trim();
    let data = null;
    try { data = JSON.parse(raw); } catch (_) {}
    if (data && data.type === "smuploc-environment" && data.version === 1) {
      const environment = State.ambientes.find(item => item.id === String(data.environmentId || "") ||
        item.codigoQr === String(data.environmentCode || ""));
      if (environment) {
        environmentId = environment.id;
        markerId = environment.id;
        markerName = "Ambiente · " + environment.nome;
      }
    } else if (data && data.type === "smuploc-spatial-anchor" && data.version === 1) {
      environmentId = String(data.environmentId || "");
      markerId = String(data.anchorId || "");
      const environment = State.ambientes.find(item => item.id === environmentId);
      const asset = environment && (environment.equipamentos || []).find(item => String(item.id) === markerId);
      if (environment && asset && asset.referenciaEspacial === true) markerName = asset.nome || asset.id;
      else environmentId = "";
    } else {
      const asset = (State.equipamentos || []).find(item =>
        [item.id, item.uuid, item.codigo, item.serial, item.tag].some(value =>
          String(value || "").trim().toLowerCase() === raw.toLowerCase()) &&
        item.referenciaEspacial === true);
      if (asset) {
        environmentId = State.ambienteAtualId;
        markerId = String(asset.id);
        markerName = asset.nome || asset.id;
      }
    }
    if (!environmentId) {
      this.status("QR não corresponde a um ambiente ou referência espacial conhecida deste cadastro. Tente novamente.", true);
      return;
    }
    if (environmentId !== State.ambienteAtualId) {
      const found = State.ambientes.some(item => item.id === environmentId);
      if (!found) return this.status("Este ambiente não está disponível offline neste dispositivo.", true);
      EnvironmentModule.selecionar(environmentId);
    }
    const eventType = this.awaitingMarker;
    const events = await this.eventosDoContexto(environmentId);
    let relatedEventId = null;
    if (eventType === "check-out") {
      const checkins = events.filter(item => item.eventType === "check-in");
      const checkouts = new Set(events.filter(item => item.eventType === "check-out").map(item => item.relatedEventId));
      const open = checkins.find(item => !checkouts.has(item.id));
      if (!open) return this.status("Não existe check-in aberto neste ambiente para finalizar.", true);
      relatedEventId = open.id;
    }
    const record = {
      id: crypto.randomUUID(),
      workspaceKey: this.context.workspaceKey,
      actorId: this.context.actorId,
      environmentId,
      eventType,
      markerId,
      markerName,
      relatedEventId,
      timestamp: new Date().toISOString(),
      syncStatus: "local"
    };
    const operation = OfflineCore.createOperation("field-event", record.id, 0, {
      id: record.id, environmentId, eventType, markerId, markerName,
      relatedEventId, timestamp: record.timestamp
    }, this.context);
    const db = await this.abrirBanco();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(["events", "outbox"], "readwrite");
      tx.objectStore("events").put(record);
      tx.objectStore("outbox").put(operation);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("Não foi possível salvar o registro de campo."));
    });
    this.awaitingMarker = null;
    this.status((eventType === "check-in" ? "Check-in" : "Check-out") +
      " registrado localmente · " + markerName + ". A sincronização fica pendente.");
    await this.renderizar();
  },

  async sincronizar() {
    if (this.syncing) return;
    if (!this.podeSincronizar()) {
      return this.status("Sincronização remota desabilitada. Exige API HTTPS, sessão autenticada, autorização institucional e SMUPLOC_CONFIG.offlineSyncEnabled=true.", true);
    }
    const environment = State.obterAmbienteAtual();
    if (!environment) return this.status("Selecione um ambiente para sincronizar.", true);
    this.syncing = true;
    const button = document.getElementById("offline-sync-button");
    if (button) button.disabled = true;
    try {
      // Envia a fila idempotente primeiro: se uma resposta anterior se perdeu,
      // o servidor devolve "duplicate" e confirma a versão sem criar falso conflito.
      let queue = (await this.filaDoContexto()).filter(item => item.status === "pending");
      while (queue.length) {
        const batch = queue.slice(0, 20);
        const response = await SmupLocApi.sincronizarOperacoesOffline(batch.map(item => ({
          operationId: item.id, entityType: item.entityType, recordId: item.recordId,
          expectedVersion: item.expectedVersion, payload: item.payload
        })));
        for (const result of response.results || []) await this.aplicarResultadoSync(result);
        queue = (await this.filaDoContexto()).filter(item => item.status === "pending");
        if ((response.results || []).every(result => result.status === "conflict")) break;
      }
      const snapshot = await SmupLocApi.listarOperacoesOffline(environment.id);
      await this.integrarSnapshot(snapshot.items || []);
      await this.renderizar();
      this.status("Sincronização concluída. Confira itens pendentes ou conflitos antes de encerrar o trabalho.");
    } catch (error) {
      if (error && /401|autenticação|sessão/i.test(error.message || "")) {
        if (window.AuthUI) AuthUI.sair();
      }
      this.status("Sem sincronização: " + (error.message || "falha de rede") + ". Os registros continuam salvos neste dispositivo.", true);
    } finally {
      this.syncing = false;
      if (button) button.disabled = !this.podeSincronizar();
      this.renderizar().catch(() => {});
    }
  },

  async integrarSnapshot(items) {
    for (const item of items) {
      if (item.entityType === "maintenance-task") {
        const remote = OfflineCore.resolveServerTask(item);
        if (!remote) continue;
        const local = await this.obter("tasks", remote.id);
        const queue = await this.filaDoContexto();
        const dirty = queue.some(op => op.entityType === "maintenance-task" && op.recordId === remote.id);
        if (local && dirty && Number(item.version) > Number(local.remoteVersion || 0)) {
          local.syncStatus = "conflict";
          local.conflict = { serverVersion: item.version, serverPayload: item.payload };
          await this.salvar("tasks", local);
          for (const operation of queue.filter(op => op.recordId === remote.id)) {
            operation.status = "conflict";
            await this.salvar("outbox", operation);
          }
        } else if (!dirty) {
          await this.salvar("tasks", { ...remote, workspaceKey: this.context.workspaceKey,
            actorId: this.context.actorId, localVersion: Number(remote.localVersion) || 1 });
        }
      } else if (item.entityType === "field-event") {
        const remote = item.payload || {};
        const id = String(item.recordId || remote.id || "");
        const existing = await this.obter("events", id);
        if (!existing) await this.salvar("events", {
          ...remote, id, workspaceKey: this.context.workspaceKey,
          actorId: "server", syncStatus: "synced", remoteVersion: item.version
        });
      }
    }
  },

  async aplicarResultadoSync(result) {
    const operation = await this.obter("outbox", result.operationId);
    if (!operation || operation.workspaceKey !== this.context.workspaceKey) return;
    if (result.status === "accepted" || result.status === "duplicate") {
      const txDb = await this.abrirBanco();
      await new Promise((resolve, reject) => {
        const tx = txDb.transaction(["outbox", "tasks", "events"], "readwrite");
        tx.objectStore("outbox").delete(operation.id);
        const storeName = operation.entityType === "maintenance-task" ? "tasks" : "events";
        const req = tx.objectStore(storeName).get(operation.recordId);
        req.onsuccess = () => {
          const item = req.result;
          if (item) {
            if (operation.entityType === "maintenance-task") {
              item.remoteVersion = Number(result.version) || item.remoteVersion;
              item.syncStatus = "synced";
            } else {
              item.remoteVersion = Number(result.version) || 1;
              item.syncStatus = "synced";
            }
            tx.objectStore(storeName).put(item);
          }
        };
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error("Falha ao atualizar estado da sincronização."));
      });
      return;
    }
    if (result.status === "invalid-environment" || result.status === "invalid-checkin") {
      operation.status = "blocked";
      await this.salvar("outbox", operation);
      const storeName = operation.entityType === "maintenance-task" ? "tasks" : "events";
      const record = await this.obter(storeName, operation.recordId);
      if (record) {
        record.syncStatus = "blocked";
        record.syncError = result.status === "invalid-environment"
          ? "O ambiente não existe mais no servidor."
          : "O check-out não possui check-in remoto válido ou já foi finalizado.";
        await this.salvar(storeName, record);
      }
      return;
    }
    if (result.status === "conflict" && operation.entityType === "maintenance-task") {
      const task = await this.obter("tasks", operation.recordId);
      if (task) {
        task.syncStatus = "conflict";
        task.conflict = { serverVersion: Number(result.serverVersion) || 0, serverPayload: result.serverPayload || null };
        await this.salvar("tasks", task);
      }
      operation.status = "conflict";
      await this.salvar("outbox", operation);
      const queue = await this.filaDoContexto();
      for (const item of queue.filter(entry => entry.recordId === operation.recordId)) {
        item.status = "conflict";
        await this.salvar("outbox", item);
      }
    }
  },

  async resolverConflito(taskId, choice) {
    const task = await this.obter("tasks", taskId);
    if (!task || task.workspaceKey !== this.context?.workspaceKey || !task.conflict) return;
    const queue = await this.filaDoContexto();
    const db = await this.abrirBanco();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("outbox", "readwrite");
      for (const item of queue.filter(entry => entry.recordId === taskId)) tx.objectStore("outbox").delete(item.id);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    if (choice === "server") {
      const replacement = OfflineCore.resolveServerTask({
        recordId: taskId, version: task.conflict.serverVersion, payload: task.conflict.serverPayload
      });
      await this.salvar("tasks", { ...replacement, workspaceKey: this.context.workspaceKey, actorId: this.context.actorId, localVersion: task.localVersion });
    } else {
      task.remoteVersion = task.conflict.serverVersion;
      task.conflict = null;
      task.syncStatus = "pending";
      task.localVersion += 1;
      task.updatedAt = new Date().toISOString();
      const operation = await this.enfileirarTarefa(task);
      await this.salvarPacote(task, operation);
    }
    await this.renderizar();
  },

  async exportarRelatorio() {
    if (!this.contextoValido()) return this.status("Entre no aplicativo para exportar os registros locais.", true);
    const environmentId = State.ambienteAtualId;
    const tasks = await this.tarefasDoContexto(environmentId);
    const events = await this.eventosDoContexto(environmentId);
    const evidence = (await this.listar("evidence")).filter(item =>
      item.workspaceKey === this.context.workspaceKey && tasks.some(task => task.id === item.taskId))
      .map(item => ({ id: item.id, taskId: item.taskId, fileName: item.fileName, mimeType: item.mimeType, size: item.size, createdAt: item.createdAt }));
    const report = {
      format: "SMUPLOC_FIELD_REPORT", version: 1, generatedAt: new Date().toISOString(),
      environmentId, workspace: this.context.workspaceKey,
      disclaimer: "Exportação local. Evidências binárias permanecem no IndexedDB deste dispositivo; baixe cada anexo na tarefa.",
      tasks, events, evidence
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    this.baixarBlob(blob, "smuploc-relatorio-" + new Date().toISOString().slice(0, 10) + ".json");
  },

  baixarBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = filename; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  },

  botao(text, action, className = "") {
    const button = document.createElement("button");
    button.type = "button"; button.textContent = text; button.className = className;
    button.addEventListener("click", action);
    return button;
  },

  async renderizar() {
    const list = document.getElementById("offline-task-list");
    const eventList = document.getElementById("offline-event-list");
    const evidenceTask = document.getElementById("offline-evidence-task");
    const syncButton = document.getElementById("offline-sync-button");
    if (!list || !eventList) return;
    list.replaceChildren(); eventList.replaceChildren();
    if (!this.contextoValido()) {
      this.status("Entre em uma sessão para acessar operações locais. Os dados de outras contas permanecem isolados.");
      if (syncButton) syncButton.disabled = true;
      return;
    }
    const environmentId = State.ambienteAtualId;
    const tasks = await this.tarefasDoContexto(environmentId);
    const events = await this.eventosDoContexto(environmentId);
    const queue = await this.filaDoContexto();
    if (evidenceTask) {
      evidenceTask.replaceChildren();
      tasks.forEach(task => {
        const option = document.createElement("option");
        option.value = task.id; option.textContent = task.title;
        evidenceTask.appendChild(option);
      });
    }
    if (!tasks.length) {
      const empty = document.createElement("p");
      empty.className = "offline-empty"; empty.textContent = "Nenhuma tarefa local neste ambiente.";
      list.appendChild(empty);
    }
    for (const task of tasks) {
      const card = document.createElement("article"); card.className = "offline-task-card";
      const title = document.createElement("strong"); title.textContent = task.title;
      const meta = document.createElement("p");
      meta.textContent = task.status.replace("_", " ") + " · " +
        (task.syncStatus === "synced" ? "sincronizada" : task.syncStatus === "conflict" ? "conflito" :
          task.syncStatus === "blocked" ? "bloqueada · " + (task.syncError || "verifique os dados") :
          "somente neste dispositivo / pendente");
      card.append(title, meta);
      if (task.notes) { const notes = document.createElement("p"); notes.className = "offline-task-notes"; notes.textContent = task.notes; card.appendChild(notes); }
      const checklist = document.createElement("div"); checklist.className = "offline-checklist";
      (task.checklist || []).forEach(item => {
        const label = document.createElement("label");
        const input = document.createElement("input"); input.type = "checkbox"; input.checked = item.done;
        input.disabled = !this.podeEditar() || task.syncStatus === "conflict";
        input.addEventListener("change", () => this.alternarChecklist(task.id, item.id, input.checked));
        const span = document.createElement("span"); span.textContent = item.label;
        label.append(input, span); checklist.appendChild(label);
      });
      if (task.checklist?.length) card.appendChild(checklist);
      const actions = document.createElement("div"); actions.className = "offline-actions";
      if (this.podeEditar() && task.syncStatus !== "conflict") {
        if (task.status === "open") actions.appendChild(this.botao("Iniciar", () => this.alterarTarefa(task.id, { status: "in_progress" })));
        if (task.status === "in_progress") actions.appendChild(this.botao("Concluir", () => this.alterarTarefa(task.id, { status: "completed" })));
        actions.appendChild(this.botao("Registrar ocorrência", () => this.registrarOcorrencia(task.id)));
      }
      const attachments = await this.obterEvidencias(task.id);
      if (attachments.length) {
        const area = document.createElement("div"); area.className = "offline-attachments";
        const heading = document.createElement("span"); heading.textContent = attachments.length + " evidência(s) local(is)";
        area.appendChild(heading);
        attachments.forEach(item => area.appendChild(this.botao("Baixar " + item.fileName, () => this.baixarEvidencia(item.id))));
        card.appendChild(area);
      }
      card.appendChild(actions);
      if (task.syncStatus === "conflict" && task.conflict) {
        const conflict = document.createElement("div"); conflict.className = "offline-conflict";
        const message = document.createElement("p"); message.textContent = "Outra sessão atualizou esta tarefa. Escolha qual versão manter.";
        conflict.append(message,
          this.botao("Manter minha versão", () => this.resolverConflito(task.id, "local")),
          this.botao("Usar versão do servidor", () => this.resolverConflito(task.id, "server")));
        card.appendChild(conflict);
      }
      list.appendChild(card);
    }
    if (!events.length) {
      const empty = document.createElement("p"); empty.className = "offline-empty";
      empty.textContent = "Nenhum check-in ou check-out registrado neste ambiente.";
      eventList.appendChild(empty);
    }
    events.slice(0, 20).forEach(item => {
      const entry = document.createElement("div"); entry.className = "offline-event";
      const label = document.createElement("strong");
      label.textContent = item.eventType === "check-in" ? "Check-in" : "Check-out";
      const detail = document.createElement("span");
      detail.textContent = (item.markerName || item.markerId) + " · " +
        new Date(item.timestamp).toLocaleString("pt-BR") + " · " +
        (item.syncStatus === "synced" ? "sincronizado" : "local");
      entry.append(label, detail); eventList.appendChild(entry);
    });
    if (syncButton) syncButton.disabled = !this.podeSincronizar() || this.syncing;
    const syncMode = this.podeSincronizar()
      ? "Sincronização remota autorizada para esta sessão."
      : "Modo offline/local. A sincronização remota está bloqueada até a aprovação institucional da autenticação e habilitação no servidor.";
    this.status((navigator.onLine ? "Conectado" : "Sem conexão") + " · " +
      tasks.length + " tarefa(s) · " + events.length + " evento(s) · " +
      queue.length + " operação(ões) na fila. " + syncMode);
  }
};

document.addEventListener("DOMContentLoaded", () => OfflineOps.init());
