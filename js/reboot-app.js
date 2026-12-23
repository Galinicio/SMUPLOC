const STORAGE_KEY = "smuploc-real-data-v2"; // espaço limpo, separado dos dados antigos sem origem



function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function validLocalPlanData(value) {
  return typeof value === "string" &&
    value.length <= 3000000 &&
    /^data:image[/](png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value);
}

function readLocalState() {
  // Carrega somente os registros criados/restaurados neste SMUPLOC e nunca cria dados fictícios.
  const empty = { environments: [], equipment: [], tasks: [] };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== "object" || Array.isArray(saved) ||
        !Array.isArray(saved.environments) || !Array.isArray(saved.equipment) ||
        !Array.isArray(saved.tasks)) return empty;

    const environments = saved.environments
      .filter(item => item && typeof item === "object" && !Array.isArray(item))
      .map(item => {
        const environment = { ...item };
        if (!validLocalPlanData(environment.planDataUrl)) {
          delete environment.planDataUrl;
          delete environment.planWidth;
          delete environment.planHeight;
        }
        if (!Number.isSafeInteger(environment.planWidth) || environment.planWidth <= 0) delete environment.planWidth;
        if (!Number.isSafeInteger(environment.planHeight) || environment.planHeight <= 0) delete environment.planHeight;
        return environment;
      });
    const equipment = saved.equipment.filter(item => item && typeof item === "object" && !Array.isArray(item));
    const tasks = saved.tasks.filter(item => item && typeof item === "object" && !Array.isArray(item));
    return { environments, equipment, tasks };
  } catch (_) {
    // Armazenamento indisponível ou JSON corrompido não deve impedir a abertura do app.
    return empty;
  }
}

const rebootApp = {
  state: { ...readLocalState(), filter: "all" },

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
    this.renderMetrics();
    this.renderActivity();
    window.IndoorMapEditor?.render();
  },

  persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        environments: this.state.environments,
        equipment: this.state.equipment,
        tasks: this.state.tasks
      }));
      return true;
    } catch (error) {
      this.toast("Falha ao salvar neste dispositivo: " + error.message);
      return false;
    }
  },