/* SMUPLOC — organização de navegação, configurações e ajuda contextual.
   Não altera permissões nem a lógica dos módulos existentes. */
(() => {
  'use strict';

  function criarSecao(titulo, descricao, icone, elementos) {
    const secao = document.createElement('section');
    secao.className = 'smuploc-settings-section';
    secao.dataset.settingsSection = titulo.toLocaleLowerCase('pt-BR');
    const cabecalho = document.createElement('div');
    cabecalho.className = 'smuploc-settings-section-head';
    cabecalho.innerHTML = '<span class="smuploc-settings-section-icon" aria-hidden="true">' + icone + '</span>' +
      '<div><strong></strong><p></p></div>';
    cabecalho.querySelector('strong').textContent = titulo;
    cabecalho.querySelector('p').textContent = descricao;
    const corpo = document.createElement('div');
    corpo.className = 'smuploc-settings-section-body';
    elementos.filter(Boolean).forEach(elemento => corpo.appendChild(elemento));
    secao.append(cabecalho, corpo);
    return secao;
  }

  function organizarConfiguracoes() {
    const conteudo = document.getElementById('smuploc-config-conteudo');
    if (!conteudo || conteudo.dataset.experienciaAtualizada === 'true') return;
    const ambientes = document.getElementById('ambientes-acoes');
    const perfil = document.getElementById('perfil-acoes');
    const equipamentos = document.getElementById('painel-equipamentos');
    const btnEquipamentos = [...conteudo.children].find(el => el.matches('button') && /EquipmentModule\.abrir/.test(el.getAttribute('onclick') || ''));
    const grupoPlanta = conteudo.querySelector('.smuploc-config-grupo');
    const grupoAdmin = [...conteudo.querySelectorAll('.smuploc-config-grupo')].find(el => /Administração/.test(el.textContent));
    const intro = document.createElement('div');
    intro.className = 'smuploc-settings-intro';
    intro.innerHTML = '<strong>Encontre o que precisa</strong><p>As opções estão organizadas por atividade. Use a busca para localizar uma configuração pelo nome.</p>';
    const busca = document.createElement('label');
    busca.className = 'smuploc-settings-search';
    busca.innerHTML = '<span aria-hidden="true">⌕</span><input type="search" id="smuploc-settings-search" placeholder="Buscar: ambiente, planta, equipamento..." autocomplete="off" aria-label="Buscar nas configurações">';
    const secoes = [
      criarSecao('Ambientes e equipamentos', 'Cadastros, unidades, ativos e dados do ambiente atual.', '▦', [perfil, ambientes, equipamentos, btnEquipamentos]),
      criarSecao('Planta e orientação', 'Preparação da planta, posicionamento e ferramentas de localização.', '⌖', [grupoPlanta]),
      criarSecao('Administração', 'Ações administrativas e manutenção dos dados locais.', '⚙', [grupoAdmin])
    ];
    conteudo.replaceChildren(intro, busca, ...secoes);
    conteudo.dataset.experienciaAtualizada = 'true';

    const input = busca.querySelector('input');
    const vazio = document.createElement('div');
    vazio.className = 'smuploc-settings-empty';
    vazio.textContent = 'Nenhuma opção encontrada. Tente outro termo.';
    vazio.hidden = true;
    conteudo.appendChild(vazio);

    input.addEventListener('input', () => {
      const termo = input.value.trim().toLocaleLowerCase('pt-BR');
      let encontrados = 0;
      secoes.forEach(secao => {
        const bate = !termo || secao.textContent.toLocaleLowerCase('pt-BR').includes(termo);
        secao.hidden = !bate;
        if (bate) {
          encontrados++;
          if (termo) secao.querySelectorAll('details').forEach(d => { d.open = true; });
        }
      });
      vazio.hidden = encontrados > 0;
    });
  }

  function reposicionarAjuda() {
    const botao = document.getElementById('smuploc-guide-button');
    const painel = document.querySelector('.smuploc-config-painel');
    if (!botao || !painel) return;
    // A ajuda pertence às configurações. Nunca deve ser movida para o topo global.
    if (botao.parentElement !== painel) painel.insertBefore(botao, painel.firstChild);
    botao.dataset.globalHelp = 'false';
    botao.setAttribute('aria-label', 'Abrir central de ajuda');
    botao.title = 'Ajuda e orientação';
    botao.innerHTML = '<span aria-hidden="true">?</span>';
  }

  function melhorarRotulos() {
    const toggle = document.querySelector('.smuploc-config-toggle');
    if (toggle) {
      const label = toggle.querySelector('span:not(.smuploc-config-engrenagem):not(.smuploc-config-seta)');
      if (label) label.textContent = 'Configurações e ferramentas';
    }
    const busca = document.getElementById('scanner-busca');
    if (busca) busca.setAttribute('aria-label', 'Buscar equipamento por nome, tipo ou setor');
  }

  function iniciar() {
    organizarConfiguracoes();
    reposicionarAjuda();
    melhorarRotulos();
    const observer = new MutationObserver(() => reposicionarAjuda());
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar, { once: true });
  else iniciar();
})();
