/**
 * Referências espaciais QR — pontos fixos conhecidos na planta.
 * A leitura confirma presença junto ao marcador e corrige a posição para
 * as coordenadas cadastradas. Não calcula distância nem pose 3D da câmera.
 */
const SpatialAnchors = {
  listar() {
    return (State.equipamentos || []).filter(eq =>
      eq && eq.referenciaEspacial === true &&
      eq.posicionado === true &&
      Number.isFinite(Number(eq.x)) && Number.isFinite(Number(eq.z))
    );
  },

  payloadQR(eq) {
    if (!eq || !eq.id || !State.ambienteAtualId) return '';
    return JSON.stringify({ type: 'smuploc-spatial-anchor', version: 1, environmentId: String(State.ambienteAtualId), anchorId: String(eq.id) });
  },

  async gerarQR(id) {
    if (State.perfilAtual !== 'admin') { alert('Somente administrador pode gerar QR de referência espacial.'); return; }
    const eq = this.listar().find(item => String(item.id) === String(id));
    const area = document.getElementById('spatial-anchor-qr');
    if (!eq || !area) return;
    area.hidden = false;
    area.replaceChildren();
    const title = document.createElement('strong'); title.textContent = 'QR de referência espacial';
    const description = document.createElement('p');
    description.textContent = 'Imprima e fixe este QR no equipamento cadastrado. A posição vem do cadastro local deste ambiente; o QR não transporta coordenadas editáveis.';
    const qr = document.createElement('div'); qr.id = 'spatial-anchor-qr-render';
    const code = document.createElement('code'); code.textContent = String(eq.id);
    area.append(title, description, qr, code);
    try {
      await DependencyLoader.load('qrcode');
      new QRCode(qr, { text: this.payloadQR(eq), width: 180, height: 180, colorDark: '#07192b', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
    } catch (error) {
      qr.textContent = error.message || 'Não foi possível carregar a biblioteca de QR Code.';
    }
  },

  definir(id) {
    const eq = State.equipamentos.find(item => String(item.id) === String(id));
    if (!eq) return;
    if (eq.posicionado !== true) {
      alert('Posicione o equipamento na planta antes de torná-lo uma referência espacial.');
      return;
    }
    if (eq.referenciaEspacial === true) {
      if (!confirm('Remover este equipamento da rede de referências espaciais?')) return;
      eq.referenciaEspacial = false;
      eq.referenciaDesde = null;
    } else {
      const ok = confirm(
        'Confirme que este equipamento está fixo e não muda de lugar.\\n\\n' +
        'A posição cadastrada na planta será usada como ponto de correção quando o QR for lido.'
      );
      if (!ok) return;
      eq.referenciaEspacial = true;
      eq.referenciaDesde = new Date().toISOString();
      eq.referenciaMetodo = 'qr-scan-snap';
    }
    State.salvarEquipamentos();
    if (typeof EquipmentModule !== 'undefined') EquipmentModule.render();
    this.atualizarStatus();
  },

  reconhecer(payload) {
    const reading = this.interpretarPayload(payload);
    if (!reading || !reading.id) return false;
    if (reading.environmentId && reading.environmentId !== String(State.ambienteAtualId || '')) return false;
    const eq = this.listar().find(item => String(item.id) === reading.id);
    if (!eq || eq.posicionado !== true || !Number.isFinite(Number(eq.x)) || !Number.isFinite(Number(eq.z))) return false;

    if (typeof IndoorTracker !== 'undefined') {
      if (!IndoorTracker.reiniciarNaReferencia({ ...eq, id: eq.id })) return false;
    } else {
      State.posicaoUsuario = { x: Number(eq.x), z: Number(eq.z) };
      State.sincronizarAmbienteAtual();
    }
    if (typeof MinimapModule !== 'undefined') {
      MinimapModule.renderExpandido();
      MinimapModule.renderPequeno();
    }
    if (typeof ScannerModule !== 'undefined') ScannerModule.atualizarPainelDestino();
    this.atualizarStatus('Referência reconhecida: ' + String(eq.nome || eq.id) + '. Posição corrigida para o ponto cadastrado (' + (reading.legacy ? 'QR compatível legado' : 'QR SMUPLOC') + ').');
    return true;
  },

  interpretarPayload(payload) {
    const raw = String(payload || '').trim();
    if (!raw || raw.length > 1000) return null;
    try {
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || Array.isArray(data)) return { id: raw, legacy: true };
      if (Object.prototype.hasOwnProperty.call(data, 'type')) {
        if (data.type !== 'smuploc-spatial-anchor' || data.version !== 1) return null;
        const id = String(data.anchorId || '').trim();
        const environmentId = String(data.environmentId || '').trim();
        return id && environmentId ? { id, environmentId, legacy: false } : null;
      }
      const id = String(data.id || data.tag || data.codigo || data.serial || '').trim();
      return id ? { id, legacy: true } : null;
    } catch (error) { return { id: raw, legacy: true }; }
  },

  extrairId(payload) {
    const reading = this.interpretarPayload(payload);
    return reading ? reading.id : '';
  },

  atualizarStatus(mensagem) {
    const status = document.getElementById('tracking-status');
    if (status && mensagem) status.textContent = mensagem;
    const total = this.listar().length;
    const label = document.getElementById('spatial-anchor-count');
    if (label) label.textContent = total + (total === 1 ? ' referência espacial ativa' : ' referências espaciais ativas');
  }
};
