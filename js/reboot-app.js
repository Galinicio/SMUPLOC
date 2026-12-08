const DEMO_ENVIRONMENTS = [
  { id: "env-farmacia", name: "Farmacia central", building: "Hospital Demo", floor: "Terreo", type: "Setor", notes: "Ambiente demonstrativo." },
  { id: "env-vacinas", name: "Sala de vacinas", building: "Hospital Demo", floor: "Terreo", type: "Sala", notes: "Ambiente demonstrativo." },
  { id: "env-diagnostico", name: "Unidade de diagnostico", building: "Hospital Demo", floor: "1o andar", type: "Setor", notes: "Ambiente demonstrativo." },
  { id: "env-esterilizacao", name: "Sala de esterilizacao", building: "Hospital Demo", floor: "1o andar", type: "Sala", notes: "Ambiente demonstrativo." },
  { id: "env-laboratorio", name: "Laboratorio", building: "Hospital Demo", floor: "1o andar", type: "Setor", notes: "Ambiente demonstrativo." },
  { id: "env-hemocentro", name: "Hemocentro", building: "Hospital Demo", floor: "2o andar", type: "Setor", notes: "Ambiente demonstrativo." }
];

const DEMO_EQUIPMENT = [
  { id: "UR-001", name: "Geladeira Vacinas", type: "UR", sector: "Armazenamento", environmentId: "env-vacinas", status: "Operacional", temperature: "4,1 C" },
  { id: "UC-014", name: "Freezer Farmacia 01", type: "UC", sector: "Estoque frio", environmentId: "env-farmacia", status: "Alerta", temperature: "-21,8 C" },
  { id: "US-008", name: "Ultrassom Portatil", type: "US", sector: "Diagnostico por imagem", environmentId: "env-diagnostico", status: "Operacional", temperature: "-" },
  { id: "PT-023", name: "Sensor PT100", type: "PT100", sector: "Autoclave 02", environmentId: "env-esterilizacao", status: "Operacional", temperature: "21,4 C" },
  { id: "UC-032", name: "Refrigerador Laboratorio", type: "UC", sector: "Amostras", environmentId: "env-laboratorio", status: "Operacional", temperature: "5,0 C" },
  { id: "UR-019", name: "Refrigerador Sangue", type: "UR", sector: "Conservacao", environmentId: "env-hemocentro", status: "Manutencao", temperature: "6,2 C" }
];

const DEMO_TASKS = [
  {
    id: "demo-task-1", title: "Verificar temperatura do freezer", location: "Estoque frio", environmentId: "env-farmacia",
    equipmentId: "UC-014", priority: "Alta", assignee: "Tecnico demonstrativo",
    dueDate: "", done: false, createdAt: "2026-12-08T09:00:00.000Z",
    history: [{ at: "2026-12-08T09:00:00.000Z", message: "Ordem demonstrativa criada" }]
  },
  {
    id: "demo-task-2", title: "Registrar calibracao anual", location: "Autoclave 02", environmentId: "env-esterilizacao",
    equipmentId: "PT-023", priority: "Media", assignee: "Tecnico demonstrativo",
    dueDate: "", done: true, createdAt: "2026-12-08T10:00:00.000Z",
    history: [
      { at: "2026-12-08T10:00:00.000Z", message: "Ordem demonstrativa criada" },
      { at: "2026-12-08T11:00:00.000Z", message: "Ordem demonstrativa concluida" }
    ]
  }
];

const STORAGE_KEY = "smuploc-reboot-v1";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function readLocalState() {
  const demo = () => {
    const environments = JSON.parse(JSON.stringify(DEMO_ENVIRONMENTS));
    return {
      environments,
      spatialFloors: SpatialModel.groupFloorModels(environments),
      equipment: JSON.parse(JSON.stringify(DEMO_EQUIPMENT)),
      tasks: JSON.parse(JSON.stringify(DEMO_TASKS))
    };
  };
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return demo();
    const parsed = JSON.parse(saved);
    if (!parsed || !Array.isArray(parsed.equipment) || !Array.isArray(parsed.tasks)) {
      throw new Error("O backup local nao possui equipamentos e ordens validos.");
    }
    if (!parsed.equipment.every(item => item && item.id && item.name && item.type && item.sector) ||
        !parsed.tasks.every(task => task && task.id && task.title && task.location && Array.isArray(task.history))) {
      throw new Error("Os dados locais estao incompletos e nao podem ser carregados.");
    }
    const environments = Array.isArray(parsed.environments)
      ? parsed.environments
      : JSON.parse(JSON.stringify(DEMO_ENVIRONMENTS));
    if (!environments.every(item => item && item.id && item.name && item.building && item.floor && item.type)) {
      throw new Error("Os ambientes locais estao incompletos.");
    }
    const environmentByName = new Map(environments.map(item => [item.name.toLocaleLowerCase("pt-BR"), item.id]));
    const equipment = parsed.equipment.map(item => ({
      ...item,
      environmentId: item.environmentId || environmentByName.get(String(item.sector).toLocaleLowerCase("pt-BR")) || ""
    }));
    const tasks = parsed.tasks.map(task => {
      const equipmentItem = equipment.find(item => item.id === task.equipmentId);
      return {
        ...task,
        environmentId: task.environmentId || equipmentItem?.environmentId ||
          environmentByName.get(String(task.location).toLocaleLowerCase("pt-BR")) || ""
      };
    });
    const spatialFloors = SpatialModel.groupFloorModels(
      environments,
      Array.isArray(parsed.spatialFloors) ? parsed.spatialFloors : []
    );
    return { environments, spatialFloors, equipment, tasks };
  } catch (error) {
    queueMicrotask(() => rebootApp.toast("Nao foi possivel carregar os dados locais: " + error.message));
    return demo();
  }
}

