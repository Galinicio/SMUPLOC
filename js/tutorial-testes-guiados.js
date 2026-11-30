/**
 * Roteiro guiado de testes do SMUPLOC.
 * Cada etapa só é concluída após uma interação observada ou confirmação manual.
 * O roteiro não apaga dados, não envia comandos a sensores e não ativa sincronização remota.
 */
(() => {
  const CHAVE_PROGRESSO = 'smuploc.testesGuiados.v1';
  const etapas = [
    { id:'mapa-externo', titulo:'1. Conferir o mapa externo', instrucao:'Na área do mapa, clique em “Mapa externo”. Confira se o mapa geográfico aparece. Depois, avance quando a ação for reconhecida.', seletor:'[data-mapa-aba="externo"]', evento:'click' },
    { id:'mapa-interno', titulo:'2. Conferir a planta interna', instrucao:'Clique em “Planta interna”. Confira se a visualização interna aparece. A precisão depende de planta e dados cadastrados.', seletor:'[data-mapa-aba="interno"]', evento:'click' },
    { id:'configuracoes', titulo:'3. Abrir configurações', instrucao:'Clique no botão “Configurações”. O painel deve se expandir e mostrar os recursos de cadastro.', seletor:'.smuploc-config-toggle', evento:'click' },
    { id:'ambientes', titulo:'4. Abrir ambientes e compartilhamento', instrucao:'Clique em “Ambientes e compartilhamento” para conferir o ambiente ativo e as opções de cadastro/exportação.', seletor:'#ambientes-acoes > summary', evento:'click' },
    { id:'ambiente-ativo', titulo:'5. Conferir o ambiente selecionado', instrucao:'Confira o nome do ambiente selecionado. Se houver mais de um, escolha outro e volte ao ambiente de teste. Se existir apenas um, basta conferir e confirmar esta etapa.', seletor:'#ambiente-select', manual:true },
    { id:'fechar-mapa', titulo:'6. Fechar o painel do mapa', instrucao:'Feche o painel do ambiente pelo botão X. Você voltará à tela principal.', seletor:'#modal-planta .btn-fechar', evento:'click' },
    { id:'abrir-busca', titulo:'7. Abrir a busca de equipamentos', instrucao:'Clique em “ENCONTRAR EQUIPAMENTO”. A janela de busca deve aparecer.', seletor:'#btn-explorar', evento:'click' },
    { id:'pesquisar', titulo:'8. Pesquisar um equipamento', instrucao:'Digite um termo de teste no campo de busca, por exemplo “geladeira”. A lista deve reagir ao texto. A ausência de resultados pode significar que não há dados cadastrados neste ambiente.', seletor:'#scanner-busca', evento:'input' },
    { id:'fechar-busca', titulo:'9. Fechar a busca', instrucao:'Feche a janela de busca pelo X no cabeçalho. Você deve voltar à tela principal.', seletor:'#scanner-overlay .scanner-cabecalho-acoes button', evento:'click' },
    { id:'reabrir-mapa', titulo:'10. Reabrir o mapa', instrucao:'Toque no minimapa no canto inferior para abrir novamente o painel do ambiente.', seletor:'#mapa-container', evento:'click' },
    { id:'abrir-configuracoes', titulo:'11. Abrir configurações novamente', instrucao:'Expanda “Configurações” para acessar a operação de campo.', seletor:'.smuploc-config-toggle', evento:'click' },
    { id:'operacao-offline', titulo:'12. Abrir operação de campo', instrucao:'Dentro de “Ambientes e compartilhamento”, abra “Operação de campo · disponível offline”. Se o bloco não estiver disponível, registre a etapa como não testável.', seletor:'details.offline-ops > summary', evento:'click' },
    { id:'preencher-tarefa', titulo:'13. Preencher uma tarefa de teste', instrucao:'No campo “Identificação da tarefa”, digite: TESTE GUIADO - não é serviço real. Esta tarefa será salva somente neste navegador/dispositivo.', seletor:'#offline-task-title', evento:'input' },
    { id:'salvar-tarefa', titulo:'14. Salvar a tarefa local', instrucao:'Clique em “Salvar tarefa neste dispositivo”. Confira se a tarefa aparece na lista. Não use dados de pacientes ou informações reais.', seletor:'#offline-task-form', evento:'submit' },
    { id:'preparar-qr-offline', titulo:'15. Preparar câmera e QR para uso offline', instrucao:'Aguarde o botão ficar habilitado e clique em “Preparar câmera e QR offline”. O resultado informa quantas bibliotecas foram armazenadas. Falhas de CDN devem ser registradas, não ignoradas.', seletor:'#pwa-cache-externals-button', evento:'click' },
    { id:'instalar-pwa', titulo:'16. Instalar o aplicativo (se disponível)', instrucao:'No Chrome do celular, abra o menu ⋮ e procure “Instalar app” ou “Adicionar à tela inicial”. Se a opção não aparecer, marque a etapa como não testável neste navegador.', manual:true },
    { id:'teste-sem-internet', titulo:'17. Testar sem internet', instrucao:'No celular, ative o modo avião ou desligue Wi-Fi e dados móveis. Volte ao SMUPLOC e confira se a interface abre e se a tarefa local continua visível. Depois, reative a internet.', manual:true },
    { id:'teste-camera-qr', titulo:'18. Testar câmera e QR Code', instrucao:'Com internet ou com os recursos offline preparados, permita a câmera e tente ler um QR de teste. Confirme se o código é reconhecido. QR não é prova de identidade do usuário.', manual:true },
    { id:'teste-mobile', titulo:'19. Testar toque e rolagem no Redmi 15C', instrucao:'No Redmi 15C, toque nos controles, role os painéis, abra e feche janelas e teste a planta em orientação retrato. Observe cortes, botões pequenos ou áreas sem resposta.', manual:true }
  ];

  let indiceAtual = 0;
  let progresso = carregarProgresso();
  let botaoAbrir;
  let painel;
  let alvoAtual = null;

  function carregarProgresso() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE_PROGRESSO) || '{}');
      return salvo && typeof salvo === 'object' ? salvo : {};
    } catch (_) { return {}; }
  }

  function salvarProgresso() {
    try { localStorage.setItem(CHAVE_PROGRESSO, JSON.stringify(progresso)); } catch (_) {}
  }

  function criarBotao() {
    if (document.getElementById('smuploc-test-start')) return;
    botaoAbrir = document.createElement('button');
    botaoAbrir.id = 'smuploc-test-start';
    botaoAbrir.type = 'button';
    botaoAbrir.textContent = '▶ Roteiro de testes';
    botaoAbrir.title = 'Iniciar o tutorial de testes obrigatórios';
    botaoAbrir.addEventListener('click', iniciarRoteiro);
    const painelConfiguracoes = document.querySelector('.smuploc-config-painel');
    const botaoAjuda = document.getElementById('smuploc-guide-button');
    if (painelConfiguracoes) {
      if (botaoAjuda && botaoAjuda.parentElement === painelConfiguracoes) botaoAjuda.after(botaoAbrir);
      else painelConfiguracoes.appendChild(botaoAbrir);
    }
  }

  function criarPainel() {
    if (document.getElementById('smuploc-test-panel')) return;
    painel = document.createElement('aside');
    painel.id = 'smuploc-test-panel';
    painel.className = 'smuploc-test-panel';
    painel.hidden = true;
    painel.setAttribute('role', 'dialog');
    painel.setAttribute('aria-modal', 'false');
    painel.setAttribute('aria-labelledby', 'smuploc-test-title');
    painel.innerHTML = [
      '<div class="smuploc-test-topline"><span>SMUPLOC · MODO APRENDIZ</span><button type="button" id="smuploc-test-close" aria-label="Fechar roteiro">×</button></div>',
      '<div class="smuploc-test-progress"><span id="smuploc-test-progress-label">Etapa 1 de 19</span><span id="smuploc-test-progress-count">0 concluídas</span></div>',
      '<div class="smuploc-test-progress-track"><span id="smuploc-test-progress-bar"></span></div>',
      '<h2 id="smuploc-test-title"></h2><p id="smuploc-test-instruction"></p>',
      '<p class="smuploc-test-target" id="smuploc-test-target"></p>',
      '<p class="smuploc-test-feedback" id="smuploc-test-feedback" role="status" aria-live="polite"></p>',
      '<div class="smuploc-test-actions"><button type="button" id="smuploc-test-back">Voltar</button><button type="button" id="smuploc-test-confirm">Concluir etapa</button><button type="button" id="smuploc-test-block">Não consigo testar</button><button type="button" id="smuploc-test-next" disabled>Próxima</button></div>',
      '<button type="button" id="smuploc-test-report" hidden>Baixar relatório dos testes</button>',
      '<small>O roteiro não altera sensores nem envia dados à SMUP. As tarefas de teste ficam no armazenamento local.</small>'
    ].join('');
    document.body.appendChild(painel);
    painel.querySelector('#smuploc-test-close').addEventListener('click', fecharRoteiro);
    painel.querySelector('#smuploc-test-back').addEventListener('click', () => navegar(-1));
    painel.querySelector('#smuploc-test-next').addEventListener('click', () => navegar(1));
    painel.querySelector('#smuploc-test-confirm').addEventListener('click', () => concluirEtapa('concluido', 'Você confirmou que executou esta etapa.'));
    painel.querySelector('#smuploc-test-block').addEventListener('click', () => concluirEtapa('nao-testado', 'Etapa registrada como não testada. Ela aparecerá no relatório.'));
    painel.querySelector('#smuploc-test-report').addEventListener('click', baixarRelatorio);
  }

  function iniciarRoteiro() {
    criarPainel();
    indiceAtual = 0;
    painel.hidden = false;
    document.body.classList.add('smuploc-test-open');
    mostrarEtapa();
  }

  function removerDestaque() {
    if (alvoAtual) alvoAtual.classList.remove('smuploc-test-target-active');
    alvoAtual = null;
  }

  function mostrarEtapa() {
    removerDestaque();
    const etapa = etapas[indiceAtual];
    if (!etapa) return finalizarRoteiro();
    painel.querySelector('#smuploc-test-title').textContent = etapa.titulo;
    painel.querySelector('#smuploc-test-instruction').textContent = etapa.instrucao;
    painel.querySelector('#smuploc-test-target').textContent = etapa.seletor ? 'Onde clicar: ' + etapa.seletor : 'Ação manual: use o dispositivo e confirme ao terminar.';
    painel.querySelector('#smuploc-test-progress-label').textContent = 'Etapa ' + (indiceAtual + 1) + ' de ' + etapas.length;
    const concluidas = Object.values(progresso).filter(item => item.status === 'concluido').length;
    painel.querySelector('#smuploc-test-progress-count').textContent = concluidas + ' concluídas';
    painel.querySelector('#smuploc-test-progress-bar').style.width = (concluidas / etapas.length * 100) + '%';
    const status = progresso[etapa.id];
    painel.querySelector('#smuploc-test-feedback').textContent = status ? (status.status === 'concluido' ? '✓ Etapa concluída anteriormente.' : 'Etapa anteriormente registrada como não testada.') : '';
    painel.querySelector('#smuploc-test-confirm').hidden = !etapa.manual;
    painel.querySelector('#smuploc-test-block').hidden = false;
    painel.querySelector('#smuploc-test-next').disabled = !status;
    painel.querySelector('#smuploc-test-next').textContent = indiceAtual === etapas.length - 1 ? 'Finalizar' : 'Próxima';
    painel.querySelector('#smuploc-test-back').disabled = indiceAtual === 0;
    painel.querySelector('#smuploc-test-report').hidden = true;
    painel.querySelector('#smuploc-test-next').hidden = false;
    painel.querySelector('#smuploc-test-back').hidden = false;

    if (etapa.seletor) {
      const alvo = document.querySelector(etapa.seletor);
      if (alvo && alvo.getClientRects().length) {
        alvoAtual = alvo;
        alvo.classList.add('smuploc-test-target-active');
        alvo.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        if (etapa.manual) painel.querySelector('#smuploc-test-feedback').textContent = 'Confira este controle e depois clique em “Concluir etapa”.';
      } else {
        painel.querySelector('#smuploc-test-feedback').textContent = 'O controle ainda não está visível. Abra a área indicada ou registre como não testado se ela não existir nesta versão.';
      }
    }
  }

  function registrarAcaoDetectada(mensagem) {
    painel.querySelector('#smuploc-test-feedback').textContent = mensagem;
    painel.querySelector('#smuploc-test-confirm').hidden = false;
    painel.querySelector('#smuploc-test-next').disabled = true;
  }

  function concluirEtapa(status, mensagem) {
    const etapa = etapas[indiceAtual];
    progresso[etapa.id] = { status, updatedAt: new Date().toISOString() };
    salvarProgresso();
    painel.querySelector('#smuploc-test-feedback').textContent = mensagem;
    painel.querySelector('#smuploc-test-next').disabled = false;
    painel.querySelector('#smuploc-test-confirm').hidden = true;
    const concluidas = Object.values(progresso).filter(item => item.status === 'concluido').length;
    painel.querySelector('#smuploc-test-progress-count').textContent = concluidas + ' concluídas';
    painel.querySelector('#smuploc-test-progress-bar').style.width = (concluidas / etapas.length * 100) + '%';
    removerDestaque();
  }

  function navegar(direcao) {
    const proximo = indiceAtual + direcao;
    if (proximo < 0) return;
    if (proximo >= etapas.length) return finalizarRoteiro();
    indiceAtual = proximo;
    mostrarEtapa();
  }

  function finalizarRoteiro() {
    removerDestaque();
    painel.querySelector('#smuploc-test-title').textContent = 'Roteiro concluído';
    painel.querySelector('#smuploc-test-instruction').textContent = 'Você percorreu todas as etapas. Baixe o relatório para ver o que passou e o que ficou pendente.';
    painel.querySelector('#smuploc-test-target').textContent = '';
    painel.querySelector('#smuploc-test-feedback').textContent = '';
    painel.querySelector('#smuploc-test-next').hidden = true;
    painel.querySelector('#smuploc-test-confirm').hidden = true;
    painel.querySelector('#smuploc-test-block').hidden = true;
    painel.querySelector('#smuploc-test-back').hidden = true;
    painel.querySelector('#smuploc-test-report').hidden = false;
    painel.querySelector('#smuploc-test-progress-label').textContent = 'Todas as etapas visitadas';
  }

  function baixarRelatorio() {
    const relatorio = {
      aplicativo: 'SMUPLOC',
      tipo: 'Relatório do roteiro guiado de testes',
      geradoEm: new Date().toISOString(),
      navegador: navigator.userAgent,
      endereco: location.href,
      resumo: {
        total: etapas.length,
        concluidas: etapas.filter(etapa => progresso[etapa.id]?.status === 'concluido').length,
        naoTestadas: etapas.filter(etapa => progresso[etapa.id]?.status === 'nao-testado').length,
        pendentes: etapas.filter(etapa => !progresso[etapa.id]).length
      },
      etapas: etapas.map(etapa => ({
        id: etapa.id,
        titulo: etapa.titulo,
        status: progresso[etapa.id]?.status || 'pendente',
        atualizadoEm: progresso[etapa.id]?.updatedAt || null
      })),
      observacao: 'O relatório registra confirmações do usuário; não substitui testes automatizados nem comprovação técnica independente.'
    };
    const arquivo = new Blob([JSON.stringify(relatorio, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(arquivo);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'relatorio-testes-smuploc.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  function fecharRoteiro() {
    removerDestaque();
    if (painel) painel.hidden = true;
    document.body.classList.remove('smuploc-test-open');
    botaoAbrir?.focus();
  }

  function observarInteracoes() {
    document.addEventListener('click', evento => {
      const etapa = etapas[indiceAtual];
      if (!painel || painel.hidden || !etapa || etapa.manual || etapa.evento !== 'click') return;
      const clicado = evento.target.closest(etapa.seletor);
      if (clicado) registrarAcaoDetectada('Ação reconhecida. Confira o resultado visual e clique em “Concluir etapa”.');
    }, true);
    document.addEventListener('input', evento => {
      const etapa = etapas[indiceAtual];
      if (!painel || painel.hidden || !etapa || etapa.evento !== 'input') return;
      if (evento.target.matches(etapa.seletor) && String(evento.target.value || '').trim()) {
        registrarAcaoDetectada('Texto reconhecido. Confira o resultado na tela e clique em “Concluir etapa”.');
      }
    }, true);
    document.addEventListener('submit', evento => {
      const etapa = etapas[indiceAtual];
      if (!painel || painel.hidden || !etapa || etapa.evento !== 'submit') return;
      if (evento.target.matches(etapa.seletor)) {
        registrarAcaoDetectada('Envio reconhecido. Confira se a tarefa apareceu na lista e clique em “Concluir etapa”.');
      }
    }, true);
  }

  function observarMenu() {
    const observador = new MutationObserver(() => {
      if (document.querySelector('.smuploc-config-painel')) criarBotao();
    });
    observador.observe(document.documentElement, { childList: true, subtree: true });
    criarBotao();
  }

  function iniciar() {
    criarPainel();
    observarInteracoes();
    observarMenu();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();