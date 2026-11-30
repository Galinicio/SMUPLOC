/**
 * Editor local da estrutura espacial.
 * Salas/corredores/áreas são desenhados como polígonos; portas, elevadores,
 * escadas e rampas são marcados como pontos. Tudo é salvo no cadastro local.
 */
const SpatialEditor = {
  ativo: false,
  ambienteId: null,
  tipo: "room",
  nome: "",
  pontos: [],

  init() {
    this.renderizarLista();
    this.atualizarStatus("Selecione o tipo e o nome de um espaço para começar.");
  },

  isPonto() {
    return SpatialModel.POINT_TYPES.has(this.tipo);
  },

  iniciar() {
    if (State.perfilAtual === "cliente") {
      alert("Seu perfil não permite editar a estrutura espacial.");
      return;
    }
    const environment = State.obterAmbienteAtual();
    if (!environment) {
      this.atualizarStatus("Selecione um ambiente antes de marcar espaços.");
      return;
    }
    const typeInput = document.getElementById("spatial-space-type");
    const nameInput = document.getElementById("spatial-space-name");
    this.tipo = typeInput && SpatialModel.SPACE_TYPES.has(typeInput.value) ? typeInput.value : "room";
    this.nome = SpatialModel.cleanText(nameInput && nameInput.value, 100);
    if (!this.nome) {
      this.atualizarStatus("Informe um nome para o espaço antes de marcar no mapa.");
      if (nameInput) nameInput.focus();
      return;
    }
    this.ambienteId = environment.id;
    this.pontos = [];
    this.ativo = true;
    this.atualizarStatus(this.isPonto()
      ? "Toque uma vez no mapa para marcar " + this.nome + "."
      : "Marque pelo menos três cantos no mapa. Depois toque em Concluir.");
    if (typeof MinimapModule !== "undefined") MinimapModule.renderExpandido();
  },

  registrarToque(evento) {
    if (!this.ativo) return false;
    const canvas = document.getElementById("canvas-expandido");
    if (!canvas || evento.target !== canvas) return false;
    if (State.ambienteAtualId !== this.ambienteId) {
      this.cancelar("O ambiente mudou. A marcação foi cancelada.");
      return true;
    }
    if (evento.cancelable) evento.preventDefault();
    const pixel = MapearModule.obterPontoCanvas(evento);
    if (!pixel) return true;
    const scale = Number(MapearModule.escalaPxPorMetro) || 22;
    const position = {
      x: Number(((pixel.x - canvas.width / 2) / scale).toFixed(4)),
      z: Number(((pixel.y - canvas.height / 2) / scale).toFixed(4))
    };
    this.pontos.push(position);
    if (this.isPonto()) {
      this.concluir();
    } else {
      this.atualizarStatus(this.pontos.length + " ponto(s) marcado(s). " +
        (this.pontos.length >= 3 ? "Toque em Concluir para salvar." : "Marque pelo menos três cantos."));
      if (typeof MinimapModule !== "undefined") MinimapModule.renderExpandido();
    }
    return true;
  },

  concluir() {
    if (!this.ativo) return false;
    const isPoint = this.isPonto();
    if (isPoint && this.pontos.length !== 1) return false;
    if (!isPoint && this.pontos.length < 3) {
      this.atualizarStatus("Uma área precisa de pelo menos três pontos.");
      return false;
    }
    const environment = State.obterAmbienteAtual();
    if (!environment || environment.id !== this.ambienteId) {
      this.cancelar("O ambiente mudou. A marcação foi cancelada.");
      return false;
    }
    const coordinates = this.pontos.map(item => [item.x, item.z]);
    if (!isPoint && coordinates.length) coordinates.push([...coordinates[0]]);
    const geometry = isPoint
      ? { type: "Point", coordinates: coordinates[0] }
      : { type: "Polygon", coordinates: [coordinates] };
    const result = SpatialModel.addSpace(environment, {
      name: this.nome,
      type: this.tipo,
      geometry
    });
    if (!result.ok) {
      this.atualizarStatus(result.reason);
      return false;
    }
    State.sincronizarAmbienteAtual();
    this.ativo = false;
    this.pontos = [];
    this.ambienteId = null;
    this.atualizarStatus("Espaço salvo no mapa: " + result.space.name + ".");
    this.renderizarLista();
    if (typeof MinimapModule !== "undefined") {
      MinimapModule.renderExpandido();
      MinimapModule.renderPequeno();
    }
    return true;
  },

  cancelar(mensagem = "Marcação cancelada.") {
    this.ativo = false;
    this.pontos = [];
    this.ambienteId = null;
    this.atualizarStatus(mensagem);
    if (typeof MinimapModule !== "undefined") MinimapModule.renderExpandido();
  },

  remover(id) {
    if (State.perfilAtual === "cliente") {
      alert("Seu perfil não permite remover espaços.");
      return;
    }
    const environment = State.obterAmbienteAtual();
    if (!environment || !SpatialModel.removeSpace(environment, id)) return;
    State.sincronizarAmbienteAtual();
    this.renderizarLista();
    this.atualizarStatus("Espaço removido do cadastro local.");
    if (typeof MinimapModule !== "undefined") {
      MinimapModule.renderExpandido();
      MinimapModule.renderPequeno();
    }
  },

  atualizarStatus(message) {
    const status = document.getElementById("spatial-editor-status");
    if (status) status.textContent = message;
  },

  renderizarLista() {
    const list = document.getElementById("spatial-space-list");
    if (!list) return;
    list.replaceChildren();
    const environment = State.obterAmbienteAtual();
    const spaces = environment && environment.spatial && Array.isArray(environment.spatial.spaces)
      ? environment.spatial.spaces.filter(item => item && item.source !== "legacy-outline")
      : [];
    if (!spaces.length) {
      const empty = document.createElement("li");
      empty.className = "spatial-space-empty";
      empty.textContent = "Nenhum espaço adicional cadastrado neste pavimento.";
      list.appendChild(empty);
      return;
    }
    spaces.forEach(space => {
      const item = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = space.name + " · " + (SpatialModel.TYPE_LABELS[space.type] || "Espaço");
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "spatial-space-remove";
      remove.textContent = "Remover";
      remove.disabled = State.perfilAtual === "cliente";
      remove.addEventListener("click", () => this.remover(space.id));
      item.append(label, remove);
      list.appendChild(item);
    });
  },

  desenhar(ctx, scale, centerX, centerY, expanded) {
    const environment = State.obterAmbienteAtual();
    const spaces = environment && environment.spatial && Array.isArray(environment.spatial.spaces)
      ? environment.spatial.spaces
      : [];
    if (spaces.length && environment.spatial.layerVisibility.spaces !== false) {
      spaces.filter(space => space && space.source !== "legacy-outline").forEach(space => {
        const points = SpatialModel.geometryPoints(space.geometry);
        if (!points.length) return;
        const palette = space.type === "restricted"
          ? { fill: "rgba(220, 65, 65, .16)", stroke: "#dc4141" }
          : space.type === "corridor"
            ? { fill: "rgba(4, 92, 148, .15)", stroke: "#43a8df" }
            : { fill: "rgba(244, 188, 4, .13)", stroke: "#f4bc04" };
        ctx.save();
        ctx.strokeStyle = palette.stroke;
        ctx.fillStyle = palette.fill;
        ctx.lineWidth = expanded ? 2 : 1.3;
        ctx.setLineDash(space.type === "restricted" ? [6, 4] : []);
        if (space.geometry.type === "Point") {
          const x = centerX + Number(points[0][0]) * scale;
          const y = centerY + Number(points[0][1]) * scale;
          const radius = expanded ? 6 : 3.5;
          ctx.setLineDash([]);
          ctx.beginPath();
          if (space.type === "elevator") {
            ctx.rect(x - radius, y - radius, radius * 2, radius * 2);
          } else if (space.type === "stair") {
            ctx.moveTo(x, y - radius);
            ctx.lineTo(x + radius, y + radius);
            ctx.lineTo(x - radius, y + radius);
            ctx.closePath();
          } else if (space.type === "ramp") {
            ctx.moveTo(x, y - radius);
            ctx.lineTo(x + radius, y);
            ctx.lineTo(x, y + radius);
            ctx.lineTo(x - radius, y);
            ctx.closePath();
          } else {
            ctx.arc(x, y, radius, 0, Math.PI * 2);
          }
          ctx.fillStyle = palette.stroke;
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.stroke();
        } else {
          ctx.beginPath();
          points.forEach((point, index) => {
            const x = centerX + Number(point[0]) * scale;
            const y = centerY + Number(point[1]) * scale;
            if (index === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        if (expanded) {
          const center = SpatialModel.centroid(space.geometry);
          if (center) {
            const x = centerX + center.x * scale;
            const y = centerY + center.z * scale;
            ctx.setLineDash([]);
            ctx.font = "600 10px sans-serif";
            const label = String(space.name).slice(0, 30);
            const width = Math.min(150, ctx.measureText(label).width + 12);
            ctx.fillStyle = "rgba(7, 25, 43, .82)";
            ctx.fillRect(x - width / 2, y - 9, width, 18);
            ctx.fillStyle = "#ffffff";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(label, x, y);
          }
        }
        ctx.restore();
      });
    }

    if (this.ativo && this.ambienteId === State.ambienteAtualId && expanded && this.pontos.length) {
      ctx.save();
      ctx.strokeStyle = "#f4bc04";
      ctx.fillStyle = "#f4bc04";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      this.pontos.forEach((point, index) => {
        const x = centerX + point.x * scale;
        const y = centerY + point.z * scale;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      this.pontos.forEach(point => {
        ctx.beginPath();
        ctx.arc(centerX + point.x * scale, centerY + point.z * scale, 4, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }
  }
};

document.addEventListener("DOMContentLoaded", () => SpatialEditor.init());
