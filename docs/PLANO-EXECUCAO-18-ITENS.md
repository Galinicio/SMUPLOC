# Plano de execução — 18 melhorias do SMUPLOC

Atualizado em 24/12/2026. Este documento acompanha a primeira entrega da PR #72 e separa o que já foi alterado, o que depende de desenvolvimento e o que depende de contrato/validação da SMUP.

## Regras que não podem ser quebradas

1. A nuvem SMUP continua sendo a autoridade de identidade, organização, cargo e permissões.
2. O SMUPLOC consulta dados SMUP em modo somente leitura; não envia comandos a sensores nem altera cadastros/configurações da nuvem.
3. Não habilitar compartilhamento multiusuário até que a identidade institucional e a autorização por organização/usuário sejam verificadas no backend.
4. Dados locais, demonstrativos, sincronizados e oficiais precisam ser rotulados sem ambiguidade.
5. Manter a solução dentro da infraestrutura gratuita já existente; não introduzir serviços pagos.
6. Preservar dados e ferramentas antigas durante a transição; remoções definitivas exigem teste de regressão.

## Estado técnico confirmado na branch do piloto

- A tela principal usa armazenamento local do navegador para equipamentos, ambientes e ordens.
- A ferramenta de operação offline usa IndexedDB e uma fila local; a sincronização remota permanece bloqueada.
- O banco possui tabelas para organizações, ambientes, ativos, eventos de auditoria e registros offline versionados.
- Apesar das tabelas e rotas preparadas, o middleware de autorização atual nega as rotas compartilhadas com `INSTITUTIONAL_AUTH_PENDING`. Portanto, a existência do schema não comprova que atividades, chamados, mapas ou estoque estejam compartilhados.
- O leitor SMUP tem sessão de leitura no backend, mas o documento de integração afirma que o uso externo do login por usuário/senha precisa de confirmação institucional antes de produção. Isso não equivale a SSO/OIDC.
- A sessão SMUP era configurada para oito horas. Na PR #72, o prazo absoluto foi reduzido para três horas no armazenamento de sessão do servidor, no cookie e no limite do cache offline.
- O backup da tela Equipamentos exporta/importa um JSON versão 2 com ambientes, equipamentos e tarefas guardados neste navegador. Não é backup da nuvem SMUP nem de um banco compartilhado. A função foi mantida, com rótulo mais claro.
- A página Estoque atual é uma ferramenta de comparação de planilha com leituras QR. Ainda não é um sistema de estoque com entradas, saídas, transferências, instalação, retirada e saldo compartilhado.
- O mapa 2D legado e os módulos espaciais antigos não são a experiência AR ativa. A navegação AR ainda não está implementada na interface atual.

## As 18 anotações e a execução

| Nº | Pedido | Situação | Ação e critério |
|---:|---|---|---|
| 1 | Logo original SMUPWEB | Pendente de ativo local | Trocar a referência remota atual por arquivo local oficial fornecido pela SMUP. Preservar proporções e não redesenhar a marca. |
| 2 | Reautenticação a cada 3 horas | Em implementação na PR #72 | Limite absoluto de 3h no servidor/cookie/cache. Antes de produção, validar expiração/revogação da SMUP e acrescentar aviso visual. Timeout por inatividade é uma política separada ainda a definir. |
| 3 | Limpar dashboard Operação | Feito na PR #72 | Removidos indicadores locais por dispositivo, painel de mapa duplicado e status redundante. A tela inicial agora oferece atalhos e explica que atividades ainda não são compartilhadas. |
| 4 | QR Code dentro de Operação | Feito na PR #72 | Leitor retirado do topo e movido para ferramentas de Operação e navegação mobile. |
| 5 | Atividades compartilhadas | Bloqueado por identidade/permissões | Persistir no backend por organização e usuário autenticado; aplicar escopo e auditoria server-side; testar com duas contas e dispositivos. |
| 6 | Remover mapa duplicado do dashboard | Feito na PR #72 | Removido da tela inicial. O editor 2D antigo fica preservado e acessível pela pesquisa durante a migração para AR. |
| 7 | Perfil, apelido e SMUPinho | Planejado | Criar perfil próprio do SMUPLOC sem substituir a identidade SMUP. Avatar 3D original baseado na case SMUP Connect, somente logo SMUP na frente, corpo-base reconhecível e personalizações. Salvar por usuário depois de existir identidade institucional estável; protótipo local deve ser rotulado como local. |
| 8 | Central de notificações por perfil | Bloqueado por matriz de permissões | Criar inbox com categorias operacionais, administrativas e técnicas. Logs internos só para dev/admin; técnico e cliente recebem apenas notificações autorizadas. O botão atual ainda não representa uma central funcional. |
| 9 | Português brasileiro | Em andamento | Corrigir acentos, títulos, mensagens, acessibilidade, textos de ajuda e estados vazios em todas as telas e páginas auxiliares. |
| 10 | Pesquisa global | Primeira versão na PR #72 | Ctrl+K pesquisa módulos, ações conhecidas e registros locais atuais. Ampliar para sensores oficiais somente depois de consulta autorizada; resultados devem respeitar permissões e nunca executar ações destrutivas sem confirmação. |
| 11 | Backup/restauração | Investigado e preservado | É backup JSON local (ambientes/equipamentos/tarefas). Manter acessível como backup local até existir exportação/backup compartilhado aprovado; explicar escopo e riscos ao restaurar. |
| 12 | Retirar Ambientes do menu | Feito na PR #72 | Removido da navegação principal; cadastro local preservado e encontrado pela pesquisa global. |
| 13 | Ordens como módulo de Chamados | Primeira etapa local na PR #72 | Interface e registros locais agora usam Chamados; ainda não são chamados institucionais compartilhados. A migração para backend depende de identidade, contrato e permissões validados. |
| 14 | Estados Aberto, Pendente e Concluído | Primeira etapa local na PR #72 | Chamados locais agora aceitam os três estados, com filtro, alteração de status e histórico no navegador. Replicar regras oficiais só depois de validar o fluxo da SMUP. |
| 15 | Mapa indoor integrado ao QR como AR | Em planejamento técnico | Usar planta calibrada, rede caminhável e QR vinculado a âncora conhecida. Implementar sessão AR opcional e fallback 2D. QR identifica uma âncora; não rastreia sozinho o usuário. |
| 16 | Conferência de sensores junto do QR | Feito na PR #72 | Ferramenta movida para o grupo de Operação. |
| 17 | Estoque por função | Bloqueado por identidade/permissões e modelo de dados | Separar estoque de campo, itens instalados/em uso e produtos. Técnico movimenta estoque de campo; admin consulta ambos; cliente vê apenas equipamentos/produtos instalados e informações aprovadas de consumo. |
| 18 | Gestão de estoque por perfil | Pendente de desenho e implementação | Definir entradas, saídas, transferências, instalação, retirada, devolução, ajuste, inventário, trilha de auditoria e autorização em cada operação. |

