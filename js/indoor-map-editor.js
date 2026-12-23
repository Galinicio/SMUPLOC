/* Local indoor floor-plan editor. All changes stay in SMUPLOC local storage. */
(() => {
  const byId = id => document.getElementById(id);
  const validPlan = value => typeof value === "string" &&
    /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value) &&
    value.length <= 3_000_000;
  const clampPercent = value => Math.max(0, Math.min(100, Number(value)));

  const app = () => typeof rebootApp !== "undefined" ? rebootApp : null;
  const editor = {
    selectedEnvironmentId: "",
    selectedEquipmentId: "",
    init() {
      const canvas = byId("map-plan-canvas");
      if (!canvas) return;
      byId("map-environment-select").addEventListener("change", event => {
        this.selectedEnvironmentId = event.target.value;
        this.selectedEquipmentId = "";
        this.render();
      });
      byId("map-equipment-select").addEventListener("change", event => {
        this.selectedEquipmentId = event.target.value;
        this.updateHint();
      });
      byId("map-plan-file").addEventListener("change", event => this.upload(event));
      byId("map-remove-plan").addEventListener("click", () => this.removePlan());
      byId("map-clear-position").addEventListener("click", () => this.clearPosition());
      canvas.addEventListener("click", event => {
        const pin = event.target.closest(".map-equipment-pin");
        if (pin) {
          this.selectedEquipmentId = pin.dataset.mapAsset || "";
          byId("map-equipment-select").value = this.selectedEquipmentId;
          this.updateHint();
          return;
        }
        this.place(event);
      });
      this.render();
    },
    environment() {
      return app()?.state.environments.find(item => item.id === this.selectedEnvironmentId) || null;
    },
    equipment() {
      return app()?.state.equipment.filter(item => item.environmentId === this.selectedEnvironmentId) || [];
    },
    render() {
      const state = app()?.state;
      if (!state) return;
      const envSelect = byId("map-environment-select");
      const previous = this.selectedEnvironmentId;
      envSelect.innerHTML = '<option value="">Selecione um ambiente</option>' +
        state.environments.map(item => '<option value="' + this.escape(item.id) + '">' +
          this.escape(item.name) + ' · ' + this.escape(item.building) + ' · ' + this.escape(item.floor) +
          '</option>').join("");
      if (state.environments.some(item => item.id === previous)) this.selectedEnvironmentId = previous;
      else this.selectedEnvironmentId = state.environments[0]?.id || "";
      envSelect.value = this.selectedEnvironmentId;

      const assets = this.equipment();
      if (!assets.some(item => item.id === this.selectedEquipmentId)) this.selectedEquipmentId = "";
      const assetSelect = byId("map-equipment-select");
      assetSelect.disabled = assets.length === 0;
      assetSelect.innerHTML = '<option value="">Selecione o equipamento</option>' +
        assets.map(item => '<option value="' + this.escape(item.id) + '">' +
          this.escape(item.name) + ' · ' + this.escape(item.id) + '</option>').join("");
      assetSelect.value = this.selectedEquipmentId;

      const env = this.environment();
      const canvas = byId("map-plan-canvas");
      if (!env) {
        canvas.className = "map-plan-canvas";
        canvas.innerHTML = '<div class="map-plan-empty"><strong>Nenhum ambiente cadastrado</strong><span>Abra Ambientes e cadastre o prédio, andar e setor.</span></div>';
      } else if (!validPlan(env.planDataUrl)) {
        canvas.className = "map-plan-canvas";
        canvas.innerHTML = '<div class="map-plan-empty"><strong>Nenhuma planta enviada</strong><span>Envie uma planta baixa real e autorizada para este ambiente.</span></div>';
      } else {
        const width = Number.isInteger(env.planWidth) && env.planWidth > 0 ? env.planWidth : 4;
        const height = Number.isInteger(env.planHeight) && env.planHeight > 0 ? env.planHeight : 3;
        canvas.className = "map-plan-canvas has-plan";
        canvas.style.aspectRatio = width + " / " + height;
        canvas.innerHTML = '<img class="map-plan-image" src="' + env.planDataUrl +
          '" alt="Planta baixa de ' + this.escape(env.name) + '">' +
          assets.filter(item => item.positioned === true && Number.isFinite(item.mapX) && Number.isFinite(item.mapY))
            .map(item => '<button type="button" class="map-equipment-pin" data-map-asset="' +
              this.escape(item.id) + '" style="left:' + clampPercent(item.mapX) + '%;top:' +
              clampPercent(item.mapY) + '%" aria-label="' + this.escape(item.name) + '">' +
              '<span class="map-pin-dot"></span><span class="map-pin-label">' +
              this.escape(item.name) + '</span></button>').join("");
      }
      byId("map-remove-plan").disabled = !env?.planDataUrl;
      byId("map-clear-position").disabled = !this.selectedEquipmentId ||
        !assets.some(item => item.id === this.selectedEquipmentId && item.positioned === true);
      this.updateHint();
    },
    updateHint() {
      const env = this.environment();
      const asset = this.equipment().find(item => item.id === this.selectedEquipmentId);
      let message = "Selecione um ambiente para visualizar a planta.";
      if (env && !validPlan(env.planDataUrl)) message = "Envie a planta autorizada deste ambiente. O arquivo ficará salvo apenas neste dispositivo.";
      else if (env && !this.equipment().length) message = "Ambiente selecionado. Cadastre equipamentos na seção Equipamentos para posicioná-los.";
      else if (env && !asset) message = "Selecione um equipamento e toque/click no ponto correspondente da planta.";
      else if (asset) message = "Equipamento selecionado: " + asset.name + ". Toque/click na planta para marcar ou atualizar a posição.";
      byId("map-editor-hint").textContent = message;
    },
    async upload(event) {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
        byId("map-editor-hint").textContent = "Formato não aceito. Use PNG, JPG ou WebP.";
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        byId("map-editor-hint").textContent = "A planta deve ter no máximo 2 MB para não exceder o armazenamento local do navegador.";
        return;
      }
      const env = this.environment();
      if (!env) {
        byId("map-editor-hint").textContent = "Cadastre e selecione um ambiente antes de enviar a planta.";
        return;
      }
      try {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
          reader.readAsDataURL(file);
        });
        const dimensions = await new Promise((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
          image.onerror = () => reject(new Error("A imagem da planta está inválida."));
          image.src = dataUrl;
        });
        if (!validPlan(dataUrl)) throw new Error("O arquivo não passou pela validação de imagem.");
        const previous = { planDataUrl: env.planDataUrl, planWidth: env.planWidth, planHeight: env.planHeight };
        Object.assign(env, { planDataUrl: dataUrl, planWidth: dimensions.width, planHeight: dimensions.height });
        if (!app().persist()) {
          Object.assign(env, previous);
          return;
        }
        this.render();
        app().toast("Planta salva somente neste dispositivo.");
      } catch (error) {
        byId("map-editor-hint").textContent = error.message;
      }
    },
    place(event) {
      if (event.target.closest(".map-equipment-pin")) return;
      const env = this.environment();
      const asset = this.equipment().find(item => item.id === this.selectedEquipmentId);
      const canvas = byId("map-plan-canvas");
      if (!env || !validPlan(env.planDataUrl) || !asset) return;
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const previous = { mapX: asset.mapX, mapY: asset.mapY, positioned: asset.positioned };
      asset.mapX = clampPercent(((event.clientX - bounds.left) / bounds.width) * 100);
      asset.mapY = clampPercent(((event.clientY - bounds.top) / bounds.height) * 100);
      asset.positioned = true;
      if (!app().persist()) {
        Object.assign(asset, previous);
        return;
      }
      this.render();
      app().toast("Posição visual salva localmente. Nenhum comando foi enviado ao sensor.");
    },
    clearPosition() {
      const asset = this.equipment().find(item => item.id === this.selectedEquipmentId);
      if (!asset || !asset.positioned) return;
      const previous = { mapX: asset.mapX, mapY: asset.mapY, positioned: asset.positioned };
      delete asset.mapX; delete asset.mapY; asset.positioned = false;
      if (!app().persist()) {
        Object.assign(asset, previous);
        return;
      }
      this.render();
      app().toast("Posição visual removida deste dispositivo.");
    },
    removePlan() {
      const env = this.environment();
      if (!env || !env.planDataUrl || !window.confirm("Remover a planta deste ambiente neste dispositivo?")) return;
      const previous = { planDataUrl: env.planDataUrl, planWidth: env.planWidth, planHeight: env.planHeight };
      delete env.planDataUrl; delete env.planWidth; delete env.planHeight;
      if (!app().persist()) {
        Object.assign(env, previous);
        return;
      }
      this.render();
      app().toast("Planta removida somente deste dispositivo. As posições dos equipamentos foram preservadas.");
    },
    escape(value) {
      return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[ch]));
    }
  };
  window.IndoorMapEditor = editor;
  document.addEventListener("DOMContentLoaded", () => editor.init());
})();
