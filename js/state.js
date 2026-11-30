/**
 * State Manager — ambientes isolados e preparados para futura sincronização via API.
 * Nesta etapa, os dados permanecem neste navegador. Exportar/importar permite
 * transportar um cadastro entre dispositivos até a integração com o backend.
 */
const State = {
  STORAGE_KEYS: {
    ambientes: 'smuploc_ambientes_v1',
    ambienteAtual: 'smuploc_ambiente_atual_v1',
    equipamentos: 'smuploc_eqs',
    cantos: 'smuploc_cantos_mp',
    planta: 'smuploc_planta_img',
    escala: 'smuploc_escala_mapa',
    navegacao: 'smuploc_indoor_graphs_v1'
  },

  perfilAtual: 'cliente',
  ambientes: [],
  ambienteAtualId: null,
  equipamentos: [],
  posicaoUsuario: null,
  destinoId: null,
  marcoZero: { x: 0, z: 0, headingOffset: 0 },
  cantosMapear: [],
  obstaculos: [],
  plantaImageBase64: null,
  imgPlantaObj: new Image(),

  gerarId(prefixo = 'amb') {
    const uuid = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    return prefixo + '_' + uuid;
  },

  lerJSONSeguro(chave, valorPadrao) {
    try {
      const valor = localStorage.getItem(chave);
      return valor ? JSON.parse(valor) : valorPadrao;
    } catch (erro) {
      console.warn(`SMUPLOC: não foi possível ler "${chave}".`, erro);
      return valorPadrao;
    }
  },

  salvarLocal(chave, valor) {
    try {
      localStorage.setItem(chave, valor);
      return true;
    } catch (erro) {
      console.error(`SMUPLOC: não foi possível salvar "${chave}".`, erro);
      alert('Não foi possível salvar os dados neste dispositivo. Verifique o espaço disponível no navegador.');
      return false;
    }
  },

  criarRegistroAmbiente(dados = {}) {
    const registro = {
      id: String(dados.id || this.gerarId()).slice(0, 120),
      nome: String(dados.nome || 'Novo ambiente').slice(0, 100),
      cliente: String(dados.cliente || '').slice(0, 100),
      unidade: String(dados.unidade || '').slice(0, 100),
      andar: String(dados.andar || '').slice(0, 60),
      setor: String(dados.setor || '').slice(0, 100),
      codigoQr: String(dados.codigoQr || this.gerarId('smuploc')).slice(0, 160),
      equipamentos: Array.isArray(dados.equipamentos) ? dados.equipamentos : [],
      posicaoUsuario: dados.posicaoUsuario && Number.isFinite(Number(dados.posicaoUsuario.x)) && Number.isFinite(Number(dados.posicaoUsuario.z)) ? { x: Number(dados.posicaoUsuario.x), z: Number(dados.posicaoUsuario.z) } : null,
      destinoId: dados.destinoId ? String(dados.destinoId).slice(0, 180) : null,
      marcoZero: dados.marcoZero && Number.isFinite(Number(dados.marcoZero.x)) && Number.isFinite(Number(dados.marcoZero.z)) ? { x: Number(dados.marcoZero.x), z: Number(dados.marcoZero.z), headingOffset: Number.isFinite(Number(dados.marcoZero.headingOffset)) ? Number(dados.marcoZero.headingOffset) : 0 } : { x: 0, z: 0, headingOffset: 0 },
      cantos: Array.isArray(dados.cantos) ? dados.cantos : [],
      obstaculos: Array.isArray(dados.obstaculos) ? dados.obstaculos.filter(o => o && [o.x1,o.z1,o.x2,o.z2].every(v => Number.isFinite(Number(v)))).slice(0, 300) : [],
      planta: typeof dados.planta === 'string' && dados.planta.startsWith('data:image/') ? dados.planta : null,
      escala: Number.isFinite(Number(dados.escala)) && Number(dados.escala) >= 4 && Number(dados.escala) <= 100
        ? Number(dados.escala) : 22,
      atualizadoEm: dados.atualizadoEm || new Date().toISOString()
    };
    if (typeof SpatialModel !== 'undefined') {
      registro.spatial = SpatialModel.normalizeEnvironment(registro, dados.spatial);
    }
    return registro;

  },

  init() {
    const ambientesSalvos = this.lerJSONSeguro(this.STORAGE_KEYS.ambientes, null);
    if (Array.isArray(ambientesSalvos) && ambientesSalvos.length) {
      this.ambientes = ambientesSalvos
        .filter(item => item && typeof item === 'object')
        .map(item => this.criarRegistroAmbiente(item));
    } else {
      // Migração sem perda do cadastro antigo de um único mapa.
      const equipamentos = this.lerJSONSeguro(this.STORAGE_KEYS.equipamentos, []);
      const cantos = this.lerJSONSeguro(this.STORAGE_KEYS.cantos, []);
      let planta = null;
      try { planta = localStorage.getItem(this.STORAGE_KEYS.planta) || null; } catch (erro) {}
      let escala = 22;
      try {
        const valor = Number(localStorage.getItem(this.STORAGE_KEYS.escala));
        if (Number.isFinite(valor) && valor >= 4 && valor <= 100) escala = valor;
      } catch (erro) {}
      this.ambientes = [this.criarRegistroAmbiente({
        nome: 'Ambiente migrado',
        equipamentos: Array.isArray(equipamentos) ? equipamentos : [],
        cantos: Array.isArray(cantos) ? cantos : [],
        planta,
        escala
      })];
      this.ambienteAtualId = this.ambientes[0].id;
      this.salvarAmbientes();
    }

    const idSalvo = this.lerJSONSeguro(this.STORAGE_KEYS.ambienteAtual, null);
    this.ambienteAtualId = this.ambientes.some(item => item.id === idSalvo)
      ? idSalvo : this.ambientes[0].id;
    this.ativarAmbiente(this.ambienteAtualId, false);
    this.setPerfil(this.perfilAtual);
  },

  obterAmbienteAtual() {
    return this.ambientes.find(item => item.id === this.ambienteAtualId) || null;
  },

  salvarAmbientes() {
    return this.salvarLocal(this.STORAGE_KEYS.ambientes, JSON.stringify(this.ambientes));
  },

  sincronizarAmbienteAtual() {
    const ambiente = this.obterAmbienteAtual();
    if (!ambiente) return false;
    ambiente.equipamentos = this.equipamentos;
    ambiente.posicaoUsuario = this.posicaoUsuario || null;
    ambiente.destinoId = this.destinoId || null;
    ambiente.marcoZero = this.marcoZero || { x: 0, z: 0 };
    ambiente.cantos = this.cantosMapear;
    ambiente.obstaculos = this.obstaculos;
    ambiente.planta = this.plantaImageBase64;
    ambiente.escala = (typeof MapearModule !== 'undefined' && MapearModule.escalaPxPorMetro) || ambiente.escala || 22;
    ambiente.atualizadoEm = new Date().toISOString();
    if (typeof SpatialModel !== 'undefined') {
      ambiente.spatial = SpatialModel.normalizeEnvironment(ambiente, ambiente.spatial);
    }
    return this.salvarAmbientes();
  },

  ativarAmbiente(id, persistir = true) {
    const ambiente = this.ambientes.find(item => item.id === id);
    if (!ambiente) return false;
    this.ambienteAtualId = ambiente.id;
    this.equipamentos = ambiente.equipamentos.filter(eq => eq && typeof eq === 'object');
    this.posicaoUsuario = ambiente.posicaoUsuario || null;
    this.destinoId = ambiente.destinoId || null;
    this.marcoZero = ambiente.marcoZero || { x: 0, z: 0, headingOffset: 0 };
    if (typeof IndoorTracker !== 'undefined') IndoorTracker.headingOffset = Number(this.marcoZero.headingOffset) || 0;
    this.cantosMapear = ambiente.cantos.filter(p => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.z)));
    this.obstaculos = Array.isArray(ambiente.obstaculos) ? ambiente.obstaculos : [];
    this.plantaImageBase64 = ambiente.planta || null;

    if (typeof MapearModule !== 'undefined') MapearModule.escalaPxPorMetro = ambiente.escala || 22;

    this.imgPlantaObj.onload = () => {
      if (typeof MinimapModule !== 'undefined') {
        MinimapModule.renderPequeno();
        MinimapModule.renderExpandido();
      }
    };
    this.imgPlantaObj.onerror = () => {
      console.warn('SMUPLOC: a planta deste ambiente não pôde ser carregada.');
    };
    if (this.plantaImageBase64) this.imgPlantaObj.src = this.plantaImageBase64;
    else this.imgPlantaObj.removeAttribute('src');

    if (persistir) {
      this.salvarLocal(this.STORAGE_KEYS.ambienteAtual, JSON.stringify(this.ambienteAtualId));
      this.sincronizarAmbienteAtual();
    }

    if (typeof MinimapModule !== 'undefined') {
      MinimapModule.renderPequeno();
      MinimapModule.renderExpandido();
    }
    if (typeof EnvironmentModule !== 'undefined') EnvironmentModule.atualizarSeletor();
    if (typeof SpatialEditor !== 'undefined') SpatialEditor.renderizarLista();
    if (typeof IndoorGraph !== 'undefined') IndoorGraph.onEnvironmentChanged();
    if (typeof OfflineOps !== 'undefined') OfflineOps.renderizar().catch(() => {});
    return true;
  },

  criarAmbiente(dados) {
    const ambiente = this.criarRegistroAmbiente(dados);
    if (this.ambientes.some(item => item.id === ambiente.id)) {
      alert('Já existe um ambiente com este identificador.');
      return null;
    }
    this.sincronizarAmbienteAtual();
    this.ambientes.push(ambiente);
    if (!this.salvarAmbientes()) {
      this.ambientes.pop();
      return null;
    }
    this.ativarAmbiente(ambiente.id);
    return ambiente;
  },

  importarAmbiente(dados) {
    if (!dados || typeof dados !== 'object' || dados.formato !== 'SMUPLOC_ENVIRONMENT' || dados.versao !== 1 || !dados.ambiente) {
      alert('Arquivo inválido. Selecione uma exportação de ambiente SMUPLOC.');
      return false;
    }
    const ambiente = this.criarRegistroAmbiente(dados.ambiente);
    if (this.ambientes.some(item => item.id === ambiente.id)) {
      const substituir = confirm('Este ambiente já existe neste dispositivo. Deseja substituir os dados locais por esta versão importada?');
      if (!substituir) return false;
      const indice = this.ambientes.findIndex(item => item.id === ambiente.id);
      const anterior = this.ambientes[indice];
      this.ambientes[indice] = ambiente;
      if (!this.salvarAmbientes()) {
        this.ambientes[indice] = anterior;
        return false;
      }
    } else {
      this.sincronizarAmbienteAtual();
      this.ambientes.push(ambiente);
      if (!this.salvarAmbientes()) {
        this.ambientes.pop();
        return false;
      }
    }
    this.ativarAmbiente(ambiente.id);
    if (dados.navegacaoEdificio && typeof IndoorGraph !== 'undefined') {
      IndoorGraph.importBuildingGraph(ambiente, dados.navegacaoEdificio);
    }
    return true;
  },

  setPerfil(novoPerfil) {
    const perfisPermitidos = ['admin', 'tecnico', 'cliente'];
    this.perfilAtual = perfisPermitidos.includes(novoPerfil) ? novoPerfil : 'cliente';
    const textoModo = document.getElementById('texto-modo-perfil');
    const controlesAdmin = document.getElementById('controles-admin');
    const seletor = document.getElementById('perfil-select');
    const nomes = {
      admin: 'ADMINISTRADOR (LOCAL)',
      tecnico: 'TÉCNICO',
      cliente: 'CLIENTE (LEITURA)'
    };
    if (textoModo) textoModo.textContent = `Modo: ${nomes[this.perfilAtual]}`;
    if (controlesAdmin) {
      controlesAdmin.style.display = this.perfilAtual === 'admin' ? 'flex' : 'none';
    }
    const botaoEquipamentos = document.querySelector('[onclick*="EquipmentModule.abrir"]');
    if (botaoEquipamentos) botaoEquipamentos.hidden = !['admin', 'tecnico'].includes(this.perfilAtual);
    if (seletor && seletor.value !== this.perfilAtual) seletor.value = this.perfilAtual;
    if (typeof MinimapModule !== 'undefined') MinimapModule.renderExpandido();
  },

  salvarEquipamentos() {
    const ambiente = this.obterAmbienteAtual();
    if (!ambiente) return false;
    ambiente.equipamentos = this.equipamentos;
    return this.sincronizarAmbienteAtual();
  },

  adicionarEquipamento(eq) {
    if (!eq || typeof eq !== 'object' || !String(eq.id || '').trim()) return false;
    const id = String(eq.id).trim();
    if (this.equipamentos.some(item => String(item.id || '') === id)) return false;
    this.equipamentos.push({ ...eq, id, ambienteId: this.ambienteAtualId });
    if (!this.salvarEquipamentos()) {
      this.equipamentos.pop();
      return false;
    }
    if (typeof MinimapModule !== 'undefined') {
      MinimapModule.renderPequeno();
      MinimapModule.renderExpandido();
    }
    return true;
  },

  salvarCantos(cantos) {
    if (!Array.isArray(cantos)) return false;
    const pontos = cantos.filter(p => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.z)));
    this.cantosMapear = pontos;
    return this.sincronizarAmbienteAtual();
  },

  salvarPlantaImage(base64) {
    if (typeof base64 !== 'string' || !base64.startsWith('data:image/')) return false;
    this.plantaImageBase64 = base64;
    const salvo = this.sincronizarAmbienteAtual();
    if (!salvo) return false;
    this.imgPlantaObj.onload = () => {
      if (typeof MinimapModule !== 'undefined') {
        MinimapModule.renderPequeno();
        MinimapModule.renderExpandido();
      }
    };
    this.imgPlantaObj.src = base64;
    return true;
  },

  limparTudo() {
    if (this.perfilAtual !== 'admin') {
      alert('Ação disponível apenas no modo administrador local.');
      return false;
    }
    const confirmado = confirm('Isso apagará TODOS os ambientes e equipamentos salvos neste navegador. Deseja continuar?');
    if (!confirmado) return false;

    this.ambientes = [];
    this.equipamentos = [];
    this.posicaoUsuario = null;
    this.destinoId = null;
    this.marcoZero = { x: 0, z: 0, headingOffset: 0 };
    this.cantosMapear = [];
    this.obstaculos = [];
    this.plantaImageBase64 = null;
    this.ambienteAtualId = null;
    this.imgPlantaObj.onload = null;
    this.imgPlantaObj.onerror = null;
    this.imgPlantaObj.removeAttribute('src');
    if (typeof IndoorGraph !== 'undefined') IndoorGraph.reset();
    Object.values(this.STORAGE_KEYS).forEach(chave => {
      try { localStorage.removeItem(chave); } catch (erro) {
        console.warn(`SMUPLOC: não foi possível remover "${chave}".`, erro);
      }
    });
    if (typeof MapearModule !== 'undefined') {
      MapearModule.escalaPxPorMetro = 22;
      MapearModule.pontosAnteriores = [];
      MapearModule.atualizarInstrucoes();
    }
    const input = document.getElementById('input-planta');
    if (input) input.value = '';
    const novo = this.criarRegistroAmbiente({ nome: 'Novo ambiente' });
    this.ambientes = [novo];
    this.ativarAmbiente(novo.id);
    if (typeof MinimapModule !== 'undefined') {
      MinimapModule.renderPequeno();
      MinimapModule.renderExpandido();
    }
    alert('Ambientes locais apagados. Um novo ambiente vazio foi criado.');
    return true;
  }
};

State.init();
