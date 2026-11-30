/**
 * POI Explorer — busca de equipamentos previamente posicionados e guia visual.
 * A posição do técnico é manual nesta versão; não simula rastreamento indoor.
 */
const ScannerModule = {
  aguardandoPosicao: false,
  aguardandoMarcoZero: false,
  destinoAtual: null,

  podeCadastrar() {
    return ['admin', 'tecnico'].includes(State.perfilAtual);
  },

  atualizarAbas() {
    const abaCadastro = document.getElementById('scanner-aba-cadastrar');
    const form = document.getElementById('scanner-cadastro-form');
    const painelBusca = document.getElementById('scanner-busca-painel');
    if (abaCadastro) abaCadastro.hidden = !this.podeCadastrar();
    if (form && !this.podeCadastrar()) form.hidden = true;
    if (painelBusca) painelBusca.hidden = false;
  },

  abrirBusca() {
    const form = document.getElementById('scanner-cadastro-form');
    const painel = document.getElementById('scanner-busca-painel');
    if (form) form.hidden = true;
    if (painel) painel.hidden = false;
    document.querySelectorAll('[data-scanner-aba]').forEach(btn => btn.classList.toggle('ativa', btn.dataset.scannerAba === 'buscar'));
    const busca = document.getElementById('scanner-busca');
    if (busca) busca.focus();
  },

  abrirCadastro() {
    if (!this.podeCadastrar()) {
      alert('Somente técnico ou administrador pode cadastrar equipamentos.');
      return;
    }
    const form = document.getElementById('scanner-cadastro-form');
    const painel = document.getElementById('scanner-busca-painel');
    if (painel) painel.hidden = true;
    if (form) {
      form.hidden = false;
      form.reset();
      const id = document.getElementById('scanner-eq-id');
      if (id) id.value = '';
      document.getElementById('scanner-eq-nome')?.focus();
    }
    document.querySelectorAll('[data-scanner-aba]').forEach(btn => btn.classList.toggle('ativa', btn.dataset.scannerAba === 'cadastrar'));
  },

  cadastrar(evento) {
    evento.preventDefault();
    if (!this.podeCadastrar()) return alert('Permissão insuficiente para cadastrar equipamentos.');
    const form = document.getElementById('scanner-cadastro-form');
    if (!form || !form.reportValidity()) return;
    const dados = new FormData(form);
    const id = String(dados.get('id') || '').trim();
    const nome = String(dados.get('nome') || '').trim();
    if (!id || !nome) return;
    const equipamento = {
      id, nome, tipo: String(dados.get('tipo') || 'UR').trim().toUpperCase(),
      setor: String(dados.get('setor') || '').trim(),
      modelo: String(dados.get('modelo') || '').trim(),
      numeroSerie: String(dados.get('numeroSerie') || '').trim(),
      patrimonio: String(dados.get('patrimonio') || '').trim(),
      observacoes: String(dados.get('observacoes') || '').trim(),
      posicionado: false, criadoEm: new Date().toISOString(),
      criadoPor: (AuthUI.usuario && (AuthUI.usuario.name || AuthUI.usuario.username || AuthUI.usuario.email)) || State.perfilAtual
    };
    if (!State.adicionarEquipamento(equipamento)) {
      alert('Não foi possível salvar. Confira se o ID já existe neste ambiente.');
      return;
    }
    form.reset();
    this.abrirBusca();
    this.renderLista('');
    if (confirm('Equipamento cadastrado! Deseja posicioná-lo agora na planta interna?')) {
      this.fechar();
      EquipmentModule.reposicionar(id);
    } else {
      alert('O equipamento ficou salvo como “aguardando posicionamento”. Você poderá posicioná-lo depois.');
    }
  },

  abrir() {
    if (typeof UIShell !== 'undefined' && !UIShell.fecharPainel()) return;
    if (typeof EquipmentModule !== 'undefined') EquipmentModule.fechar();
    const overlay = document.getElementById('scanner-overlay');
    const ambiente = State.obterAmbienteAtual();
    if (!ambiente) {
      alert('Nenhum ambiente está selecionado. Importe ou cadastre um ambiente primeiro.');
      return;
    }
    const lista = document.getElementById('scanner-lista');
    const titulo = document.getElementById('scanner-ambiente');
    if (titulo) titulo.textContent = [ambiente.cliente, ambiente.unidade, ambiente.andar, ambiente.setor, ambiente.nome].filter(Boolean).join(' · ');
    if (overlay) overlay.hidden = false;
    document.body.classList.add('scanner-ativo');
    this.atualizarAbas();
    this.abrirBusca();
    this.renderLista('');
    const busca = document.getElementById('scanner-busca');
    const formCadastro = document.getElementById('scanner-cadastro-form');
    if (formCadastro && formCadastro.dataset.bound !== 'true') {
      formCadastro.addEventListener('submit', evento => this.cadastrar(evento));
      formCadastro.dataset.bound = 'true';
    }
    if (busca) {
      busca.value = '';
      busca.oninput = () => this.renderLista(busca.value);
      busca.focus();
    }
  },

  fechar() {
    const overlay = document.getElementById('scanner-overlay');
    if (overlay) overlay.hidden = true;
    document.body.classList.remove('scanner-ativo');
  },

  renderLista(filtro) {
    const lista = document.getElementById('scanner-lista');
    if (!lista) return;
    lista.replaceChildren();
    const termo = String(filtro || '').trim().toLocaleLowerCase('pt-BR');
    const encontrados = State.equipamentos.filter(eq => eq && eq.posicionado !== false &&
      [eq.nome, eq.id, eq.tipo, eq.setor].some(valor => String(valor || '').toLocaleLowerCase('pt-BR').includes(termo)));
    if (!encontrados.length) {
      const vazio = document.createElement('p');
      vazio.className = 'scanner-vazio';
      vazio.textContent = State.equipamentos.length
        ? 'Nenhum equipamento posicionado corresponde à busca.'
        : 'Ainda não existem equipamentos cadastrados neste ambiente.';
      lista.appendChild(vazio);
      return;
    }
    encontrados.forEach(eq => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'scanner-item';
      item.addEventListener('click', () => this.selecionar(eq.id));
      const nome = document.createElement('strong');
      nome.textContent = eq.nome || eq.id;
      const meta = document.createElement('span');
      meta.textContent = [eq.tipo || 'Equipamento', eq.setor || 'Setor não informado', 'ID: ' + eq.id].join(' · ');
      const acao = document.createElement('small');
      acao.textContent = String(eq.id) === String(State.destinoId) ? 'DESTINO SELECIONADO' : 'Toque para navegar';
      item.append(nome, meta, acao);
      lista.appendChild(item);
    });
  },

  selecionar(id) {
    const eq = State.equipamentos.find(item => String(item.id) === String(id) && item.posicionado !== false);
    if (!eq) return;
    State.destinoId = eq.id;
    State.sincronizarAmbienteAtual();
    this.fechar();
    if (typeof MapaExternoModule !== 'undefined') MapaExternoModule.mostrarInterno();
    MinimapModule.abrirModal();
    this.atualizarPainelDestino();
    if (typeof IndoorGraph !== 'undefined') {
      IndoorGraph.selecionarEquipamento(State.ambienteAtualId, eq.id);
    }
    MinimapModule.renderPequeno();
    MinimapModule.renderExpandido();
    if (!State.posicaoUsuario) {
      alert('Destino marcado. Para mostrar a orientação no mapa, toque em “Marcar minha posição no mapa” e indique onde você está na planta.');
    }
  },

  atualizarPainelDestino() {
    const eq = State.equipamentos.find(item => String(item.id) === String(State.destinoId));
    const painel = document.getElementById('navegacao-destino');
    const botao = document.querySelector('#navegacao-controles .acao-principal');
    if (painel) {
      if (!eq) painel.textContent = 'Escolha um equipamento para definir o destino.';
      else if (!State.posicaoUsuario) painel.textContent = 'Destino: ' + (eq.nome || eq.id) + ' · falta marcar sua posição.';
      else if (typeof IndoorGraph !== 'undefined' && IndoorGraph.temDestinoSelecionado()) {
        const rotaGrafo = IndoorGraph.obterRota();
        painel.textContent = 'Destino: ' + (eq.nome || eq.id) + ' · ' +
          (rotaGrafo
            ? 'rota pela rede: ' + rotaGrafo.horizontalDistance.toFixed(1) + ' m em trechos horizontais'
            : 'sem rota conectada na rede cadastrada');
      } else {
        const rota = typeof IndoorRouting !== 'undefined' ? IndoorRouting.calcularRota() : null;
        const distanciaRota = rota && rota.length > 1
          ? rota.reduce((total, ponto, indice) => indice
            ? total + Math.hypot(ponto.x - rota[indice - 1].x, ponto.z - rota[indice - 1].z) : 0, 0)
          : Math.hypot(Number(eq.x) - Number(State.posicaoUsuario.x), Number(eq.z) - Number(State.posicaoUsuario.z));
        painel.textContent = 'Destino: ' + (eq.nome || eq.id) + ' · ' +
          (rota ? 'rota estimada: ' : 'distância direta: ') + distanciaRota.toFixed(1) + ' m';
      }
    }
    if (botao) {
      botao.textContent = this.aguardandoPosicao ? 'Agora toque no ponto da planta onde você está' : (State.posicaoUsuario ? 'Atualizar minha posição' : 'Marcar minha posição');
      botao.classList.toggle('aguardando-posicao', this.aguardandoPosicao);
    }

    const status = document.getElementById('tracking-status');
    if (status && !this.aguardandoMarcoZero && !(typeof IndoorTracker !== 'undefined' && IndoorTracker.ativo)) {
      if (this.aguardandoPosicao) {
        status.textContent = 'Toque em qualquer ponto da planta para registrar sua posição.';
        status.dataset.active = 'false';
      } else if (!State.posicaoUsuario) {
        status.textContent = 'Sua posição ainda não foi definida.';
        status.dataset.active = 'false';
      } else if (!eq) {
        status.textContent = 'Posição registrada. Agora escolha um equipamento.';
        status.dataset.active = 'false';
      } else {
        status.textContent = 'Destino e posição definidos. Você já pode iniciar a orientação.';
        status.dataset.active = 'false';
      }
    }
    if (typeof IndoorGraph !== 'undefined') IndoorGraph.refresh();
  },

  marcarMinhaPosicao() {
    if (!State.obterAmbienteAtual()) return;
    this.aguardandoPosicao = true;
    if (typeof MapaExternoModule !== 'undefined') MapaExternoModule.mostrarInterno();
    MinimapModule.abrirModal();
    this.atualizarPainelDestino();
  },

  registrarPosicao(evento) {
    const canvas = document.getElementById('canvas-expandido');
    if (!canvas || evento.target !== canvas) return false;
    const rect = canvas.getBoundingClientRect();
    const px = (evento.clientX - rect.left) * (canvas.width / rect.width);
    const py = (evento.clientY - rect.top) * (canvas.height / rect.height);
    const escala = (typeof MapearModule !== 'undefined' && MapearModule.escalaPxPorMetro) || 22;
    const coordenada = { x: Number(((px - canvas.width / 2) / escala).toFixed(3)), z: Number(((py - canvas.height / 2) / escala).toFixed(3)) };
    if (this.aguardandoMarcoZero) {
      State.marcoZero = coordenada;
      State.posicaoUsuario = { ...coordenada };
      if (typeof IndoorTracker !== 'undefined') IndoorTracker.definirPosicaoManual(coordenada);
      this.aguardandoMarcoZero = false;
      State.sincronizarAmbienteAtual();
      MinimapModule.renderExpandido();
      MinimapModule.renderPequeno();
      this.atualizarPainelDestino();
      alert('Marco zero salvo. Gere novamente o QR Code e fixe a nova versão exatamente neste ponto do ambiente.');
      return true;
    }
    State.posicaoUsuario = {
      x: coordenada.x,
      z: coordenada.z
    };
    if (typeof IndoorTracker !== 'undefined') IndoorTracker.definirPosicaoManual(coordenada);
    this.aguardandoPosicao = false;
    State.sincronizarAmbienteAtual();
    MinimapModule.renderExpandido();
    MinimapModule.renderPequeno();
    this.atualizarPainelDestino();
    if (typeof IndoorGraph !== 'undefined') IndoorGraph.refresh();
    return true;
  },

  definirMarcoZero() {
    if (State.perfilAtual !== 'admin') {
      alert('Somente administrador local pode definir o marco zero.');
      return;
    }
    this.aguardandoMarcoZero = true;
    if (typeof MapaExternoModule !== 'undefined') MapaExternoModule.mostrarInterno();
    MinimapModule.abrirModal();
    const status = document.getElementById('tracking-status');
    if (status) status.textContent = 'Toque na planta exatamente onde o QR Code ficará fixado.';
  },

  limparDestino() {
    State.destinoId = null;
    State.sincronizarAmbienteAtual();
    MinimapModule.renderExpandido();
    MinimapModule.renderPequeno();
    this.atualizarPainelDestino();
  }
};

document.addEventListener('DOMContentLoaded', () => ScannerModule.atualizarPainelDestino());
