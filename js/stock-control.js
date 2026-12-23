/* Conferência de estoque por QR Code: leitura e comparação local, sem alterar cadastros. */
(() => {
  const state = { rows: [], headers: [], expected: [], expectedDuplicates: [], scans: [], fileName: "", stream: null, detector: null, canvas: null, context: null, useJsQr: false, active: false, lastCode: "", lastSeenAt: 0, lastDecodeAt: 0 };
  const el = id => document.getElementById(id);
  const clean = value => String(value ?? "").trim();
  const normalize = value => clean(value).toLocaleUpperCase("en").replace(/[^A-Z0-9]/g, "");
  const qrResolver = () => window.SmupQrResolver || null;
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[ch]));
  function identify(payload) {
    const raw = clean(payload);
    if (!raw) return "";
    const explicit = qrResolver()?.resolveObjectId(raw);
    if (explicit?.status === "explicit-id-obj") return String(explicit.idObj);
    try {
      const data = JSON.parse(raw);
      if (data && typeof data === "object" && !Array.isArray(data)) {
        const object = data.item || data.asset || data.equipment || data.device || data.sensor || data;
        for (const key of ["codigo","code","assetCode","patrimonio","tombamento","serial","serialNumber","mac","rom","uuid","id","tag","qrCode"]) {
          if (object[key] != null && clean(object[key])) return clean(object[key]);
        }
      }
    } catch (_) {}
    try {
      const url = new URL(raw);
      for (const key of ["codigo","code","id","serial","asset","tag","patrimonio"]) {
        const value = url.searchParams.get(key);
        if (value) return value;
      }
      const last = url.pathname.split("/").filter(Boolean).pop();
      if (last) return decodeURIComponent(last);
    } catch (_) {}
    return raw;
  }
  function parseCsv(text) {
    const rows = []; let row = [], value = "", quoted = false;
    for (let i=0; i<text.length; i++) {
      const ch = text[i], next = text[i+1];
      if (ch === '"' && quoted && next === '"') { value += '"'; i++; }
      else if (ch === '"') quoted = !quoted;
      else if ((ch === "," || ch === ";") && !quoted) { row.push(value); value = ""; }
      else if ((ch === "\n" || ch === "\r") && !quoted) {
        if (ch === "\r" && next === "\n") i++;
        row.push(value); if (row.some(cell => clean(cell))) rows.push(row);
        row = []; value = "";
      } else value += ch;
    }
    row.push(value); if (row.some(cell => clean(cell))) rows.push(row);
    return rows;
  }
  async function loadScript(src, globalName, message) {
    if (window[globalName]) return;
    await new Promise((resolve,reject) => {
      const script = document.createElement("script"); script.src = src;
      script.onload = resolve; script.onerror = () => reject(new Error(message));
      document.head.appendChild(script);
    });
  }
  async function importFile(file) {
    const name = file.name.toLowerCase();
    let rows;
    if (name.endsWith(".csv")) rows = parseCsv(await file.text());
    else {
      await loadScript("https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js", "XLSX", "Não foi possível carregar o leitor Excel. Salve o arquivo como CSV e tente novamente.");
      const book = window.XLSX.read(await file.arrayBuffer(), { type: "array", cellText: true, cellDates: false });
      const sheet = book.Sheets[book.SheetNames[0]];
      rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: "" });
    }
    if (!rows?.length) throw new Error("O arquivo está vazio ou não possui uma tabela reconhecível.");
    state.fileName = file.name; state.headers = rows[0].map((v,i) => clean(v) || "Coluna " + (i+1)); state.rows = rows.slice(1);
    const select = el("stock-column");
    select.innerHTML = state.headers.map((v,i) => '<option value="' + i + '">' + escapeHtml(v) + '</option>').join("");
    select.disabled = false;
    const suggested = state.headers.findIndex(v => /codigo|code|patrimonio|serial|identificador|etiqueta|qr|mac|rom|id/i.test(v));
    if (suggested >= 0) select.value = String(suggested);
    applyColumn();
  }
  function applyColumn() {
    const column = Number(el("stock-column").value);
    const values = state.rows.map(row => clean(row[column])).filter(Boolean);
    const counts = new Map();
    values.forEach(v => counts.set(normalize(v), (counts.get(normalize(v)) || 0) + 1));
    state.expectedDuplicates = [...counts].filter(([,n]) => n > 1).map(([key]) => values.find(v => normalize(v) === key));
    state.expected = [...new Map(values.map(v => [normalize(v),v])).values()];
    el("stock-file-status").textContent = state.fileName + " · " + state.expected.length + " item(ns) únicos na coluna selecionada.";
    render();
  }
  function render() {
    const expected = new Set(state.expected.map(normalize));
    const counts = new Map();
    state.scans.forEach(item => counts.set(item.key, (counts.get(item.key) || 0) + 1));
    const scanned = new Set(counts.keys());
    const missing = state.expected.filter(v => !scanned.has(normalize(v)));
    const extra = [...scanned].filter(key => !expected.has(key)).map(key => state.scans.find(item => item.key === key)?.identifier || key);
    const duplicates = [...state.expectedDuplicates.map(v => v + " (duplicado no arquivo)"),
      ...[...counts].filter(([,n]) => n > 1).map(([key,n]) => (state.scans.find(item => item.key === key)?.identifier || key) + " (" + n + " leituras)")];
    const matches = [...scanned].filter(key => expected.has(key)).length;
    el("stock-expected-count").textContent = state.expected.length;
    el("stock-scanned-count").textContent = scanned.size;
    el("stock-match-count").textContent = matches;
    el("stock-diff-count").textContent = missing.length + extra.length + duplicates.length;
    const list = (id, values) => { el(id).innerHTML = values.length ? values.map(v => "<li>" + escapeHtml(v) + "</li>").join("") : "<li>Nenhum.</li>"; };
    list("stock-missing", missing); list("stock-extra", extra); list("stock-duplicates", duplicates);
    el("stock-history").innerHTML = state.scans.length ? state.scans.map(item =>
      "<li><strong>" + escapeHtml(item.identifier) + "</strong> <small>· " + escapeHtml(new Date(item.at).toLocaleString("pt-BR")) +
      "</small><details><summary>Ver conteúdo completo do QR</summary><pre>" + escapeHtml(item.raw) + "</pre></details></li>").join("") : "<li>Nenhum item lido.</li>";
    el("stock-result-summary").textContent = state.expected.length
      ? "Arquivo: " + state.expected.length + " itens únicos · Lidos: " + scanned.size + " · Correspondências: " + matches +
        " · " + (missing.length + extra.length + duplicates.length ? "Existem divergências para revisar." : state.scans.length ? "Todos os itens conferem." : "Aguardando leituras.")
      : "Envie a planilha e leia os itens para começar.";
  }
  function addScan(payload) {
    const raw = clean(payload);
    if (qrResolver()?.isWifiPayload(raw)) {
      el("stock-scan-status").textContent = "Este QR contém configuração de rede Wi-Fi, não uma etiqueta de equipamento. O conteúdo não foi armazenado.";
      return;
    }
    const resolution = qrResolver()?.resolveObjectId(raw);
    const identifier = identify(raw), key = normalize(identifier);
    if (!raw || !identifier || raw.length > 2000 || !key) { el("stock-scan-status").textContent = "QR vazio, inválido ou maior que 2.000 caracteres."; return; }
    const previous = state.scans.some(item => item.key === key);
    const safeRaw = qrResolver()?.sanitizePayload(raw) || raw;
    state.scans.push({ raw: safeRaw, identifier, key, at: new Date().toISOString(),
      smupObjectId: resolution?.status === "explicit-id-obj" ? resolution.idObj : null });
    render();
    const idNote = resolution?.status === "explicit-id-obj"
      ? " Campo ID_OBJ explícito: " + resolution.idObj + ". A consulta à nuvem ainda depende de autorização institucional."
      : " Vínculo com objeto da nuvem não confirmado.";
    el("stock-scan-status").textContent = (previous ? "Item lido novamente: " : "QR lido: ") + identifier + "." + idNote;
    el("stock-manual-code").value = "";
  }
  async function loadQrLibrary() {
    await loadScript("https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js", "jsQR", "Não foi possível carregar o leitor QR alternativo. Use outro navegador ou cole o conteúdo manualmente.");
  }
  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("Câmera indisponível. Abra o site em HTTPS ou localhost, ou cole o QR manualmente.");
    state.useJsQr = !("BarcodeDetector" in window);
    if (!state.useJsQr) {
      try { state.useJsQr = !(await window.BarcodeDetector.getSupportedFormats()).includes("qr_code"); }
      catch (_) { state.useJsQr = true; }
    }
    if (state.useJsQr) await loadQrLibrary();
    else state.detector = new window.BarcodeDetector({ formats: ["qr_code"] });
    state.canvas = document.createElement("canvas");
    state.context = state.canvas.getContext("2d", { willReadFrequently: true });
    state.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
    const video = el("stock-video"); video.srcObject = state.stream; await video.play();
    el("stock-camera-placeholder").hidden = true; el("stock-camera-start").disabled = true; el("stock-camera-stop").disabled = false;
    state.active = true; scanFrame();
  }
  async function scanFrame() {
    if (!state.active) return;
    const video = el("stock-video");
    if (video.readyState >= 2) {
      try {
        const now = Date.now(); let raw = "";
        if (state.useJsQr) {
          if (now - state.lastDecodeAt >= 120 && video.videoWidth && video.videoHeight) {
            state.lastDecodeAt = now; const scale = Math.min(1, 900 / video.videoWidth);
            state.canvas.width = Math.round(video.videoWidth * scale); state.canvas.height = Math.round(video.videoHeight * scale);
            state.context.drawImage(video, 0, 0, state.canvas.width, state.canvas.height);
            const frame = state.context.getImageData(0, 0, state.canvas.width, state.canvas.height);
            raw = window.jsQR(frame.data, frame.width, frame.height, { inversionAttempts: "attemptBoth" })?.data || "";
          }
        } else { const codes = await state.detector.detect(video); raw = codes[0]?.rawValue || ""; }
        if (raw) {
          state.lastSeenAt = now;
          if (raw !== state.lastCode) { state.lastCode = raw; addScan(raw); }
        } else if (state.lastCode && now - state.lastSeenAt > 900) state.lastCode = "";
      } catch (error) { el("stock-scan-status").textContent = "Falha ao ler QR: " + error.message; }
    }
    if (state.active) requestAnimationFrame(scanFrame);
  }
  function stopCamera() {
    state.active = false;
    state.stream?.getTracks().forEach(track => track.stop()); state.stream = null;
    const video = el("stock-video"); if (video) video.srcObject = null;
    if (el("stock-camera-placeholder")) el("stock-camera-placeholder").hidden = false;
    if (el("stock-camera-start")) el("stock-camera-start").disabled = false;
    if (el("stock-camera-stop")) el("stock-camera-stop").disabled = true;
  }
  function exportCsv() {
    const expected = new Set(state.expected.map(normalize)), counts = new Map();
    state.scans.forEach(item => counts.set(item.key, (counts.get(item.key) || 0) + 1));
    const rows = [["status","identificador","quantidade_leituras","conteudo_qr"]];
    state.expected.forEach(v => rows.push([counts.has(normalize(v)) ? "conferido" : "nao_lido",v,counts.get(normalize(v)) || 0,""]));
    state.scans.filter(item => !expected.has(item.key)).forEach(item => rows.push(["fora_da_planilha",item.identifier,counts.get(item.key),item.raw]));
    state.expectedDuplicates.forEach(v => rows.push(["duplicado_no_arquivo",v,0,""]));
    [...counts].filter(([,n]) => n > 1).forEach(([key,n]) => { const item = state.scans.find(v => v.key === key); rows.push(["leitura_duplicada",item.identifier,n,item.raw]); });
    const csv = "\uFEFF" + rows.map(row => row.map(v => '"' + String(v).replace(/"/g,'""') + '"').join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
    const link = document.createElement("a"); link.href = url; link.download = "smuploc-conferencia-estoque.csv"; link.click(); setTimeout(() => URL.revokeObjectURL(url),1000);
  }
  function reset() {
    if (!window.confirm("Apagar o arquivo e todas as leituras desta conferência?")) return;
    stopCamera(); Object.assign(state,{rows:[],headers:[],expected:[],expectedDuplicates:[],scans:[],fileName:""});
    el("stock-file").value = ""; el("stock-column").innerHTML = '<option value="">Envie uma planilha primeiro</option>'; el("stock-column").disabled = true;
    el("stock-file-status").textContent = "Nenhum arquivo carregado."; el("stock-scan-status").textContent = "Aguardando leitura."; render();
  }
  document.addEventListener("DOMContentLoaded", () => {
    el("stock-file").addEventListener("change", async event => {
      const file = event.target.files?.[0]; if (!file) return;
      try { await importFile(file); } catch (error) { el("stock-file-status").textContent = error.message; }
      event.target.value = "";
    });
    el("stock-column").addEventListener("change",applyColumn);
    el("stock-camera-start").addEventListener("click",async()=>{try{await startCamera();}catch(error){stopCamera();el("stock-scan-status").textContent=error.message;}});
    el("stock-camera-stop").addEventListener("click",stopCamera);
    el("stock-manual-form").addEventListener("submit",event=>{event.preventDefault();addScan(el("stock-manual-code").value);});
    el("stock-export").addEventListener("click",exportCsv);
    el("stock-reset").addEventListener("click",reset);
    window.addEventListener("pagehide",stopCamera); render();
  });
})();
