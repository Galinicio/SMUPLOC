(() => {
  const config = window.SMUPLOC_READER_CONFIG || {};
  const apiBase = String(config.apiBaseUrl || '').replace(/\/+$/, '');
  const $ = id => document.getElementById(id);
  const loginPanel = $('login-panel');
  const scannerPanel = $('scanner-panel');
  const loginMessage = $('login-message');
  const cameraMessage = $('camera-message');
  const video = $('camera-video');
  const placeholder = $('camera-placeholder');
  let stream = null;
  let scanFrame = 0;
  let detector = null;
  let scanning = false;
  let lastPayload = '';
  let objects = [];

  function message(element, text, state = '') {
    element.textContent = text;
    element.dataset.state = state;
  }

  async function api(path, options = {}) {
    if (!apiBase) throw new Error('O endereço do backend ainda não foi configurado. A câmera e a consulta real ficam aguardando a publicação da API.');
    const response = await fetch(apiBase + path, {
      ...options,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401) showLogin('Sua sessão terminou. Entre novamente com a conta SMUP.', true);
      throw new Error(data.error || 'Não foi possível concluir a consulta.');
    }
    return data;
  }

  function showLogin(text = '', error = false) {
    stopCamera();
    scannerPanel.hidden = true;
    loginPanel.hidden = false;
    $('password').value = '';
    message(loginMessage, text, error ? 'error' : '');
  }

  function showScanner() {
    loginPanel.hidden = true;
    scannerPanel.hidden = false;
    message(loginMessage, '');
  }

  function renderObjects() {
    const wrap = $('object-picker-wrap');
    const select = $('object-picker');
    select.replaceChildren();
    for (const item of objects) {
      const option = document.createElement('option');
      option.value = String(item.ID_OBJ);
      option.textContent = item.NAME_OBJ || ('Objeto ' + item.ID_OBJ);
      select.append(option);
    }
    wrap.hidden = objects.length < 2;
    if (objects.length === 1) select.value = String(objects[0].ID_OBJ);
    $('session-summary').textContent = 'Conta SMUP autenticada · ' + objects.length + ' objeto(s) retornado(s) pela sua conta.';
  }

  async function loadObjects() {
    const result = await api('/api/smup/objects');
    objects = Array.isArray(result.items) ? result.items : [];
    renderObjects();
    if (!objects.length) {
      $('sensor-results').innerHTML = '<div class="empty-result">Sua conta autenticou, mas a SMUP não retornou objetos para ela.</div>';
    }
  }

  function renderSensors(result) {
    const host = $('sensor-results');
    host.replaceChildren();
    if (!Array.isArray(result.sensors) || !result.sensors.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-result';
      empty.textContent = 'A consulta foi aceita, mas nenhum sensor foi retornado para este objeto.';
      host.append(empty);
      return;
    }
    for (const sensor of result.sensors) {
      const card = document.createElement('article');
      card.className = 'sensor-card';
      const top = document.createElement('div');
      top.className = 'sensor-card-top';
      const title = document.createElement('h3');
      title.textContent = sensor.description || sensor.symbol || 'Sensor';
      const status = document.createElement('span');
      const onlineValue = String(sensor.isOnline).toLowerCase();
      const online = sensor.isOnline === true || sensor.isOnline === 1 || ['true', '1', 'online'].includes(onlineValue);
      const offline = sensor.isOnline === false || sensor.isOnline === 0 || ['false', '0', 'offline'].includes(onlineValue);
      status.className = 'status ' + (online ? 'online' : (offline ? 'offline' : ''));
      status.textContent = online ? 'ONLINE' : (offline ? 'OFFLINE' : 'STATUS INDEFINIDO');
      top.append(title, status);
      const value = document.createElement('p');
      value.className = 'sensor-value';
      value.textContent = sensor.current === null || sensor.current === undefined || sensor.current === ''
        ? 'Sem leitura atual' : String(sensor.current);
      const meta = document.createElement('p');
      meta.className = 'sensor-meta';
      meta.textContent = sensor.lastAtt ? 'Última atualização: ' + String(sensor.lastAtt) : 'Horário da última leitura não informado';
      card.append(top, value, meta);
      host.append(card);
    }
  }

  async function processPayload(payload) {
    const resolved = window.SmupQrResolver.resolveObjectId(payload);
    if (resolved.status !== 'explicit-id-obj') {
      message(cameraMessage, resolved.status === 'invalid-id'
        ? 'O QR possui ID_OBJ inválido.'
        : (window.SmupQrResolver.isWifiPayload(payload)
          ? 'Este QR Code é de rede Wi-Fi, não identifica um equipamento SMUP.'
          : 'Este QR Code não contém o campo ID_OBJ explícito. Não faremos associação por aproximação.'), 'error');
      return;
    }
    if (!objects.some(item => Number(item.ID_OBJ) === resolved.idObj)) {
      message(cameraMessage, 'O ID_OBJ lido não aparece na lista autorizada da sua conta SMUP.', 'error');
      return;
    }
    message(cameraMessage, 'QR reconhecido. Consultando os dados atuais na nuvem SMUP…');
    try {
      const result = await api('/api/smup/objects/' + encodeURIComponent(resolved.idObj) + '/data');
      renderSensors(result);
      message(cameraMessage, 'Consulta concluída. Dados recebidos da nuvem SMUP em modo somente leitura.', 'success');
    } catch (error) {
      message(cameraMessage, error.message, 'error');
    }
  }

  async function startCamera() {
    if (scanning) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      message(cameraMessage, 'A câmera exige HTTPS e permissão do navegador. Você ainda pode colar o conteúdo do QR Code.', 'error');
      return;
    }
    if (!('BarcodeDetector' in window)) {
      message(cameraMessage, 'Este navegador não oferece leitura QR nativa. Use Chrome/Android compatível ou cole o conteúdo do QR Code abaixo.', 'error');
      return;
    }
    try {
      detector = new BarcodeDetector({ formats: ['qr_code'] });
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      video.srcObject = stream;
      await video.play();
      placeholder.hidden = true;
      scanning = true;
      $('camera-start').disabled = true;
      $('camera-stop').disabled = false;
      message(cameraMessage, 'Câmera ativa. Aponte para o QR Code do equipamento.');
      scanLoop();
    } catch (error) {
      stopCamera();
      message(cameraMessage, error.name === 'NotAllowedError'
        ? 'A permissão da câmera foi negada. Libere a câmera nas configurações do navegador.'
        : 'Não foi possível abrir a câmera. Verifique HTTPS e a permissão do navegador.', 'error');
    }
  }

  async function scanLoop() {
    if (!scanning || !detector || video.readyState < 2) {
      if (scanning) scanFrame = requestAnimationFrame(scanLoop);
      return;
    }
    try {
      const codes = await detector.detect(video);
      if (codes.length && codes[0].rawValue && codes[0].rawValue !== lastPayload) {
        lastPayload = codes[0].rawValue;
        stopCamera();
        await processPayload(lastPayload);
        return;
      }
    } catch (_) {}
    if (scanning) scanFrame = requestAnimationFrame(scanLoop);
  }

  function stopCamera() {
    scanning = false;
    if (scanFrame) cancelAnimationFrame(scanFrame);
    scanFrame = 0;
    if (stream) for (const track of stream.getTracks()) track.stop();
    stream = null;
    video.srcObject = null;
    $('camera-start').disabled = false;
    $('camera-stop').disabled = true;
    placeholder.hidden = false;
  }

  $('login-form').addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('login-button');
    button.disabled = true;
    button.textContent = 'Autenticando…';
    message(loginMessage, 'Validando sua conta na nuvem SMUP…');
    try {
      const result = await api('/api/smup/session', {
        method: 'POST',
        body: JSON.stringify({ username: $('username').value, password: $('password').value })
      });
      $('password').value = '';
      showScanner();
      await loadObjects();
      message(cameraMessage, 'Login aceito. Sua conta retornou ' + result.objectCount + ' objeto(s).', 'success');
    } catch (error) {
      $('password').value = '';
      message(loginMessage, error.message, 'error');
    } finally {
      button.disabled = false;
      button.textContent = 'Entrar';
    }
  });

  $('logout-button').addEventListener('click', async () => {
    try { await api('/api/smup/session', { method: 'DELETE' }); } catch (_) {}
    objects = [];
    $('sensor-results').replaceChildren();
    showLogin('Sessão encerrada.');
  });
  $('camera-start').addEventListener('click', startCamera);
  $('camera-stop').addEventListener('click', stopCamera);
  $('manual-form').addEventListener('submit', async event => {
    event.preventDefault();
    lastPayload = $('qr-payload').value.trim();
    await processPayload(lastPayload);
  });
  $('object-picker').addEventListener('change', async () => {
    const id = Number($('object-picker').value);
    if (!id) return;
    message(cameraMessage, 'Consultando objeto selecionado…');
    try { renderSensors(await api('/api/smup/objects/' + encodeURIComponent(id) + '/data')); }
    catch (error) { message(cameraMessage, error.message, 'error'); }
  });

  async function restoreSession() {
    if (!apiBase) {
      message(loginMessage, 'Backend ainda não publicado/configurado. Esta tela já está preparada, mas não envia credenciais a nenhum endereço.', 'error');
      $('login-button').disabled = true;
      return;
    }
    try {
      await api('/api/smup/session');
      showScanner();
      await loadObjects();
      message(cameraMessage, 'Sessão institucional restaurada neste navegador.', 'success');
    } catch (_) {
      showLogin();
    }
  }
  restoreSession();
  window.addEventListener('pagehide', stopCamera);
})();
