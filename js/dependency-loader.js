/**
 * SMUPLOC DependencyLoader
 * Bibliotecas opcionais são carregadas sob demanda; nenhuma CDN bloqueia o boot.
 */
const DependencyLoader = (() => {
  const DEFINITIONS = {
    aframe: { src: "https://aframe.io/releases/1.4.0/aframe.min.js", test: () => !!window.AFRAME },
    mindar: { src: "https://cdn.jsdelivr.net/npm/mind-ar@1.2.2/dist/mindar-image-aframe.prod.js", test: () => !!(window.MINDAR && window.AFRAME) },
    jsqr: { src: "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js", test: () => typeof window.jsQR === "function" },
    qrcode: { src: "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js", test: () => typeof window.QRCode === "function" },
    pdfjs: { src: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js", test: () => !!window.pdfjsLib },
    leaflet: { src: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js", css: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css", test: () => !!window.L, crossOrigin: "anonymous" }
  };
  const pending = new Map();
  const DEFAULT_TIMEOUT = 15000;

  function load(name, timeout = DEFAULT_TIMEOUT) {
    const definition = DEFINITIONS[name];
    if (!definition) return Promise.reject(new Error("Dependência desconhecida: " + name));
    if (definition.test()) return Promise.resolve();
    if (pending.has(name)) return pending.get(name);

    const promise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const stylesheet = definition.css ? document.createElement("link") : null;
      let settled = false;
      const finish = (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        script.onload = null;
        script.onerror = null;
        if (error) {
          script.remove();
          reject(error);
        } else if (definition.test()) {
          resolve();
        } else {
          script.remove();
          reject(new Error("A biblioteca " + name + " foi baixada, mas não ficou disponível."));
        }
      };
      const timer = setTimeout(() => finish(new Error("Tempo esgotado ao carregar " + name + ".")), timeout);
      if (stylesheet) {
        stylesheet.rel = "stylesheet";
        stylesheet.href = definition.css;
        stylesheet.crossOrigin = "anonymous";
        stylesheet.onerror = () => finish(new Error("Não foi possível carregar os estilos de " + name + "."));
        document.head.appendChild(stylesheet);
      }
      script.src = definition.src;
      script.async = true;
      script.crossOrigin = definition.crossOrigin || "anonymous";
      script.onload = () => finish();
      script.onerror = () => finish(new Error("Não foi possível carregar " + name + ". Verifique a conexão e tente novamente."));
      document.head.appendChild(script);
    }).catch(error => {
      pending.delete(name);
      throw error;
    });
    pending.set(name, promise);
    return promise;
  }

  async function loadMany(names, timeout) {
    for (const name of names) await load(name, timeout);
  }

  return Object.freeze({ load, loadMany, available: name => !!DEFINITIONS[name] && DEFINITIONS[name].test() });
})();