const rebootApp = {
  state: { ...readLocalState(), filter: "all", selectedBuildingId: "", selectedFloorId: "" },

  init() {
    this.bindNavigation();
    this.bindEquipment();
    this.bindEnvironments();
    this.bindTasks();
    this.bindMapActions();
    this.renderAll();
  },

  renderAll() {
    this.renderEquipment(document.getElementById("equipment-search").value);
    this.renderEnvironments(document.getElementById("environment-search").value);
    this.renderTasks();
    this.renderEnvironmentOptions("task-environment", document.getElementById("task-environment").value, true);
    this.renderEquipmentOptions(document.getElementById("task-equipment").value, document.getElementById("task-environment").value);
    this.renderMap();
    this.renderMetrics();
    this.renderActivity();
  },

  persist() {
    try {
      const spatialFloors = SpatialModel.groupFloorModels(this.state.environments, this.state.spatialFloors);
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        environments: this.state.environments,
        spatialFloors,
        equipment: this.state.equipment,
        tasks: this.state.tasks
      }));
      this.state.spatialFloors = spatialFloors;
      return true;
    } catch (error) {
      this.toast("Falha ao salvar neste dispositivo: " + error.message);
      return false;
    }
  },

  bindNavigation() {
    document.querySelectorAll("[data-view]").forEach(button => {
      button.addEventListener("click", () => this.openView(button.dataset.view));
    });
  },

  openView(view) {
    document.querySelectorAll(".view").forEach(section => section.classList.toggle("active", section.id === "view-" + view));
    document.querySelectorAll("[data-view]").forEach(button => button.classList.toggle("active", button.dataset.view === view));
    const active = document.getElementById("view-" + view);
    if (active) {
      document.getElementById("view-title").textContent = active.dataset.viewName;
      document.getElementById("view-eyebrow").textContent = "SMUPLOC / " + active.dataset.viewName.toUpperCase();
    }
  },

  environmentName(id) {
    return this.state.environments.find(environment => environment.id === id)?.name || "Ambiente nao vinculado";
  },

  renderEnvironmentOptions(selectId, selectedId = "", required = false) {
    const select = document.getElementById(selectId);
    const emptyOption = required
      ? '<option value="">Selecione um ambiente</option>'
      : '<option value="">Sem ambiente vinculado</option>';
    select.innerHTML = emptyOption + this.state.environments.map(environment => `
      <option value="${escapeHtml(environment.id)}" ${environment.id === selectedId ? "selected" : ""}>
        ${escapeHtml(environment.name)} · ${escapeHtml(environment.building)} · ${escapeHtml(environment.floor)}
      </option>`).join("");
  },

  renderEnvironments(query = "") {
    const grid = document.getElementById("environment-grid");
    const normalized = query.trim().toLocaleLowerCase("pt-BR");
    const filtered = this.state.environments.filter(environment =>
      [environment.name, environment.building, environment.floor, environment.type, environment.notes]
        .join(" ").toLocaleLowerCase("pt-BR").includes(normalized));
    grid.innerHTML = filtered.map(environment => {
      const equipmentCount = this.state.equipment.filter(item => item.environmentId === environment.id).length;
      const taskCount = this.state.tasks.filter(task => task.environmentId === environment.id).length;
      return `
        <article class="environment-card">
          <div class="environment-card-top"><span class="status-pill">Demonstrativo</span><span class="eyebrow">${escapeHtml(environment.type)}</span></div>
          <h3>${escapeHtml(environment.name)}</h3>
          <p>${escapeHtml(environment.building)} · ${escapeHtml(environment.floor)}</p>
          <p>${escapeHtml(environment.notes || "Sem observacoes")}</p>
          <small>${equipmentCount} equipamento(s) · ${taskCount} ordem(ns)</small>
          <div class="environment-actions">
            <button class="secondary-button" type="button" data-environment-action="view" data-environment-id="${escapeHtml(environment.id)}">Ver ficha</button>
            <button class="secondary-button" type="button" data-environment-action="edit" data-environment-id="${escapeHtml(environment.id)}">Editar</button>
            <button class="danger-button" type="button" data-environment-action="delete" data-environment-id="${escapeHtml(environment.id)}">Excluir</button>
          </div>
        </article>`;
    }).join("") || '<article class="environment-card"><h3>Nenhum ambiente encontrado</h3><p>Altere a busca ou cadastre um ambiente.</p></article>';
  },

  renderEquipment(query = "") {
    const grid = document.getElementById("equipment-grid");
    const normalized = query.trim().toLocaleLowerCase("pt-BR");
    const filtered = this.state.equipment.filter(item =>
      [item.name, item.type, item.sector, item.id, this.environmentName(item.environmentId)]
        .join(" ").toLocaleLowerCase("pt-BR").includes(normalized));
    grid.innerHTML = filtered.map(item => `
      <article class="equipment-card">
        <div class="equipment-card-top"><span class="status-pill ${item.status === "Alerta" ? "alert" : ""}">${escapeHtml(item.status)}</span><span class="eyebrow">${escapeHtml(item.id)}</span></div>
        <h3>${escapeHtml(item.name)}</h3>
        <p>${escapeHtml(item.type)} · ${escapeHtml(this.environmentName(item.environmentId))} · ${escapeHtml(item.sector)}</p>
        <p>Leitura demonstrativa: ${escapeHtml(item.temperature || "-")}</p>
        <button class="secondary-button" type="button" data-equipment-action="view" data-equipment-id="${escapeHtml(item.id)}">Ver ficha</button>
      </article>
    `).join("") || '<article class="equipment-card"><h3>Nenhum resultado</h3><p>Tente outro nome ou setor.</p></article>';
  },

  bindEquipment() {
    document.getElementById("equipment-search").addEventListener("input", event => this.renderEquipment(event.target.value));
    document.getElementById("equipment-grid").addEventListener("click", event => {
      const button = event.target.closest("[data-equipment-id]");
      if (!button) return;
      const item = this.state.equipment.find(entry => entry.id === button.dataset.equipmentId);
      if (item) this.openDrawer(item);
    });
    document.getElementById("drawer-close").addEventListener("click", () => this.closeDrawer());
    document.getElementById("drawer-backdrop").addEventListener("click", () => this.closeDrawer());
    document.getElementById("drawer-content").addEventListener("click", event => {
      const action = event.target.closest("[data-drawer-action]");
      if (!action) return;
      if (action.dataset.drawerAction === "edit-equipment") {
        const item = this.state.equipment.find(entry => entry.id === action.dataset.equipmentId);
        if (item) this.openEquipmentForm(item);
      } else if (action.dataset.drawerAction === "delete-equipment") {
        this.deleteEquipment(action.dataset.equipmentId);
      } else if (action.dataset.drawerAction === "edit-environment") {
        this.openEnvironmentForm(action.dataset.environmentId);
      }
    });
    document.getElementById("add-equipment-button").addEventListener("click", () => this.openEquipmentForm());
    document.getElementById("equipment-export-button").addEventListener("click", () => this.exportBackup());
    document.getElementById("equipment-import-input").addEventListener("change", event => this.importBackup(event));
    document.getElementById("restore-demo-button").addEventListener("click", () => this.restoreDemo());
  },

  bindEnvironments() {
    document.getElementById("environment-search").addEventListener("input", event => this.renderEnvironments(event.target.value));
    document.getElementById("add-environment-button").addEventListener("click", () => this.openEnvironmentForm());
    document.getElementById("environment-grid").addEventListener("click", event => {
      const button = event.target.closest("[data-environment-action]");
      if (!button) return;
      if (button.dataset.environmentAction === "view") {
        const environment = this.state.environments.find(item => item.id === button.dataset.environmentId);
        if (environment) this.renderEnvironmentDetails(environment);
      }
      if (button.dataset.environmentAction === "edit") this.openEnvironmentForm(button.dataset.environmentId);
      if (button.dataset.environmentAction === "delete") this.deleteEnvironment(button.dataset.environmentId);
    });
  },

  openDrawer(item) {
    document.getElementById("drawer-eyebrow").textContent = "EQUIPAMENTO · DEMONSTRACAO";
    document.getElementById("drawer-title").textContent = item.name;
    document.getElementById("drawer-content").innerHTML = `
      <div class="drawer-facts">
        <div><span>Identificador</span><strong>${escapeHtml(item.id)}</strong></div>
        <div><span>Tipo</span><strong>${escapeHtml(item.type)}</strong></div>
        <div><span>Ambiente</span><strong>${escapeHtml(this.environmentName(item.environmentId))}</strong></div>
        <div><span>Setor</span><strong>${escapeHtml(item.sector)}</strong></div>
        <div><span>Status</span><strong>${escapeHtml(item.status)}</strong></div>
        <div><span>Leitura demonstrativa</span><strong>${escapeHtml(item.temperature || "-")}</strong></div>
      </div>
      <div class="drawer-actions">
        <button class="secondary-button" type="button" data-drawer-action="edit-equipment" data-equipment-id="${escapeHtml(item.id)}">Editar</button>
        <button class="danger-button" type="button" data-drawer-action="delete-equipment" data-equipment-id="${escapeHtml(item.id)}">Excluir</button>
      </div>`;
    this.showDrawer();
  },

  openEquipmentForm(item = null) {
    const editing = Boolean(item);
    document.getElementById("drawer-eyebrow").textContent = "CADASTRO LOCAL · EQUIPAMENTO";
    document.getElementById("drawer-title").textContent = editing ? "Editar equipamento" : "Novo equipamento";
    document.getElementById("drawer-content").innerHTML = `
      <form class="drawer-form" id="equipment-form">
        <label>Identificador<input name="id" maxlength="40" required ${editing ? "readonly" : ""} value="${escapeHtml(item?.id || "")}" placeholder="Ex.: UR-100"></label>
        <label>Nome<input name="name" maxlength="100" required value="${escapeHtml(item?.name || "")}"></label>
        <label>Categoria<input name="type" maxlength="40" required value="${escapeHtml(item?.type || "")}" placeholder="Ex.: UR, UC, sensor"></label>
        <label>Ambiente<select id="equipment-environment" name="environmentId" required></select></label>
        <label>Setor / detalhe<input name="sector" maxlength="100" required value="${escapeHtml(item?.sector || "")}"></label>
        <label>Status<select name="status"><option ${item?.status === "Operacional" ? "selected" : ""}>Operacional</option><option ${item?.status === "Alerta" ? "selected" : ""}>Alerta</option><option ${item?.status === "Manutencao" ? "selected" : ""}>Manutencao</option></select></label>
        <label>Leitura demonstrativa<input name="temperature" maxlength="40" value="${escapeHtml(item?.temperature || "")}" placeholder="Ex.: 4,0 C"></label>
        <div class="drawer-actions"><button class="primary-button" type="submit">Salvar localmente</button><button class="secondary-button" type="button" data-drawer-action="cancel-form">Cancelar</button></div>
      </form>`;
    this.renderEnvironmentOptions("equipment-environment", item?.environmentId || "", true);
    document.getElementById("equipment-form").addEventListener("submit", event => {
      event.preventDefault();
      this.saveEquipment(new FormData(event.target));
    });
    document.querySelector('[data-drawer-action="cancel-form"]')?.addEventListener("click", () => {
      if (item) this.openDrawer(item);
      else this.closeDrawer();
    });
    this.showDrawer();
    document.querySelector("#equipment-form input[name='name']").focus();
  },

  showDrawer() {
    document.getElementById("equipment-drawer").hidden = false;
    document.getElementById("drawer-backdrop").hidden = false;
  },

  closeDrawer() {
    document.getElementById("equipment-drawer").hidden = true;
    document.getElementById("drawer-backdrop").hidden = true;
  },

  saveEquipment(formData) {
    const item = Object.fromEntries(formData.entries());
    item.id = item.id.trim();
    item.name = item.name.trim();
    item.type = item.type.trim();
    item.sector = item.sector.trim();
    item.temperature = item.temperature.trim();
    item.environmentId = item.environmentId.trim();
    const original = this.state.equipment.find(entry => entry.id === item.id);
    if (!item.id || !item.name || !item.type || !item.sector || !item.environmentId) {
      this.toast("Preencha identificador, nome, categoria, ambiente e setor.");
      return;
    }
    if (!this.state.environments.some(environment => environment.id === item.environmentId)) {
      this.toast("Selecione um ambiente cadastrado.");
      return;
    }
    if (!original && this.state.equipment.some(entry => entry.id.toLocaleLowerCase() === item.id.toLocaleLowerCase())) {
      this.toast("Ja existe um equipamento com esse identificador.");
      return;
    }
    const previous = original ? { ...original } : null;
    const previousTasks = JSON.parse(JSON.stringify(this.state.tasks));
    if (original) Object.assign(original, item);
    else this.state.equipment.unshift(item);
    if (original && previous.environmentId !== item.environmentId) {
      this.state.tasks.filter(task => task.equipmentId === item.id).forEach(task => {
        task.environmentId = item.environmentId;
        task.history = task.history || [];
        task.history.push({ at: new Date().toISOString(), message: `Ambiente atualizado junto ao equipamento ${item.id}` });
      });
    }
    if (!this.persist()) {
      if (original) Object.assign(original, previous);
      else this.state.equipment.shift();
      this.state.tasks = previousTasks;
      return;
    }
    this.renderAll();
    this.closeDrawer();
    this.toast(original ? "Equipamento atualizado no dispositivo." : "Equipamento cadastrado no dispositivo.");
  },

  openEnvironmentForm(id = "") {
    const environment = this.state.environments.find(item => item.id === id);
    const editing = Boolean(environment);
    document.getElementById("drawer-eyebrow").textContent = "CADASTRO LOCAL · AMBIENTE";
    document.getElementById("drawer-title").textContent = editing ? "Editar ambiente" : "Novo ambiente";
    document.getElementById("drawer-content").innerHTML = `
      <form class="drawer-form" id="environment-form">
        <label>Identificador<input name="id" maxlength="60" required ${editing ? "readonly" : ""} value="${escapeHtml(environment?.id || this.newId("env"))}"></label>
        <label>Nome<input name="name" maxlength="100" required value="${escapeHtml(environment?.name || "")}" placeholder="Ex.: Sala de vacinas"></label>
        <label>Predio<input name="building" maxlength="100" required value="${escapeHtml(environment?.building || "Hospital Demo")}"></label>
        <label>Andar<input name="floor" maxlength="60" required value="${escapeHtml(environment?.floor || "Terreo")}" placeholder="Ex.: Terreo, 1o andar"></label>
        <label>Tipo<select name="type"><option ${environment?.type === "Sala" ? "selected" : ""}>Sala</option><option ${environment?.type === "Setor" ? "selected" : ""}>Setor</option><option ${environment?.type === "Corredor" ? "selected" : ""}>Corredor</option><option ${environment?.type === "Area tecnica" ? "selected" : ""}>Area tecnica</option></select></label>
        <label>Observacoes<input name="notes" maxlength="300" value="${escapeHtml(environment?.notes || "")}"></label>
        <div class="drawer-actions"><button class="primary-button" type="submit">Salvar ambiente</button><button class="secondary-button" type="button" data-drawer-action="cancel-form">Cancelar</button></div>
      </form>`;
    document.getElementById("environment-form").addEventListener("submit", event => {
      event.preventDefault();
      this.saveEnvironment(new FormData(event.target), environment?.id || "");
    });
    document.querySelector('[data-drawer-action="cancel-form"]')?.addEventListener("click", () => {
      if (environment) this.renderEnvironmentDetails(environment);
      else this.closeDrawer();
    });
    this.showDrawer();
    document.querySelector("#environment-form input[name='name']").focus();
  },

  renderEnvironmentDetails(environment) {
    const equipment = this.state.equipment.filter(item => item.environmentId === environment.id);
    const tasks = this.state.tasks.filter(task => task.environmentId === environment.id);
    document.getElementById("drawer-eyebrow").textContent = "AMBIENTE · DEMONSTRACAO";
    document.getElementById("drawer-title").textContent = environment.name;
    document.getElementById("drawer-content").innerHTML = `
      <div class="drawer-facts">
        <div><span>Predio</span><strong>${escapeHtml(environment.building)}</strong></div>
        <div><span>Andar</span><strong>${escapeHtml(environment.floor)}</strong></div>
        <div><span>Tipo</span><strong>${escapeHtml(environment.type)}</strong></div>
        <div><span>Equipamentos</span><strong>${equipment.length}</strong></div>
        <div><span>Ordens locais</span><strong>${tasks.length}</strong></div>
      </div>
      <div class="drawer-actions"><button class="secondary-button" type="button" data-drawer-action="edit-environment" data-environment-id="${escapeHtml(environment.id)}">Editar</button><button class="danger-button" type="button" data-environment-action="delete" data-environment-id="${escapeHtml(environment.id)}">Excluir</button></div>`;
    document.getElementById("drawer-content").lastElementChild.addEventListener("click", event => {
      if (event.target.closest("[data-environment-action='delete']")) this.deleteEnvironment(environment.id);
    });
    this.showDrawer();
  },

  saveEnvironment(formData, originalId = "") {
    const environment = Object.fromEntries(formData.entries());
    for (const key of ["id", "name", "building", "floor", "type", "notes"]) environment[key] = String(environment[key] || "").trim();
    if (!environment.id || !environment.name || !environment.building || !environment.floor || !environment.type) {
      this.toast("Preencha identificador, nome, predio, andar e tipo.");
      return;
    }
    const original = this.state.environments.find(item => item.id === originalId);
    const duplicateId = this.state.environments.some(item =>
      item.id.toLocaleLowerCase() === environment.id.toLocaleLowerCase() && item.id !== originalId);
    const duplicateName = this.state.environments.some(item =>
      item.id !== originalId && item.name.toLocaleLowerCase("pt-BR") === environment.name.toLocaleLowerCase("pt-BR") &&
      item.building.toLocaleLowerCase("pt-BR") === environment.building.toLocaleLowerCase("pt-BR"));
    if (duplicateId || duplicateName) {
      this.toast(duplicateId ? "Ja existe um ambiente com esse identificador." : "Esse nome ja esta cadastrado nesse predio.");
      return;
    }
    const previous = original ? { ...original } : null;
    if (original) Object.assign(original, environment);
    else this.state.environments.unshift(environment);
    if (!this.persist()) {
      if (original) Object.assign(original, previous);
      else this.state.environments.shift();
      return;
    }
    this.renderAll();
    this.closeDrawer();
    this.toast(original ? "Ambiente atualizado neste dispositivo." : "Ambiente cadastrado neste dispositivo.");
  },

  deleteEnvironment(id) {
    const environment = this.state.environments.find(item => item.id === id);
    if (!environment) return;
    const linkedEquipment = this.state.equipment.filter(item => item.environmentId === id).length;
    const linkedTasks = this.state.tasks.filter(task => task.environmentId === id).length;
    if (linkedEquipment || linkedTasks) {
      this.toast(`Nao e possivel excluir: ${linkedEquipment} equipamento(s) e ${linkedTasks} ordem(ns) vinculados. Reatribua-os primeiro.`);
      return;
    }
    if (!window.confirm(`Excluir o ambiente "${environment.name}"?`)) return;
    const index = this.state.environments.indexOf(environment);
    this.state.environments.splice(index, 1);
    if (!this.persist()) {
      this.state.environments.splice(index, 0, environment);
      return;
    }
    this.renderAll();
    this.closeDrawer();
    this.toast("Ambiente excluido localmente.");
  },

  deleteEquipment(id) {
    const linkedTasks = this.state.tasks.filter(task => task.equipmentId === id);
    const item = this.state.equipment.find(entry => entry.id === id);
    if (!item || !window.confirm(`Excluir ${item.name}?${linkedTasks.length ? " As ordens vinculadas manterao seu historico, mas perderao o vinculo." : ""}`)) return;
    const previousEquipment = this.state.equipment;
    const previousTasks = JSON.parse(JSON.stringify(this.state.tasks));
    this.state.equipment = previousEquipment.filter(entry => entry.id !== id);
    linkedTasks.forEach(task => {
      task.history = task.history || [];
      task.history.push({ at: new Date().toISOString(), message: `Vinculo com equipamento ${id} removido` });
      task.equipmentId = "";
    });
    if (!this.persist()) {
      this.state.equipment = previousEquipment;
      this.state.tasks = previousTasks;
      return;
    }
    this.renderAll();
    this.closeDrawer();
    this.toast("Equipamento excluido localmente.");
  },

  renderEquipmentOptions(selectedId = "", environmentId = "") {
    const select = document.getElementById("task-equipment");
    const equipment = environmentId
      ? this.state.equipment.filter(item => item.environmentId === environmentId)
      : this.state.equipment;
    select.innerHTML = '<option value="">Sem equipamento vinculado</option>' +
      equipment.map(item => `<option value="${escapeHtml(item.id)}" ${item.id === selectedId ? "selected" : ""}>${escapeHtml(item.id)} · ${escapeHtml(item.name)}</option>`).join("");
  },

  bindTasks() {
    document.getElementById("task-environment").addEventListener("change", event => {
      this.renderEquipmentOptions("", event.target.value);
    });
    document.getElementById("offline-task-form").addEventListener("submit", event => {
      event.preventDefault();
      const data = new FormData(event.target);
      const title = String(data.get("title") || "").trim();
      const location = String(data.get("location") || "").trim();
      const environmentId = String(data.get("environmentId") || "");
      const equipmentId = String(data.get("equipmentId") || "");
      if (!title || !location || !environmentId) {
        this.toast("Informe titulo, local e ambiente da ordem.");
        return;
      }
      if (!this.state.environments.some(environment => environment.id === environmentId)) {
        this.toast("Selecione um ambiente cadastrado.");
        return;
      }
      if (equipmentId && !this.state.equipment.some(item => item.id === equipmentId && item.environmentId === environmentId)) {
        this.toast("O equipamento selecionado precisa pertencer ao ambiente da ordem.");
        return;
      }
      const now = new Date().toISOString();
      const task = {
        id: this.newId("ordem"), title, location, environmentId, equipmentId,
        priority: String(data.get("priority") || "Media"), assignee: String(data.get("assignee") || "").trim(),
        dueDate: String(data.get("dueDate") || ""), done: false, createdAt: now,
        history: [{ at: now, message: "Ordem criada localmente" }]
      };
      this.state.tasks.unshift(task);
      if (!this.persist()) {
        this.state.tasks.shift();
        return;
      }
      event.target.reset();
      this.renderAll();
      this.toast("Ordem salva neste dispositivo. Nao foi enviada a um servidor.");
    });
    document.querySelectorAll("[data-filter]").forEach(button => button.addEventListener("click", () => {
      document.querySelectorAll("[data-filter]").forEach(entry => entry.classList.remove("active"));
      button.classList.add("active");
      this.state.filter = button.dataset.filter;
      this.renderTasks();
    }));
    document.getElementById("offline-task-list").addEventListener("click", event => {
      const button = event.target.closest("[data-task-action]");
      if (!button) return;
      const task = this.state.tasks.find(entry => entry.id === button.dataset.taskId);
      if (!task) return;
      if (button.dataset.taskAction === "delete") {
        if (!window.confirm(`Excluir a ordem "${task.title}"?`)) return;
        const index = this.state.tasks.indexOf(task);
        this.state.tasks.splice(index, 1);
        if (!this.persist()) {
          this.state.tasks.splice(index, 0, task);
          return;
        }
        this.renderAll();
        this.toast("Ordem removida do dispositivo.");
      } else if (button.dataset.taskAction === "toggle") {
        const previous = task.done;
        task.done = !task.done;
        task.history = task.history || [];
        task.history.push({ at: new Date().toISOString(), message: task.done ? "Ordem concluida localmente" : "Ordem reaberta localmente" });
        if (!this.persist()) {
          task.done = previous;
          task.history.pop();
          return;
        }
        this.renderAll();
        this.toast(task.done ? "Ordem concluida neste dispositivo." : "Ordem reaberta neste dispositivo.");
      } else if (button.dataset.taskAction === "history") {
        this.showTaskHistory(task);
      } else if (button.dataset.taskAction === "edit") {
        this.openTaskForm(task);
      }
    });
  },

  openTaskForm(task) {
    document.getElementById("drawer-eyebrow").textContent = "ORDEM LOCAL · DEMONSTRACAO";
    document.getElementById("drawer-title").textContent = "Editar ordem";
    document.getElementById("drawer-content").innerHTML = `
      <form class="drawer-form" id="task-edit-form">
        <label>Titulo<input name="title" maxlength="120" required value="${escapeHtml(task.title)}"></label>
        <label>Local / detalhe<input name="location" maxlength="120" required value="${escapeHtml(task.location)}"></label>
        <label>Ambiente<select id="task-edit-environment" name="environmentId" required></select></label>
        <label>Equipamento<select id="task-edit-equipment" name="equipmentId"></select></label>
        <label>Prioridade<select name="priority"><option ${task.priority === "Baixa" ? "selected" : ""}>Baixa</option><option ${task.priority === "Media" ? "selected" : ""}>Media</option><option ${task.priority === "Alta" ? "selected" : ""}>Alta</option></select></label>
        <label>Responsavel<input name="assignee" maxlength="100" value="${escapeHtml(task.assignee || "")}"></label>
        <label>Prazo<input name="dueDate" type="date" value="${escapeHtml(task.dueDate || "")}"></label>
        <div class="drawer-actions"><button class="primary-button" type="submit">Salvar alteracoes</button><button class="secondary-button" type="button" id="task-edit-cancel">Cancelar</button></div>
      </form>`;
    this.renderEnvironmentOptions("task-edit-environment", task.environmentId || "", true);
    this.renderSelectEquipment("task-edit-equipment", task.equipmentId || "", task.environmentId || "");
    document.getElementById("task-edit-environment").addEventListener("change", event => {
      this.renderSelectEquipment("task-edit-equipment", "", event.target.value);
    });
    document.getElementById("task-edit-form").addEventListener("submit", event => {
      event.preventDefault();
      this.saveTaskEdit(new FormData(event.target), task);
    });
    document.getElementById("task-edit-cancel").addEventListener("click", () => this.closeDrawer());
    this.showDrawer();
    document.querySelector("#task-edit-form input[name='title']").focus();
  },

  renderSelectEquipment(selectId, selectedId = "", environmentId = "") {
    const select = document.getElementById(selectId);
    const matching = this.state.equipment.filter(item => !environmentId || item.environmentId === environmentId);
    select.innerHTML = '<option value="">Sem equipamento vinculado</option>' +
      matching.map(item => `<option value="${escapeHtml(item.id)}" ${item.id === selectedId ? "selected" : ""}>${escapeHtml(item.id)} · ${escapeHtml(item.name)}</option>`).join("");
  },

  saveTaskEdit(formData, task) {
    const updated = Object.fromEntries(formData.entries());
    for (const key of ["title", "location", "environmentId", "equipmentId", "priority", "assignee", "dueDate"]) {
      updated[key] = String(updated[key] || "").trim();
    }
    if (!updated.title || !updated.location || !updated.environmentId ||
        !this.state.environments.some(environment => environment.id === updated.environmentId)) {
      this.toast("Preencha titulo, local e selecione um ambiente valido.");
      return;
    }
    if (updated.equipmentId && !this.state.equipment.some(item =>
      item.id === updated.equipmentId && item.environmentId === updated.environmentId)) {
      this.toast("O equipamento selecionado precisa pertencer ao ambiente da ordem.");
      return;
    }
    const fields = ["title", "location", "environmentId", "equipmentId", "priority", "assignee", "dueDate"];
    const changed = fields.filter(field => String(task[field] || "") !== updated[field]);
    if (!changed.length) {
      this.closeDrawer();
      this.toast("Nenhuma alteracao foi feita.");
      return;
    }
    const previous = { ...task, history: [...(task.history || [])] };
    Object.assign(task, updated);
    task.history.push({ at: new Date().toISOString(), message: `Ordem atualizada: ${changed.join(", ")}` });
    if (!this.persist()) {
      Object.assign(task, previous);
      return;
    }
    this.renderAll();
    this.closeDrawer();
    this.toast("Ordem atualizada e registrada no historico local.");
  },

  renderTasks() {
    const list = document.getElementById("offline-task-list");
    const visible = this.state.tasks.filter(task =>
      this.state.filter === "all" || (this.state.filter === "done" ? task.done : !task.done));
    list.innerHTML = visible.map(task => {
      const equipment = this.state.equipment.find(item => item.id === task.equipmentId);
      return `
        <article class="task-card ${task.done ? "done" : ""}">
          <div class="task-main">
            <div class="task-title-row"><h3>${escapeHtml(task.title)}</h3><span class="priority-pill priority-${escapeHtml((task.priority || "Media").toLowerCase())}">${escapeHtml(task.priority || "Media")}</span></div>
            <p>${escapeHtml(this.environmentName(task.environmentId))} · ${escapeHtml(task.location)}${equipment ? ` · ${escapeHtml(equipment.name)}` : ""}</p>
            <small>${task.assignee ? `Responsavel: ${escapeHtml(task.assignee)} · ` : ""}${task.dueDate ? `Prazo: ${escapeHtml(task.dueDate)}` : "Sem prazo"} · local</small>
          </div>
          <div class="task-actions">
            <button type="button" data-task-action="history" data-task-id="${escapeHtml(task.id)}">Historico</button>
            <button type="button" data-task-action="edit" data-task-id="${escapeHtml(task.id)}">Editar</button>
            <button type="button" data-task-action="toggle" data-task-id="${escapeHtml(task.id)}">${task.done ? "Reabrir" : "Concluir"}</button>
            <button class="task-delete" type="button" data-task-action="delete" data-task-id="${escapeHtml(task.id)}" aria-label="Excluir ordem">Excluir</button>
          </div>
        </article>`;
    }).join("") || '<article class="task-card"><div><h3>Nenhuma ordem neste filtro</h3><p>Crie uma ordem local para comecar.</p></div></article>';
  },

  showTaskHistory(task) {
    const history = (task.history || []).map(entry =>
      `<li><strong>${escapeHtml(new Date(entry.at).toLocaleString("pt-BR"))}</strong><span>${escapeHtml(entry.message)}</span></li>`).join("");
    document.getElementById("drawer-eyebrow").textContent = "HISTORICO LOCAL";
    document.getElementById("drawer-title").textContent = "Historico da ordem";
    document.getElementById("drawer-content").innerHTML = `
      <h3>${escapeHtml(task.title)}</h3><p>${escapeHtml(task.location)}</p>
      <ol class="history-list">${history || "<li>Sem eventos registrados.</li>"}</ol>
      <button class="secondary-button" id="history-close-button" type="button">Fechar</button>`;
    document.getElementById("history-close-button").addEventListener("click", () => this.closeDrawer());
    this.showDrawer();
  },

  renderMetrics() {
    const open = this.state.tasks.filter(task => !task.done);
    document.getElementById("metric-equipments").textContent = String(this.state.equipment.length);
    document.getElementById("metric-environments").textContent = String(this.state.environments.length);
    document.getElementById("metric-orders").textContent = String(open.length);
    document.getElementById("metric-priority-orders").textContent =
      `${open.filter(task => task.priority === "Alta").length} com prioridade alta`;
  },

  renderActivity() {
    const list = document.getElementById("activity-list");
    const entries = this.state.tasks.flatMap(task =>
      (task.history || []).map(entry => ({ ...entry, title: task.title, location: task.location })))
      .sort((left, right) => new Date(right.at).getTime() - new Date(left.at).getTime())
      .slice(0, 6);
    list.innerHTML = entries.map(entry => `
      <article><span class="activity-time">${escapeHtml(new Date(entry.at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }))}</span>
        <div><strong>${escapeHtml(entry.message)}</strong><p>${escapeHtml(entry.title)} · ${escapeHtml(entry.location)}</p></div>
      </article>`).join("") || '<p class="activity-empty">Nenhuma atividade registrada neste dispositivo.</p>';
  },

  bindMapActions() {
    document.getElementById("open-map-button").addEventListener("click", () => this.openView("mapa"));
    document.getElementById("building-select").addEventListener("change", event => {
      this.state.selectedBuildingId = event.target.value;
      this.state.selectedFloorId = "";
      this.renderMap();
    });
    document.getElementById("floor-select").addEventListener("change", event => {
      this.state.selectedFloorId = event.target.value;
      this.renderFloorSummary();
    });
    document.getElementById("offline-checkin-button").addEventListener("click", () => this.toast("Check-in ainda e demonstrativo; o QR/localizacao nao esta ativo."));
    document.getElementById("offline-checkout-button").addEventListener("click", () => this.toast("Check-out ainda e demonstrativo; nenhum evento foi registrado."));
    document.getElementById("offline-report-button").addEventListener("click", () => this.exportBackup());
    document.getElementById("offline-sync-button").addEventListener("click", () => this.toast("API desativada: seus dados permanecem somente neste dispositivo."));
  },

  renderMap() {
    const buildingSelect = document.getElementById("building-select");
    const floorSelect = document.getElementById("floor-select");
    const buildings = new Map();
    this.state.spatialFloors.forEach(model => buildings.set(model.building.id, model.building));
    const buildingList = Array.from(buildings.values()).sort((left, right) =>
      [left.siteName, left.name].join(" / ").localeCompare([right.siteName, right.name].join(" / "), "pt-BR"));
    if (!buildingList.length) {
      buildingSelect.innerHTML = '<option value="">Nenhum edificio cadastrado</option>';
      floorSelect.innerHTML = '<option value="">Nenhum pavimento cadastrado</option>';
      this.state.selectedBuildingId = "";
      this.state.selectedFloorId = "";
      this.renderFloorSummary();
      return;
    }

    if (!buildingList.some(building => building.id === this.state.selectedBuildingId)) {
      this.state.selectedBuildingId = buildingList[0].id;
    }
    buildingSelect.innerHTML = buildingList.map(building => `
      <option value="${escapeHtml(building.id)}" ${building.id === this.state.selectedBuildingId ? "selected" : ""}>
        ${escapeHtml(building.name)}${building.siteName === "Instituição não identificada" ? "" : ` · ${escapeHtml(building.siteName)}`}
      </option>`).join("");
    const floors = this.state.spatialFloors.filter(model => model.building.id === this.state.selectedBuildingId);
    if (!floors.some(model => model.id === this.state.selectedFloorId)) {
      this.state.selectedFloorId = floors[0]?.id || "";
    }
    floorSelect.innerHTML = floors.map(model => `
      <option value="${escapeHtml(model.id)}" ${model.id === this.state.selectedFloorId ? "selected" : ""}>
        ${escapeHtml(model.floor.name)}
      </option>`).join("") || '<option value="">Nenhum pavimento cadastrado</option>';
    this.renderFloorSummary();
  },

  renderFloorSummary() {
    const container = document.getElementById("large-floor-map");
    const model = this.state.spatialFloors.find(item => item.id === this.state.selectedFloorId);
    if (!model) {
      container.innerHTML = '<div class="floor-model-placeholder"><h2>Nenhum pavimento disponivel</h2><p>Cadastre um ambiente para iniciar o modelo espacial local.</p></div>';
      return;
    }
    const environmentNames = this.state.environments
      .filter(environment => model.environmentIds.includes(environment.id))
      .map(environment => environment.name);
    const level = Number.isFinite(model.floor.level) ? `Nivel ${model.floor.level}` : "Nivel nao classificado";
    const location = [
      model.building.siteName === "Instituição não identificada" ? "" : model.building.siteName,
      level
    ].filter(Boolean).join(" · ");
    const environmentList = environmentNames.length
      ? `<ul>${environmentNames.map(name => `<li>${escapeHtml(name)}</li>`).join("")}</ul>`
      : "<p>Nenhum ambiente atualmente vinculado a este pavimento.</p>";
    container.innerHTML = `
      <article class="floor-model-placeholder">
        <p class="eyebrow">MODELO ESPACIAL LOCAL</p>
        <h2>${escapeHtml(model.building.name)} · ${escapeHtml(model.floor.name)}</h2>
        <p>${escapeHtml(location)}</p>
        <div class="floor-model-facts">
          <div><span>Ambientes vinculados</span><strong>${environmentNames.length}</strong></div>
          <div><span>Espacos mapeados</span><strong>${model.spaces.length}</strong></div>
          <div><span>Coordenadas</span><strong>X/Z · metros</strong></div>
          <div><span>Escala</span><strong>${model.coordinateSystem.calibrated ? "Calibrada" : "Pendente"}</strong></div>
        </div>
        <h3>Ambientes deste pavimento</h3>
        ${environmentList}
        <p class="map-disclaimer">Planta e geometrias ainda nao cadastradas. Nenhuma rota ou coordenada real e exibida.</p>
      </article>`;
  },

  newId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  },

  exportBackup() {
    const payload = {
      format: "smuploc-local-demo",
      version: 3,
      generatedAt: new Date().toISOString(),
      environments: this.state.environments,
      spatialFloors: SpatialModel.groupFloorModels(this.state.environments, this.state.spatialFloors),
      equipment: this.state.equipment,
      tasks: this.state.tasks
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "smuploc-backup-demo.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.toast("Backup local demonstrativo exportado.");
  },

  restoreDemo() {
    if (!window.confirm("Substituir todos os dados locais pelos exemplos demonstrativos? Exporte um backup antes se quiser guardar suas alteracoes.")) return;
    const previous = {
      environments: this.state.environments,
      spatialFloors: this.state.spatialFloors,
      equipment: this.state.equipment,
      tasks: this.state.tasks
    };
    this.state.environments = JSON.parse(JSON.stringify(DEMO_ENVIRONMENTS));
    this.state.spatialFloors = [];
    this.state.equipment = JSON.parse(JSON.stringify(DEMO_EQUIPMENT));
    this.state.tasks = JSON.parse(JSON.stringify(DEMO_TASKS));
    if (!this.persist()) {
      this.state.environments = previous.environments;
      this.state.spatialFloors = previous.spatialFloors;
      this.state.equipment = previous.equipment;
      this.state.tasks = previous.tasks;
      return;
    }
    this.renderAll();
    this.toast("Dados de demonstracao restaurados.");
  },

  async importBackup(event) {
    const [file] = event.target.files || [];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed.format !== "smuploc-local-demo" || ![1, 2, 3].includes(parsed.version) ||
          !Array.isArray(parsed.equipment) || !Array.isArray(parsed.tasks)) {
        throw new Error("Formato de backup SMUPLOC invalido.");
      }
      if (parsed.version === 3 && !Array.isArray(parsed.spatialFloors)) {
        throw new Error("O backup nao contem uma lista valida de pavimentos espaciais.");
      }
      if (!parsed.equipment.every(item => item && item.id && item.name && item.type && item.sector) ||
          !parsed.tasks.every(task => task && task.id && task.title && task.location && Array.isArray(task.history))) {
        throw new Error("O arquivo contem equipamentos ou ordens incompletos.");
      }
      const environments = parsed.version >= 2 ? parsed.environments : JSON.parse(JSON.stringify(DEMO_ENVIRONMENTS));
      if (!Array.isArray(environments) ||
          !environments.every(item => item && item.id && item.name && item.building && item.floor && item.type)) {
        throw new Error("O backup nao contem uma lista valida de ambientes.");
      }
      const environmentByName = new Map(environments.map(item => [item.name.toLocaleLowerCase("pt-BR"), item.id]));
      const equipment = parsed.equipment.map(item => ({
        ...item,
        environmentId: item.environmentId || environmentByName.get(String(item.sector).toLocaleLowerCase("pt-BR")) || ""
      }));
      const tasks = parsed.tasks.map(task => {
        const equipmentItem = equipment.find(item => item.id === task.equipmentId);
        return {
          ...task,
          environmentId: task.environmentId || equipmentItem?.environmentId ||
            environmentByName.get(String(task.location).toLocaleLowerCase("pt-BR")) || ""
        };
      });
      if (equipment.some(item => item.environmentId && !environments.some(environment => environment.id === item.environmentId)) ||
          tasks.some(task => task.environmentId && !environments.some(environment => environment.id === task.environmentId))) {
        throw new Error("O backup referencia um ambiente que nao esta incluido.");
      }
      const previous = {
        environments: this.state.environments,
        spatialFloors: this.state.spatialFloors,
        equipment: this.state.equipment,
        tasks: this.state.tasks
      };
      this.state.environments = environments;
      this.state.spatialFloors = SpatialModel.groupFloorModels(
        environments,
        parsed.version === 3 ? parsed.spatialFloors : []
      );
      this.state.equipment = equipment;
      this.state.tasks = tasks;
      if (!this.persist()) {
        this.state.environments = previous.environments;
        this.state.spatialFloors = previous.spatialFloors;
        this.state.equipment = previous.equipment;
        this.state.tasks = previous.tasks;
        return;
      }
      this.renderAll();
      this.toast("Backup demonstrativo restaurado neste dispositivo.");
    } catch (error) {
      this.toast("Nao foi possivel importar o backup: " + error.message);
    } finally {
      event.target.value = "";
    }
  },

  toast(message) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
  }
};

document.addEventListener("DOMContentLoaded", () => rebootApp.init());
