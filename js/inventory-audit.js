/* Inventário temporário de sensores: comparação local, sem envio de dados. */
(() => {
  const state = { expected: [], scans: [], duplicates: [], expectedDuplicates: [], fileName: "", headers: [], rows: [], stream: null, detector: null, canvas: null, context: null, useJsQr: false, active: false, lastCode: "", lastSeenAt: 0, lastDecodeAt: 0 };
  const byId = id => document.getElementById(id);
  const normalize = value => String(value ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const display = value => String(value ?? "").trim();
  const escapeText = value => String(value).replace(/[&<>"']/g, ch => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[ch]));
  function extractId(payload) {
    const raw = display(payload);
    if (!raw) return "";
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const item = parsed.device || parsed.dispositivo || parsed.sensor || parsed;
        for (const key of ["mac","MAC","address","rom","id","uuid","serial","serialNumber","codigo","tag","deviceId"]) {
          if (item[key] != null && display(item[key])) return display(item[key]);
        }
      }
    } catch (_) {}
    try {
      const url = new URL(raw);
      const last = url.pathname.split("/").filter(Boolean).pop();
      if (last) return decodeURIComponent(last);
    } catch (_) {}
    return raw;
  }
  function unique(values) {
    const seen = new Set();
    return values.map(display).filter(value => { const key = normalize(value); if (!key || seen.has(key)) return false; seen.add(key); return true; });
  }
  function render() {
    const expected = new Set(state.expected.map(normalize));
    const scannedCounts = new Map();
    state.scans.forEach(item => scannedCounts.set(normalize(item.code), (scannedCounts.get(normalize(item.code)) || 0) + 1));
    const scanned = new Set(scannedCounts.keys());
    const missing = state.expected.filter(value => !scanned.has(normalize(value)));
    const extra = [...scanned].filter(value => !expected.has(value)).map(key => state.scans.find(item => normalize(item.code) === key)?.code || key);
    const duplicates = [...state.expectedDuplicates.map(value => value + " (duplicado na planilha)"), ...[...scannedCounts].filter(([,count]) => count > 1).map(([key,count]) => (state.scans.find(item => normalize(item.code) === key)?.code || key) + " (" + count + " leituras)")];
    const matches = [...scanned].filter(key => expected.has(key)).length;
    byId("inventory-expected-count").textContent = state.expected.length;
    byId("inventory-scanned-count").textContent = scanned.size;
    byId("inventory-match-count").textContent = matches;
    byId("inventory-diff-count").textContent = missing.length + extra.length + duplicates.length;
    const list = (id, values) => { byId(id).innerHTML = values.length ? values.map(value => "<li>" + escapeText(value) + "</li>").join("") : "<li>Nenhum.</li>"; };
    list("inventory-not-scanned", missing);
    list("inventory-not-listed", extra);
    list("inventory-duplicates", duplicates);
    byId("inventory-scan-history").innerHTML = state.scans.length ? state.scans.map((item,index) => "<li>" + escapeText(item.code) + " <small>· " + escapeText(new Date(item.at).toLocaleString("pt-BR")) + "</small></li>").join("") : "<li>Nenhum sensor lido.</li>";
    byId("inventory-result-summary").textContent = state.expected.length
      ? "Planilha: " + state.expected.length + " identificadores únicos. Caixas: " + scanned.size + " identificadores únicos. Correspondências: " + matches + ". " + (missing.length === 0 && extra.length === 0 && duplicates.length === 0 && state.scans.length ? "Todos os identificadores conferem." : "Revise as listas de divergências antes de liberar o estoque.")
      : "Importe a planilha e leia os sensores para comparar.";
  }
  function addScan(payload) {
    const code = extractId(payload);
    if (!code || code.length > 180 || !normalize(code)) { byId("inventory-scan-status").textContent = "Código vazio, inválido ou maior que 180 caracteres."; return; }
    const key = normalize(code);
    const previous = state.scans.find(item => normalize(item.code) === key);
    state.scans.push({ code, at: new Date().toISOString() });
    if (previous) state.duplicates.push(code);
    render();
    byId("inventory-scan-status").textContent = previous ? "Leitura repetida: " + code : "Sensor adicionado: " + code;
    byId("inventory-manual-code").value = "";
  }
  function parseCsv(text) {
    const firstLine = text.split(/\r?\n/,1)[0] || "";
    const delimiter = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ";" : ",";
    return text.split(/\r?\n/).filter(line => line.trim()).map(line => {
      const cells = []; let value = "", quoted = false;
      for (let i=0;i<line.length;i++) { const c=line[i]; if (c === '"' && line[i+1] === '"' && quoted) { value+='"'; i++; } else if (c === '"') quoted=!quoted; else if (c === delimiter && !quoted) { cells.push(value); value=""; } else value+=c; }
      cells.push(value); return cells;
    });
  }
  async function loadXlsx() {
    if (window.XLSX) return;
    await new Promise((resolve,reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
      script.onload = resolve; script.onerror = () => reject(new Error("Não foi possível carregar o leitor de Excel. Exporte a planilha como CSV ou tente novamente em uma rede autorizada."));
      document.head.appendChild(script);
    });
  }
  function setRows(rows) {
    if (!rows.length) throw new Error("A planilha está vazia.");
    state.headers = rows[0].map((value,index) => display(value) || "Coluna " + (index+1));
    state.rows = rows.slice(1);
    const select = byId("inventory-column");
    select.innerHTML = state.headers.map((header,index) => '<option value="' + index + '">' + escapeText(header) + "</option>").join("");
    select.disabled = false;
    const macColumn = state.headers.findIndex(header => /mac|rom|sensor|identificador|endereco|address/i.test(header));
    if (macColumn >= 0) select.value = String(macColumn);
    applyColumn();
  }
  function applyColumn() {
    const column = Number(byId("inventory-column").value);
    const values = state.rows.map(row => row[column]).filter(value => value != null && display(value));
    const counts = new Map();
    values.forEach(value => counts.set(normalize(value), (counts.get(normalize(value)) || 0) + 1));
    state.expectedDuplicates = [...counts].filter(([,count]) => count > 1).map(([key]) => values.find(value => normalize(value) === key));
    state.expected = unique(values);
    byId("inventory-file-status").textContent = state.fileName + " · " + state.expected.length + " identificador(es) únicos encontrados na coluna selecionada.";
    render();
  }
  async function importFile(file) {
    const name = file.name.toLowerCase();
    let rows;
    if (name.endsWith(".csv")) rows = parseCsv(await file.text());
    else {
      await loadXlsx();
      const workbook = window.XLSX.read(await file.arrayBuffer(), { type: "array", cellText: true, cellDates: false });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: "" });
    }
    state.fileName = file.name;
    setRows(rows);
  }
  async function loadJsQr() {
    if (window.jsQR) return;
    await new Promise((resolve,reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js";
      script.onload = resolve;
      script.onerror = () => reject(new Error("Não foi possível carregar o leitor QR alternativo. Confira a conexão ou use a digitação manual."));
      document.head.appendChild(script);
    });
  }
  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("Este navegador não oferece acesso à câmera. Use HTTPS ou localhost e a digitação manual.");
    state.useJsQr = !("BarcodeDetector" in window);
    if (!state.useJsQr) {
      try {
        const supported = await window.BarcodeDetector.getSupportedFormats();
        state.useJsQr = !supported.includes("qr_code");
      } catch (_) { state.useJsQr = true; }
    }
    if (state.useJsQr) await loadJsQr();
    else state.detector = new window.BarcodeDetector({ formats: ["qr_code"] });
    state.canvas = document.createElement("canvas");
    state.context = state.canvas.getContext("2d", { willReadFrequently: true });
    state.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
    const video = byId("inventory-video");
    video.srcObject = state.stream;
    await video.play();
    byId("inventory-camera-placeholder").hidden = true;
    state.active = true;
    byId("inventory-camera-start").disabled = true;
    byId("inventory-camera-stop").disabled = false;
    scanFrame();
  }
  async function scanFrame() {
    if (!state.active) return;
    const video = byId("inventory-video");
    if (video.readyState >= 2) {
      try {
        const now = Date.now();
        let code = "";
        if (state.useJsQr) {
          if (now - state.lastDecodeAt >= 120 && video.videoWidth && video.videoHeight) {
            state.lastDecodeAt = now;
            const scale = Math.min(1, 800 / video.videoWidth);
            state.canvas.width = Math.round(video.videoWidth * scale);
            state.canvas.height = Math.round(video.videoHeight * scale);
            state.context.drawImage(video, 0, 0, state.canvas.width, state.canvas.height);
            const frame = state.context.getImageData(0, 0, state.canvas.width, state.canvas.height);
            code = state.context && window.jsQR(frame.data, frame.width, frame.height, { inversionAttempts: "attemptBoth" })?.data || "";
          }
        } else {
          const codes = await state.detector.detect(video);
          code = codes.length ? display(codes[0].rawValue) : "";
        }
        if (code) {
          state.lastSeenAt = now;
          if (code !== state.lastCode) {
            state.lastCode = code;
            addScan(code);
          }
        } else if (state.lastCode && now - state.lastSeenAt > 900) {
          // Exige que o QR saia do enquadramento antes de aceitar a mesma etiqueta novamente.
          state.lastCode = "";
        }
      } catch (error) { byId("inventory-scan-status").textContent = "Falha ao analisar QR: " + error.message; }
    }
    if (state.active) requestAnimationFrame(scanFrame);
  }
  function stopCamera() {
    state.active = false;
    if (state.stream) state.stream.getTracks().forEach(track => track.stop());
    state.stream = null;
    byId("inventory-video").srcObject = null;
    byId("inventory-camera-placeholder").hidden = false;
    byId("inventory-camera-start").disabled = false;
    byId("inventory-camera-stop").disabled = true;
  }
  function exportReport() {
    const expected = new Set(state.expected.map(normalize));
    const scannedCounts = new Map();
    state.scans.forEach(item => scannedCounts.set(normalize(item.code),(scannedCounts.get(normalize(item.code))||0)+1));
    const lines = [["status","identificador","quantidade_leituras"]];
    state.expected.forEach(code => lines.push([scannedCounts.has(normalize(code)) ? "conferido" : "nao_lido",code,scannedCounts.get(normalize(code))||0]));
    state.scans.filter(item => !expected.has(normalize(item.code))).forEach(item => lines.push(["fora_da_planilha",item.code,scannedCounts.get(normalize(item.code))||0]));
    state.expectedDuplicates.forEach(code => lines.push(["duplicado_na_planilha",code,0]));
    [...scannedCounts].filter(([,count])=>count>1).forEach(([key,count])=>lines.push(["duplicado",state.scans.find(item=>normalize(item.code)===key)?.code||key,count]));
    const csv = "\uFEFF" + lines.map(row=>row.map(value=>'"'+String(value).replace(/"/g,'""')+'"').join(";")).join("\r\n");
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
    const link=document.createElement("a"); link.href=url; link.download="smuploc-conferencia-sensores.csv"; link.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function reset() {
    if (!window.confirm("Apagar a planilha e todas as leituras desta conferência?")) return;
    stopCamera(); state.expected=[]; state.scans=[]; state.duplicates=[]; state.expectedDuplicates=[]; state.fileName=""; state.headers=[]; state.rows=[];
    byId("inventory-file").value=""; byId("inventory-column").innerHTML='<option value="">Importe uma planilha primeiro</option>'; byId("inventory-column").disabled=true;
    byId("inventory-file-status").textContent="Nenhum arquivo importado."; byId("inventory-scan-status").textContent="Aguardando leitura."; render();
  }
  document.addEventListener("DOMContentLoaded", () => {
    byId("inventory-file").addEventListener("change", async event => {
      const file=event.target.files?.[0]; if (!file) return;
      try { await importFile(file); } catch(error) { byId("inventory-file-status").textContent=error.message; }
      event.target.value="";
    });
    byId("inventory-column").addEventListener("change",applyColumn);
    byId("inventory-camera-start").addEventListener("click",async()=>{try{await startCamera();}catch(error){stopCamera();byId("inventory-scan-status").textContent=error.message;}});
    byId("inventory-camera-stop").addEventListener("click",stopCamera);
    byId("inventory-manual-form").addEventListener("submit",event=>{event.preventDefault();addScan(byId("inventory-manual-code").value);});
    byId("inventory-export").addEventListener("click",exportReport);
    byId("inventory-reset").addEventListener("click",reset);
    window.addEventListener("pagehide",stopCamera);
    render();
  });
})();
