/**
 * Guia interativo do SMUPLOC.
 * Explica os fluxos disponíveis sem executar ou alterar funções do sistema.
 */
(() => {
  const topicos = [
    { id: 'visao-geral', titulo: '1. O que é o SMUPLOC', texto: `
      <p>O SMUPLOC é uma interface de localização e consulta de equipamentos em ambientes internos. A proposta é reunir identificação por QR Code, ficha digital do ativo, visualização de mapas e orientação dentro do ambiente.</p>
      <ul><li><strong>Identificar:</strong> reconhecer a etiqueta QR e abrir a ficha do equipamento.</li><li><strong>Consultar:</strong> navegar pelas informações, monitoramento, gráficos, notificações e calibração disponíveis.</li><li><strong>Localizar:</strong> encontrar um equipamento e visualizar sua posição na planta.</li><li><strong>Orientar:</strong> definir um destino e usar os recursos de orientação interna disponíveis.</li></ul>
      <p>O sistema está em desenvolvimento. Algumas telas já são interativas, enquanto integrações e dados operacionais dependem de serviços e cadastros reais.</p>` },
    { id: 'acesso', titulo: '2. Acesso e perfis', texto: `
      <p>O SMUPLOC não terá login avulso por usuário e senha. O acesso real começará pelo aplicativo da SMUP ou pelo bot oficial, e o backend validará a identidade e as permissões conforme o contrato da integração.</p>
      <ul><li><strong>Administrador:</strong> gerencia configurações, ambientes, equipamentos e ferramentas administrativas.</li><li><strong>Técnico:</strong> utiliza os recursos operacionais liberados para sua função.</li><li><strong>Cliente:</strong> consulta as informações e recursos permitidos.</li></ul>
      <p><strong>Demonstração sem login:</strong> enquanto a integração oficial não estiver configurada, permite conhecer a interface sem autenticação real. Os dados ficam apenas neste navegador; não use informações reais ou confidenciais nem operações oficiais.</p>
      <p>O fluxo de autenticação de usuários SMUP pelo aplicativo ou bot oficial depende do contrato ainda pendente. Nenhum login local substitui essa autenticação.</p>` },
    { id: 'qr', titulo: '3. Leitura do QR Code', texto: `
      <ol><li>Abra o SMUPLOC e permita o acesso à câmera, se solicitado.</li><li>Aponte a câmera para a etiqueta QR Code do dispositivo.</li><li>Aguarde o reconhecimento. Se preferir, use <strong>Encontrar equipamento</strong> para pesquisar itens cadastrados no ambiente.</li><li>Quando o QR for reconhecido, a ficha digital do equipamento será aberta.</li></ol>
      <p>O QR pode conter informações suficientes para reconhecer um modelo ou tipo de dispositivo, mas isso não significa necessariamente que a unidade individual esteja cadastrada. Quando faltar vínculo, o sistema informa essa condição em vez de inventar dados.</p>
      <p><strong>Dica:</strong> mantenha a etiqueta inteira visível, com boa iluminação e sem reflexos. Se a câmera não reconhecer, aproxime ou afaste o aparelho lentamente.</p>` },
    { id: 'ficha', titulo: '4. Entendendo a ficha do equipamento', texto: `
      <p>A ficha abre depois da leitura do QR Code. Use as abas ou os botões <strong>Anterior</strong> e <strong>Próxima</strong> para alternar as páginas:</p>
      <ul><li><strong>Resumo:</strong> identificação, tipo, unidade, prédio, andar, setor e ambiente, conforme o cadastro disponível.</li><li><strong>Monitoramento:</strong> área destinada aos indicadores e ao estado operacional do equipamento.</li><li><strong>Gráficos:</strong> visualização de histórico e evolução das grandezas monitoradas.</li><li><strong>Notificações:</strong> área para alertas e ocorrências associados ao equipamento.</li><li><strong>Calibração:</strong> consulta das informações e documentos de calibração disponíveis, como certificado quando vinculado.</li><li><strong>Localização:</strong> contexto espacial do equipamento no ambiente.</li></ul>
      <p>Nem toda ficha terá todos os campos preenchidos. A disponibilidade depende do QR, do cadastro do ativo e das integrações conectadas.</p>` },
    { id: 'demo', titulo: '5. Monitoramento e gráficos de demonstração', texto: `
      <p>Na versão demonstrativa, as abas <strong>Monitoramento</strong> e <strong>Gráficos</strong> exibem quatro grandezas ilustrativas: temperatura, umidade relativa, tensão elétrica e sinal de comunicação.</p>
      <p>Toque em um indicador para selecionar a grandeza e abrir seu histórico simulado. Na aba Gráficos, use os seletores para alternar entre as grandezas.</p>
      <p><strong>Importante:</strong> os números e as curvas atuais são fictícios, gerados no próprio navegador para demonstrar a experiência. Não representam medições reais, não comprovam conformidade e não estão conectados à Nuvem SMUP. As faixas exibidas também são ilustrativas.</p>
      <p>Quando a integração oficial estiver disponível, esses componentes deverão receber dados reais, horários, estados de comunicação e histórico fornecidos por uma fonte autorizada.</p>` },
    { id: 'mapa', titulo: '6. Mapa externo e planta interna', texto: `
      <p>Toque no minimapa no canto inferior para abrir o menu do ambiente. A área principal permite alternar entre:</p>
      <ul><li><strong>Mapa externo:</strong> visualização geográfica para contextualizar a unidade. Os recursos de localização dependem da permissão do navegador.</li><li><strong>Planta interna:</strong> representação do espaço interno, com equipamentos posicionados e recursos de navegação.</li></ul>
      <p>Na planta interna, o minimapa ajuda a visualizar o ambiente. Os pontos representam equipamentos cadastrados e posicionados. A precisão depende da qualidade da planta, da escala e do posicionamento realizado.</p>
      <p>As ferramentas de edição e mapeamento podem ser restritas ao perfil técnico ou administrativo.</p>` },
    { id: 'navegacao', titulo: '7. Encontrar, cadastrar e posicionar equipamentos', texto: `
      <ol><li>Abra <strong>Encontrar equipamento</strong>.</li><li>Pesquise pelo nome, tipo ou setor e selecione o destino desejado.</li><li>Para cadastrar um ativo, entre na aba <strong>Cadastrar equipamento</strong> (disponível para técnico e administrador) e informe nome, ID, tipo e os dados complementares.</li><li>Depois de salvar, escolha posicionar agora e toque no local correto da planta interna. Se deixar para depois, o ativo ficará aguardando posicionamento.</li><li>Abra a planta interna e confira o destino selecionado.</li><li>Use <strong>Marcar onde estou</strong> para informar sua posição inicial, quando necessário.</li><li>Toque em <strong>Começar a orientação</strong> para iniciar o acompanhamento disponível.</li></ol>
      <p><strong>Permissões:</strong> técnico pode cadastrar, editar e posicionar. Administrador também pode excluir equipamentos e gerenciar referências espaciais e ferramentas administrativas. Cliente somente consulta.</p>
      <p>A orientação depende de uma planta preparada, equipamentos posicionados e referência inicial adequada. A posição exibida não deve ser tratada como rastreamento de precisão garantida.</p>` },
    { id: 'config', titulo: '8. Configurações, ambientes e cadastro', texto: `
      <p>O botão de engrenagem reúne as configurações e ferramentas administrativas para manter o mapa principal mais limpo.</p>
      <ul><li><strong>Ambiente ativo:</strong> seleciona o espaço que está sendo visualizado.</li><li><strong>Novo ambiente:</strong> cria um cadastro local para outro espaço.</li><li><strong>QR do ambiente:</strong> gera um código relacionado ao ambiente.</li><li><strong>Exportar / importar cadastro:</strong> permite transferir os dados locais em arquivo JSON entre dispositivos.</li><li><strong>Equipamentos:</strong> abre o gerenciamento dos ativos cadastrados. Técnico pode editar e posicionar; administrador também pode excluir e definir referências espaciais.</li><li><strong>Planta e mapeamento:</strong> reúne envio de planta, seleção de método, calibração e análise.</li><li><strong>Administração:</strong> reúne ações administrativas, incluindo limpeza dos dados locais.</li></ul>
      <p><strong>Atenção:</strong> na configuração atual, os cadastros locais ficam neste dispositivo/navegador. Exportar e importar é um processo manual; ainda não significa sincronização automática entre usuários ou unidades.</p>` },
    { id: 'mapeamento', titulo: '9. Como preparar uma planta', texto: `
      <p>Para que a orientação interna faça sentido, o ambiente precisa ter uma planta utilizável, escala e equipamentos posicionados.</p>
      <ol><li>Abra <strong>Configurações → Planta e mapeamento</strong>.</li><li>Envie uma imagem ou PDF da planta baixa, quando disponível.</li><li>Use a calibração por dois pontos para relacionar uma distância conhecida à escala do desenho.</li><li>Posicione os equipamentos nos locais correspondentes da planta.</li><li>Se necessário, marque paredes/obstáculos para ajudar no planejamento de rotas.</li><li>Revise o resultado visualmente antes de utilizar a orientação.</li></ol>
      <p>O mapeamento de cômodo permite marcar os cantos do espaço no mapa; a área calculada é estimativa e depende da escala definida. A opção de câmera é uma ferramenta visual, não substitui uma medição técnica.</p>` },
    { id: 'ar', titulo: '10. Recursos de realidade aumentada', texto: `
      <p>O projeto contém uma cena de realidade aumentada preparada com câmera e reconhecimento de marcador visual. Quando o dispositivo, navegador e marcador forem compatíveis, o recurso pode sobrepor uma identificação visual ao alvo reconhecido.</p>
      <p>A compatibilidade depende do navegador, câmera, iluminação, permissões e do arquivo de alvos configurado no projeto. Se não funcionar, utilize a ficha por QR Code e os mapas como alternativa.</p>` },
    { id: 'limites', titulo: '11. O que é real, local ou ainda depende de integração', texto: `
      <ul><li><strong>Funcionalidade da interface:</strong> navegação entre telas, abertura da ficha, seletores, mapas e ferramentas implementadas no navegador.</li><li><strong>Dados locais:</strong> cadastros criados ou importados no navegador atual, sujeitos ao armazenamento e às permissões disponíveis.</li><li><strong>Demonstração:</strong> indicadores e gráficos sintéticos claramente identificados como fictícios.</li><li><strong>API própria do SMUPLOC:</strong> autenticação, persistência e sincronização central dependem da configuração e publicação do servidor.</li><li><strong>Nuvem/API oficial SMUP:</strong> telemetria, histórico real, alertas, certificados e vínculo oficial dos equipamentos dependem de integração autorizada e dos contratos de dados correspondentes.</li></ul>
      <p>Não use dados demonstrativos para decisões operacionais, controle de temperatura, segurança de medicamentos, auditoria ou comprovação de calibração.</p>` },
    { id: 'ajuda', titulo: '12. Problemas comuns e boas práticas', texto: `
      <ul><li><strong>QR não lê:</strong> limpe a lente, melhore a iluminação, mantenha o código inteiro no enquadramento e tente novamente.</li><li><strong>Ficha com campos vazios:</strong> o dado pode não estar presente no QR ou no cadastro vinculado.</li><li><strong>Mapa sem equipamentos:</strong> confira o ambiente ativo e se existem equipamentos cadastrados e posicionados.</li><li><strong>Orientação imprecisa:</strong> revise a escala, a planta, os obstáculos e a posição inicial.</li><li><strong>Alterações sumiram:</strong> confira se os dados foram exportados; no modo local eles não são automaticamente compartilhados com outros dispositivos.</li><li><strong>Câmera ou localização bloqueada:</strong> libere a permissão no navegador e utilize HTTPS.</li></ul>
      <p>Em caso de dúvida, registre qual tela estava aberta, qual equipamento/ambiente foi selecionado e o que aconteceu. Não compartilhe senhas, tokens ou códigos de acesso.</p>` }
  ];

  function iniciar() {
    if (document.getElementById('smuploc-guide-button')) return;
    const botao = document.createElement('button');
    botao.id = 'smuploc-guide-button';
    botao.type = 'button';
    botao.innerHTML = '<span aria-hidden="true">?</span>';
    botao.setAttribute('aria-label', 'Abrir guia do usuário');
    botao.title = 'Guia do usuário';
    botao.classList.add('smuploc-guide-menu-trigger');
    botao.addEventListener('click', abrir);
    const painelConfiguracoes = document.querySelector('.smuploc-config-painel');
    if (painelConfiguracoes) painelConfiguracoes.insertBefore(botao, painelConfiguracoes.firstChild);
    else document.body.appendChild(botao);

    const overlay = document.createElement('section');
    overlay.id = 'smuploc-guide-overlay';
    overlay.className = 'smuploc-guide-overlay';
    overlay.hidden = true;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'smuploc-guide-title');
    overlay.innerHTML = `
      <article class="smuploc-guide-panel">
        <header class="smuploc-guide-header">
          <div><span>SMUPLOC · CENTRAL DE AJUDA</span><h2 id="smuploc-guide-title">Guia completo do usuário</h2><p>Conheça os recursos, entenda os fluxos e saiba o que cada informação significa.</p></div>
          <button type="button" class="smuploc-guide-close" aria-label="Fechar guia">✕</button>
        </header>
        <div class="smuploc-guide-layout">
          <nav class="smuploc-guide-nav" aria-label="Tópicos do guia"></nav>
          <main class="smuploc-guide-content"><p>Selecione um tópico para começar.</p></main>
        </div>
        <footer class="smuploc-guide-footer"><span>Guia da versão atual do projeto · conteúdo sujeito a atualização</span><button type="button" class="smuploc-guide-done">Fechar guia</button></footer>
      </article>`;
    document.body.appendChild(overlay);
    const nav = overlay.querySelector('.smuploc-guide-nav');
    topicos.forEach((item, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = item.titulo; b.dataset.guideTopic = item.id;
      b.addEventListener('click', () => mostrar(item.id));
      nav.appendChild(b);
    });
    overlay.querySelector('.smuploc-guide-close').addEventListener('click', fechar);
    overlay.querySelector('.smuploc-guide-done').addEventListener('click', fechar);
    overlay.addEventListener('click', e => { if (e.target === overlay) fechar(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !overlay.hidden) fechar(); });
    mostrar('visao-geral');
  }

  function mostrar(id) {
    const overlay = document.getElementById('smuploc-guide-overlay');
    const item = topicos.find(x => x.id === id) || topicos[0];
    overlay.querySelector('.smuploc-guide-content').innerHTML = '<h3>' + item.titulo + '</h3>' + item.texto;
    overlay.querySelectorAll('[data-guide-topic]').forEach(b => {
      const ativo = b.dataset.guideTopic === item.id;
      b.classList.toggle('ativa', ativo);
      b.setAttribute('aria-current', ativo ? 'true' : 'false');
    });
    overlay.querySelector('[data-guide-topic="' + item.id + '"]')?.scrollIntoView({block:'nearest'});
    overlay.querySelector('.smuploc-guide-content').scrollTop = 0;
  }

  function abrir() {
    const overlay = document.getElementById('smuploc-guide-overlay');
    if (!overlay) return;
    overlay.hidden = false;
    document.body.classList.add('smuploc-guide-open');
    overlay.querySelector('.smuploc-guide-close').focus();
  }

  function fechar() {
    const overlay = document.getElementById('smuploc-guide-overlay');
    if (!overlay) return;
    overlay.hidden = true;
    document.body.classList.remove('smuploc-guide-open');
    document.getElementById('smuploc-guide-button')?.focus();
  }

  document.addEventListener('DOMContentLoaded', iniciar);
})();
