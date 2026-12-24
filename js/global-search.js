(() => {
  const input = document.getElementById("global-search-input");
  const results = document.getElementById("global-search-results");
  if (!input || !results) return;

  const baseItems = [
    { title: "Operação", detail: "Página inicial e atalhos", terms: "início painel dashboard", view: "operacao" },
    { title: "Leitor QR Code", detail: "Identificar sensor ou equipamento", terms: "qr código câmera leitura scanner", href: "reader.html" },
    { title: "Conferência de sensores", detail: "Comparar etiquetas com planilha", terms: "inventário ds18b20 conferir auditoria", view: "inventario" },
    { title: "Chamados", detail: "Registros de atendimento do piloto (locais)", terms: "ordens manutenção atendimento pendente concluído", view: "tarefas" },
    { title: "Estoque", detail: "Conferência de itens por QR e planilha", terms: "inventário produtos equipamentos estoque", view: "estoque" },
    { title: "Equipamentos cadastrados", detail: "Cadastro local preservado durante a transição", terms: "equipamentos ativos sensores cadastro", view: "equipamentos" },
    { title: "Ambientes", detail: "Cadastros locais acessíveis pela pesquisa", terms: "salas setores prédios locais", view: "ambientes" },
    { title: "Mapa 2D legado", detail: "Editor antigo preservado enquanto a experiência AR é desenvolvida", terms: "mapa planta indoor localização", view: "mapa" },
    { title: "Exportar backup local", detail: "Baixar uma cópia dos dados deste navegador", terms: "backup exportar salvar cópia", action: () => (typeof rebootApp !== "undefined" ? rebootApp.exportBackup() : undefined) },
    { title: "Restaurar backup local", detail: "Importar uma cópia local já exportada", terms: "backup importar restaurar recuperar", action: () => document.getElementById("equipment-import-input")?.click() },
    { title: "Novo equipamento", detail: "Criar cadastro local", terms: "adicionar cadastrar equipamento", view: "equipamentos", action: () => (typeof rebootApp !== "undefined" ? rebootApp.openEquipmentForm() : undefined) },
    { title: "Novo ambiente", detail: "Criar cadastro local", terms: "adicionar cadastrar ambiente sala setor", view: "ambientes", action: () => (typeof rebootApp !== "undefined" ? rebootApp.openEnvironmentForm() : undefined) }
  ];

  const normalize = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
  let activeIndex = -1;
  let current = [];

  function dynamicItems() {
    if (typeof rebootApp === "undefined") return [];
    const state = rebootApp.state || {};
    const items = [];
    for (const item of state.equipment || []) {
      items.push({ title: item.name || item.id, detail: "Equipamento · " + (item.type || "cadastro local"), terms: [item.id, item.type, item.sector].join(" "), view: "equipamentos", action: () => { rebootApp.openView("equipamentos"); document.querySelector('[data-equipment-id="' + CSS.escape(String(item.id)) + '"]')?.click(); } });
    }
    for (const item of state.environments || []) {
      items.push({ title: item.name || item.id, detail: "Ambiente · " + [item.building, item.floor, item.sector].filter(Boolean).join(" · "), terms: [item.id, item.building, item.floor, item.sector].join(" "), view: "ambientes" });
    }
    for (const item of state.tasks || []) {
      items.push({ title: item.title || item.id, detail: "Chamado local · " + (item.location || "sem local"), terms: [item.id, item.location, item.assignee, item.priority].join(" "), view: "tarefas" });
    }
    return items;
  }

  function close() {
    results.hidden = true;
    input.setAttribute("aria-expanded", "false");
    activeIndex = -1;
  }

  function render() {
    const query = normalize(input.value.trim());
    results.replaceChildren();
    if (!query) { close(); return; }
    current = [...baseItems, ...dynamicItems()]
      .filter(item => normalize([item.title, item.detail, item.terms].join(" ")).includes(query))
      .slice(0, 12);
    if (!current.length) {
      const empty = document.createElement("p");
      empty.className = "global-search-empty";
      empty.textContent = "Nenhum resultado. Tente outro termo.";
      results.append(empty);
    } else {
      current.forEach((item, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "global-search-result";
        button.setAttribute("role", "option");
        button.setAttribute("aria-selected", String(index === activeIndex));
        const title = document.createElement("strong");
        title.textContent = item.title;
        const detail = document.createElement("small");
        detail.textContent = item.detail;
        button.append(title, detail);
        button.addEventListener("click", () => {
          close();
          input.value = "";
          if (item.href) { window.location.href = item.href; return; }
          if (item.view && typeof rebootApp !== "undefined") rebootApp.openView(item.view);
          if (item.action) item.action();
        });
        results.append(button);
      });
    }
    results.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }

  input.addEventListener("input", render);
  input.addEventListener("keydown", event => {
    if (event.key === "Escape") { close(); input.blur(); return; }
    if (results.hidden || !current.length) return;
    if (event.key === "ArrowDown") { event.preventDefault(); activeIndex = Math.min(current.length - 1, activeIndex + 1); render(); }
    if (event.key === "ArrowUp") { event.preventDefault(); activeIndex = Math.max(0, activeIndex - 1); render(); }
    if (event.key === "Enter" && activeIndex >= 0) { event.preventDefault(); results.querySelectorAll("button")[activeIndex]?.click(); }
  });
  document.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      input.focus();
      input.select();
    }
  });
  document.addEventListener("click", event => {
    if (!event.target.closest(".global-search")) close();
  });
})();
