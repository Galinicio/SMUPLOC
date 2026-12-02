/**
 * CameraAccessModule — inicialização explícita da câmera AR e permissões de sensores.
 * A câmera é iniciada somente após uma ação do usuário; MindAR controla o stream.
 */
const CameraAccessModule = {
  scene: null,
  iniciado: false,
  iniciando: false,
  pronto: false,
  timerDiagnostico: null,

  init() {
    this.scene = document.querySelector('a-scene');
    if (!this.scene) return;
    this.scene.addEventListener('arReady', () => this.onReady());
    this.scene.addEventListener('arError', event => this.onError(event));
    this.scene.addEventListener('loaded', () => {
      if (this.scene.systems && this.scene.systems['mindar-image-system']) {
        this.scene.dataset.cameraSystem = 'ready';
      }
    });
    const start = document.getElementById('camera-access-start');
    const skip = document.getElementById('camera-access-skip');
    if (start) start.addEventListener('click', () => this.iniciar());
    if (skip) skip.addEventListener('click', () => this.continuarSemCamera());
  },

  mostrar() {
    const overlay = document.getElementById('camera-access-overlay');
    if (!overlay || this.pronto) return;
    const primeiraVez = this.lerPrimeiroAcesso();
    const title = document.getElementById('camera-access-title');
    const message = document.getElementById('camera-access-message');
    if (title) title.textContent = primeiraVez ? 'Prepare o acesso à câmera' : 'Ativar câmera do SMUPLOC';
    if (message) message.textContent = primeiraVez
      ? 'Para ler etiquetas QR e usar a visualização AR, o SMUPLOC precisa acessar a câmera. Ao continuar, o navegador poderá solicitar também os sensores de movimento para a orientação interna.'
      : 'Toque em ativar para iniciar a câmera. Se o navegador solicitar, permita o acesso para usar a leitura QR e a visualização AR.';
    overlay.hidden = false;
  },

  lerPrimeiroAcesso() {
    try { return localStorage.getItem('smuploc_camera_ready') !== '1'; }
    catch (_) { return true; }
  },

  async aguardarCena() {
    if (this.scene && this.scene.hasLoaded) return;
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('A cena AR demorou para carregar.')), 10000);
      this.scene.addEventListener('loaded', () => { clearTimeout(timeout); resolve(); }, { once: true });
    });
  },

  solicitarPermissoesSensores() {
    // iOS exige que requestPermission seja chamado diretamente em um gesto do usuário.
    const pedidos = [];
    try {
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        pedidos.push(Promise.resolve(DeviceMotionEvent.requestPermission()).then(status => ({ tipo: 'movimento', status })));
      }
    } catch (erro) { pedidos.push(Promise.reject(erro)); }
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        pedidos.push(Promise.resolve(DeviceOrientationEvent.requestPermission()).then(status => ({ tipo: 'orientação', status })));
      }
    } catch (erro) { pedidos.push(Promise.reject(erro)); }
    return pedidos;
  },

  async iniciar() {
    if (this.iniciando || this.pronto) return;
    const button = document.getElementById('camera-access-start');
    const status = document.getElementById('camera-access-status');
    this.iniciando = true;
    if (button) { button.disabled = true; button.textContent = 'Iniciando câmera…'; }
    if (status) status.textContent = 'Solicitando permissões ao navegador…';
    try {
      if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('A câmera exige HTTPS e suporte a getUserMedia neste navegador.');
      }

      // Dispara os pedidos de sensores ainda dentro do clique; são opcionais para a câmera/QR.
      const pedidosSensores = this.solicitarPermissoesSensores();
      if (status) status.textContent = 'Carregando mecanismo de câmera e realidade aumentada…';
      await DependencyLoader.loadMany(['aframe', 'mindar']);
      await this.aguardarCena();
      const system = this.scene.systems && this.scene.systems['mindar-image-system'];
      if (!system || typeof system.start !== 'function') {
        throw new Error('O mecanismo AR não foi carregado. Verifique a conexão e recarregue a página.');
      }

      // MindAR é o único responsável por abrir e manter o stream da câmera.
      await system.start();
      const resultados = await Promise.allSettled(pedidosSensores);
      const negadas = resultados.filter(item => item.status === 'fulfilled' && item.value.status !== 'granted');
      if (status) status.textContent = negadas.length
        ? 'Câmera iniciada. Sensores de orientação não liberados; a leitura QR continua disponível.'
        : 'Câmera iniciada. Aguardando imagem…';

      clearTimeout(this.timerDiagnostico);
      this.timerDiagnostico = setTimeout(() => {
        const video = this.scene && this.scene.querySelector('video');
        if (!this.pronto && (!video || video.readyState < 2 || !video.videoWidth)) {
          this.exibirErro('A câmera foi solicitada, mas o vídeo não iniciou. Confira a permissão da câmera no navegador e tente novamente.');
        }
      }, 12000);
    } catch (erro) {
      console.error('SMUPLOC: falha ao iniciar a câmera AR.', erro);
      this.exibirErro(erro && erro.message ? erro.message : 'Não foi possível iniciar a câmera.');
    } finally {
      this.iniciando = false;
      if (button) { button.disabled = false; button.textContent = 'Tentar novamente'; }
    }
  },

  onReady() {
    this.pronto = true;
    this.iniciado = true;
    clearTimeout(this.timerDiagnostico);
    const overlay = document.getElementById('camera-access-overlay');
    if (overlay) overlay.hidden = true;
    try { localStorage.setItem('smuploc_camera_ready', '1'); } catch (_) {}
  },

  onError(event) {
    const detail = event && event.detail;
    const message = detail && (detail.error || detail.message);
    this.exibirErro(message ? String(message) : 'O mecanismo AR encontrou um erro ao abrir a câmera.');
  },

  exibirErro(message) {
    const status = document.getElementById('camera-access-status');
    const overlay = document.getElementById('camera-access-overlay');
    if (status) status.textContent = message;
    if (overlay) overlay.hidden = false;
  },

  continuarSemCamera() {
    const overlay = document.getElementById('camera-access-overlay');
    if (overlay) overlay.hidden = true;
  }
};

document.addEventListener('DOMContentLoaded', () => CameraAccessModule.init());