## Arquitetura do SMUPinho

- Personagem 3D original, inspirado na geometria da case SMUP Connect; não copiar personagens de terceiros.
- A silhueta da case permanece reconhecível mesmo com roupas e acessórios.
- Na face frontal, usar somente a logo SMUP oficial recebida; não acrescentar a palavra Connect.
- Avatar inicial básico desde o primeiro acesso; roupas, acessórios, cores e skins desbloqueáveis por conquistas verificáveis.
- A visualização 3D deve permitir girar o personagem e pré-visualizar personalizações. A personalização não altera cargo, identidade ou permissão.
- Preferir Three.js, biblioteca open source, com geometria/modelo local e sem serviço pago. Não criar um avatar definitivo até incorporar a foto da case e o arquivo oficial de logo como ativos versionados.

## Arquitetura de AR e pesquisa técnica

- A documentação atual da MDN classifica WebXR como de disponibilidade limitada e exige contexto seguro (HTTPS); não assumir compatibilidade em todo celular: https://developer.mozilla.org/en-US/docs/Web/API/WebXR_Device_API
- Three.js oferece o utilitário ARButton para iniciar sessões `immersive-ar`, mas ele só funciona quando o navegador/dispositivo suporta esse modo: https://threejs.org/docs/pages/ARButton.html
- WebGLRenderer do Three.js usa WebGL 2: https://threejs.org/docs/pages/WebGLRenderer.html
- Portanto, o plano deve detectar suporte antes de mostrar o botão AR, solicitar câmera/sessão somente após ação explícita, compartilhar o ciclo de vida da câmera com o leitor QR e manter mapa 2D como alternativa.
- AR não deve ser apresentada como pronta até teste em aparelhos Android/iOS reais, com medição de alinhamento e estabilidade.

## Segurança da sessão

A política de três horas será um limite absoluto de sessão, aplicado no servidor. O cliente apenas apresenta avisos; não pode prorrogar a sessão por conta própria. A OWASP recomenda que expiração absoluta e por inatividade sejam aplicadas no servidor, e que o logout invalide o identificador de sessão: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html

Antes de declarar autenticação institucional pronta, confirmar com a SMUP o contrato oficial, expiração e revogação. O login de leitura por credenciais pessoais descrito no piloto não deve ser promovido a SSO sem aprovação.

## Ordem de trabalho

1. **Navegação e base de experiência:** concluir PR #72, corrigir CI, revisar português e testar desktop/mobile. Chamados locais já têm os três estados pedidos, sem sincronização.
2. **Identidade visual:** incorporar logo e referência fotográfica como arquivos locais; fechar paleta, geometrias e componentes.
3. **SMUPinho e perfil:** viewer 3D, personalização, conquistas e persistência por identidade validada.
4. **Pesquisa e notificações:** ampliar índice de busca e implementar central com filtragem server-side.
5. **Chamados e atividades:** confirmar autenticação institucional e permissões; só então habilitar banco compartilhado, estados e histórico.
6. **Estoque:** especificar modelo e fluxos por perfil; implementar trilha de auditoria e testes de segregação.
7. **QR + AR:** integrar identificação, âncoras e rota validada; manter fallback 2D.
8. **Homologação:** CI completa, revisão de segurança, testes em dois usuários, dois dispositivos e aparelhos móveis reais.

## Critério de liberação

Cada entrega precisa de testes automatizados, revisão das permissões, validação manual nas telas afetadas e descrição do que ainda não está disponível. PRs que mexem em autenticação, sessão, banco, permissões ou sincronização ficam em revisão manual. Nenhuma entrega deste plano autoriza automaticamente merge ou publicação em produção.
