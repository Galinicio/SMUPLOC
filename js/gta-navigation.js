/* Navegação principal inspirada no menu do GTA V, adaptada ao SMUPLOC. */
(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);

  function criarBotao(texto, acao, ativo = false) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.textContent = texto;
    botao.addEventListener('click', acao);
    if (ativo) botao.classList.add('ativa');
    return botao;
  }

  function iniciar() {
    const modal = $('#modal-planta');
    const layout = $('.smuploc-layout', modal);
    if (!modal || !layout || layout.dataset.gtaNavigation === 'true') return;

    const mapa = $('.smuploc-mapa-painel', layout);
    const navegacao = $('.smuploc-navegacao-painel', layout);
    const configuracoes = $('.smuploc-config-painel', layout);
    const mapaExterno = $('#mapa-externo', mapa);
    const plantaInterna = $('#mapa-interno-painel', mapa);
    const abasAntigas = $('.smuploc-mapa-abas', mapa);
    if (!mapa || !navegacao || !configuracoes || !mapaExterno || !plantaInterna) return;

    layout.dataset.gtaNavigation = 'true';
    abasAntigas?.remove();

    const shell = document.createElement('div');
    shell.className = 'smuploc-gta-shell';

    const topbar = document.createElement('nav');
    topbar.className = 'smuploc-gta-topbar';
    topbar.setAttribute('aria-label', 'Navegação principal');

    const contextbar = document.createElement('div');
    contextbar.className = 'smuploc-gta-contextbar';
    const contextInfo = document.createElement('div');
    contextInfo.className = 'smuploc-gta-context-info';
    const contextEyebrow = document.createElement('span');
    contextEyebrow.className = 'smuploc-gta-context-eyebrow';
    contextEyebrow.textContent = 'VOCÊ ESTÁ EM';
    const contextTrail = document.createElement('nav');
    contextTrail.className = 'smuploc-gta-breadcrumb';
    contextTrail.setAttribute('aria-label', 'Localização atual');
    const contextHome = criarBotao('Início', () => mostrar('mapa'));
    contextHome.className = 'smuploc-gta-home-link';
    contextHome.setAttribute('aria-label', 'Voltar ao início do SMUPLOC');
    const contextSeparator = document.createElement('span');
    contextSeparator.className = 'smuploc-gta-breadcrumb-separator';
    contextSeparator.textContent = '›';
    const contextCurrent = document.createElement('strong');
    contextCurrent.className = 'smuploc-gta-current-location';
    contextCurrent.setAttribute('aria-live', 'polite');
    const contextDescription = document.createElement('p');
    contextDescription.className = 'smuploc-gta-context-description';
    contextTrail.append(contextHome, contextSeparator, contextCurrent);
    contextInfo.append(contextEyebrow, contextTrail, contextDescription);
    const contextBack = criarBotao('← Voltar ao mapa', () => mostrar('mapa'));
    contextBack.className = 'smuploc-gta-back-home';
    const hostBadge = document.createElement('span');
    hostBadge.className = 'smuploc-gta-host-badge';
    hostBadge.textContent = location.hostname.endsWith('.onrender.com') || location.hostname === 'onrender.com'
      ? 'Hospedagem: Render' : 'Hospedagem: ambiente não identificado';
    hostBadge.title = 'Identificação baseada no domínio de hospedagem acessado';

    const deviceBadge = document.createElement('span');
    deviceBadge.className = 'smuploc-gta-device-badge';
    deviceBadge.setAttribute('role', 'status');
    deviceBadge.setAttribute('aria-live', 'polite');
    contextbar.append(contextInfo, hostBadge, deviceBadge, contextBack);

    function atualizarPerfilDeTela() {
      const largura = Math.max(document.documentElement.clientWidth, window.innerWidth || 0);
      const perfil = largura <= 600 ? 'Celular' :
        largura <= 900 ? 'Tablet' :
        largura <= 1366 ? 'Notebook' : 'Desktop';
      deviceBadge.textContent = 'Acesso: ' + perfil + ' · ' + largura + ' px';
      modal.dataset.smuplocDeviceProfile = perfil.toLowerCase();
      modal.dataset.smuplocViewportWidth = String(largura);
    }
    atualizarPerfilDeTela();
    window.addEventListener('resize', atualizarPerfilDeTela, { passive: true });

    const workspace = document.createElement('div');
    workspace.className = 'smuploc-gta-workspace';
    const sidebar = document.createElement('aside');
    sidebar.className = 'smuploc-gta-sidebar';
    sidebar.setAttribute('aria-label', 'Opções da seção');
    const main = document.createElement('main');
    main.className = 'smuploc-gta-main';

    const sections = {};
    const labels = [
      ['mapa', 'MAPA'],
      ['planta', 'PLANTA BAIXA'],
      ['config', 'CONFIGURAÇÕES'],
      ['ajuda', 'AJUDA']
    ];
    const sectionMeta = {
      mapa: { title: 'Mapa externo', description: 'Encontre locais, consulte unidades e organize marcações.' },
      planta: { title: 'Planta baixa', description: 'Consulte ambientes internos, posições e equipamentos.' },
      config: { title: 'Configurações', description: 'Gerencie ambientes, equipamentos e ferramentas do sistema.' },
      ajuda: { title: 'Central de ajuda', description: 'Consulte orientações e entenda como usar o SMUPLOC.' }
    };

    const mapSection = document.createElement('section');
    mapSection.className = 'smuploc-gta-section';
    mapSection.dataset.gtaSection = 'mapa';
    const mapTitle = document.createElement('div');
    mapTitle.className = 'smuploc-gta-section-title';
    mapTitle.innerHTML = '<div><span>SMUPLOC / EXTERNO</span><h2>Mapa</h2><p>Localize unidades, consulte pontos e marque referências.</p></div>';
    mapSection.append(mapTitle, mapaExterno);
    sections.mapa = mapSection;

    const plantSection = document.createElement('section');
    plantSection.className = 'smuploc-gta-section';
    plantSection.dataset.gtaSection = 'planta';
    const plantTitle = document.createElement('div');
    plantTitle.className = 'smuploc-gta-section-title';
    plantTitle.innerHTML = '<div><span>SMUPLOC / INTERNO</span><h2>Planta baixa</h2><p>Navegue pelos ambientes e consulte os equipamentos posicionados.</p></div>';
    plantSection.append(plantTitle, plantaInterna, navegacao);
    sections.planta = plantSection;

    const configSection = document.createElement('section');
    configSection.className = 'smuploc-gta-section';
    configSection.dataset.gtaSection = 'config';
    const configTitle = document.createElement('div');
    configTitle.className = 'smuploc-gta-section-title';
    configTitle.innerHTML = '<div><span>SMUPLOC / SISTEMA</span><h2>Configurações</h2><p>Organização dos ambientes, equipamentos e ferramentas.</p></div>';
    configSection.append(configTitle, configuracoes);
    sections.config = configSection;

    const helpSection = document.createElement('section');
    helpSection.className = 'smuploc-gta-section smuploc-gta-help';
    helpSection.dataset.gtaSection = 'ajuda';
    helpSection.innerHTML = '<div class="smuploc-gta-section-title"><div><span>SMUPLOC / SUPORTE</span><h2>Central de ajuda</h2><p>Consulte o guia para entender as telas e os procedimentos do sistema.</p></div></div><article class="smuploc-gta-help-card"><strong>Precisa de orientação?</strong><p>Abra o guia completo do SMUPLOC para consultar os recursos, fluxos e solução de problemas.</p><button type="button" class="smuploc-gta-primary" data-open-help>Abrir central de ajuda</button></article>';
    sections.ajuda = helpSection;

    labels.forEach(([id, label]) => {
      const button = criarBotao(label, () => mostrar(id), id === 'mapa');
      button.dataset.gtaTab = id;
      topbar.appendChild(button);
    });

    function montarSidebar(id) {
      sidebar.replaceChildren();
      const heading = document.createElement('div');
      heading.className = 'smuploc-gta-sidebar-heading';
      heading.textContent = id === 'mapa' ? 'MAPA E MARCAÇÕES' :
        id === 'planta' ? 'ORIENTAÇÃO INTERNA' :
        id === 'config' ? 'AJUSTES DO SISTEMA' : 'SUPORTE';
      sidebar.appendChild(heading);

      if (id === 'mapa') {
        sidebar.append(
          criarBotao('Minha localização', () => MapaExternoModule.localizar()),
          criarBotao('Marcar minha casa', () => MapaExternoModule.marcarCasa()),
          criarBotao('＋ Adicionar ponto', () => MapaExternoModule.alternarModoPonto()),
          criarBotao('Limpar / sair da marcação', () => MapaExternoModule.alternarModoPonto())
        );
      } else if (id === 'planta') {
        sidebar.append(
          criarBotao('Encontrar equipamento', () => ScannerModule.abrir()),
          criarBotao('Gerenciar equipamentos', () => EquipmentModule.abrir()),
          criarBotao('Marcar onde estou', () => {
            const b = [...navegacao.querySelectorAll('button')].find(x => /Marcar onde estou/i.test(x.textContent));
            b?.click();
          }),
          criarBotao('Ferramentas de mapeamento', () => {
            mostrar('config');
            const toggle = $('.smuploc-config-toggle');
            if (toggle && $('#smuploc-config-conteudo')?.hidden) toggle.click();
          })
        );
      } else if (id === 'config') {
        sidebar.append(
          criarBotao('Ambientes e equipamentos', () => {
            const target = $('#ambientes-acoes');
            target?.scrollIntoView({behavior:'smooth',block:'center'});
          }),
          criarBotao('Planta e orientação', () => {
            const target = $('.smuploc-config-grupo');
            if (target) { target.open = true; target.scrollIntoView({behavior:'smooth',block:'center'}); }
          }),
          criarBotao('Administração', () => {
            const target = [...configuracoes.querySelectorAll('details')].find(x => /Administração/i.test(x.textContent));
            if (target) { target.open = true; target.scrollIntoView({behavior:'smooth',block:'center'}); }
          }),
          criarBotao('Encerrar sessão', () => {
            if (window.AuthUI) AuthUI.sair();
          })
        );
      } else {
        sidebar.append(criarBotao('Abrir guia completo', abrirAjuda));
      }
    }

    function mostrar(id) {
      Object.entries(sections).forEach(([key, section]) => {
        section.hidden = key !== id;
      });
      topbar.querySelectorAll('[data-gta-tab]').forEach(button => {
        const active = button.dataset.gtaTab === id;
        button.classList.toggle('ativa', active);
        if (active) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
      });
      const meta = sectionMeta[id] || sectionMeta.mapa;
      contextCurrent.textContent = meta.title;
      contextDescription.textContent = meta.description;
      contextBack.hidden = id === 'mapa';
      contextbar.dataset.section = id;
      modal.dataset.gtaActiveSection = id;
      main.scrollTop = 0;
      document.title = meta.title + ' | SMUPLOC';
      montarSidebar(id);
      if (id === 'mapa') {
        MapaExternoModule.iniciar();
        setTimeout(() => MapaExternoModule.mostrar(), 0);
      }
      if (id === 'planta') {
        MapaExternoModule.mostrarInterno();
      }
    }

    function abrirAjuda() {
      const trigger = $('#smuploc-guide-button');
      if (trigger) trigger.click();
    }

    helpSection.querySelector('[data-open-help]').addEventListener('click', abrirAjuda);
    main.append(sections.mapa, sections.planta, sections.config, sections.ajuda);
    workspace.append(sidebar, main);
    shell.append(topbar, contextbar, workspace);
    layout.replaceChildren(shell);
    mostrar('mapa');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(iniciar), {once:true});
  } else {
    requestAnimationFrame(iniciar);
  }
})();
