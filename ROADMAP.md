# SMUPLOC — Roadmap do projeto

> Documento vivo de planejamento. Atualizar sempre que uma melhoria for definida, iniciada, concluída ou descartada.
>
> **Legenda**
> - [ ] Pendente
> - [x] Concluído
> - [~] Em andamento
> - [!] Depende de validação, API, infraestrutura ou hardware

## Plano vigente de reconstrução do frontend — iniciado em 2026-12-08

> Esta sequência passa a ser a referência para a nova aplicação. A interface de reboot atual é uma demonstração local: equipamentos, ambientes e ordens podem ser cadastrados e editados neste dispositivo; o mapa já organiza edifícios e pavimentos, mas ainda não possui planta importada ou rota real; check-in/out não persistem eventos. Os registros históricos abaixo descrevem código e entregas anteriores e não significam que essas funções estejam conectadas à nova interface.
>
> **Escopo aprovado neste momento:** frontend primeiro, sem API; todos os dados de demonstração devem ser fictícios e identificados. QR e navegação por realidade aumentada continuam no produto planejado, mas não estão disponíveis na interface ativa.

### Fase 0 — Base e contratos do frontend
- [x] 0.1 Manter a interface responsiva com as áreas Operação, Equipamentos, Ordens e Mapa.
- [~] 0.2 Definir os modelos locais de unidade, edifício, pavimento, ambiente, equipamento, ordem e evento de campo. Edifício/pavimento e coordenadas locais X/Z começaram na Fase 2.1.
- [ ] 0.3 Separar regras de domínio, interface e armazenamento para permitir integração futura sem exigir API agora.
- [x] 0.4 Identificar dados e ações demonstrativos; remover indicadores estáticos que pareçam operacionais.

**Aceite:** aplicação utilizável com dados fictícios consistentes; nenhum controle aparenta concluir uma ação que não persistiu.

### Fase 1 — Gestão local funcional
- [x] 1.1 Implementar cadastro, edição, busca e remoção de equipamentos e ambientes, protegendo ambientes com registros vinculados.
- [x] 1.2 Implementar ordens de serviço com prioridade, estado, local/ativo, responsável demonstrativo e histórico.
- [x] 1.3 Derivar indicadores do painel dos registros locais.
- [x] 1.4 Implementar persistência local, conjunto demonstrativo restaurável e importação/exportação de backup.

**Aceite:** alterações persistem após recarregar; filtros e indicadores refletem o estado real dos dados locais; falhas e confirmações são comunicadas.

**Concluído em 2026-12-08:** cadastro, edição, busca e exclusão local de ambientes e equipamentos; vínculos entre ambientes, equipamentos e ordens; edição das ordens com registro de alterações no histórico; prioridade, responsável, prazo, filtros, indicadores, persistência e backup JSON. A exclusão de ambientes com vínculos é bloqueada. Foram validados no navegador a persistência após recarga, a importação de backups v1/v2, a proteção dos vínculos e a ausência de overflow horizontal em viewport de 390 px. `npm test` passou com 84 testes e `npm run check` com 82 testes. QR, AR, check-in/out persistente e sincronização não estão ativos; mapa/rota continuam ilustrativos. Testes de campo em aparelhos permanecem pendentes.

### Fase 2 — Modelo espacial e editor de mapas
- [x] 2.1 Modelar edifícios e pavimentos com identificadores estáveis e coordenadas isoladas por pavimento.
- [ ] 2.2 Importar uma planta e calibrar sua escala com medida conhecida.
- [ ] 2.3 Desenhar ambientes, corredores, portas e áreas restritas; posicionar equipamentos.
- [ ] 2.4 Salvar, reabrir e exportar mapas sem perder vínculos ou geometria.

**Aceite:** o mapa pode ser criado e editado em desktop e celular; dados de pavimentos diferentes não se misturam.

**Andamento em 2026-12-08:** o modelo espacial foi conectado à interface ativa. Ambientes do mesmo edifício/pavimento compartilham um identificador estável; pavimentos mantêm modelos e coordenadas métricas X/Z separados. O seletor de edifício/pavimento mostra vínculos e estado da escala sem apresentar planta ou rota inexistente. Modelos locais são persistidos e exportados no backup v3; importação v1/v2 continua aceita. Testes automatizados passaram e a navegação entre pavimentos foi validada em desktop e viewport de 390 px. Importação/calibração de planta e desenho de geometrias continuam pendentes.

### Fase 3 — Navegação indoor calculada
- [ ] 3.1 Cadastrar pontos de passagem e conexões caminháveis verificadas.
- [ ] 3.2 Calcular rotas pela rede cadastrada, respeitando bloqueios, áreas restritas e acessibilidade.
- [ ] 3.3 Conectar pavimentos somente por elevadores, escadas ou rampas cadastrados.
- [ ] 3.4 Apresentar distância e instruções; comunicar claramente quando não existir caminho.

**Aceite:** testes determinísticos cobrem rotas simples, bloqueios, acessibilidade e mudanças de pavimento. Não desenhar linha direta como substituto de uma rota inexistente.

### Fase 4 — QR e navegação visual em realidade aumentada
- [ ] 4.1 Ler QR de ambiente/equipamento e validar o identificador contra o cadastro local.
- [ ] 4.2 Cadastrar QR como âncora espacial somente quando sua posição e orientação forem conhecidas no mapa.
- [ ] 4.3 Usar a leitura da âncora para estabelecer ou corrigir a posição inicial; manter reposicionamento manual.
- [ ] 4.4 Prototipar sessão AR opcional que desenhe setas ou o trecho da rota sobre a imagem da câmera, alinhado ao mapa.
- [ ] 4.5 Reancorar por QR quando necessário e retornar ao mapa 2D quando tracking, WebXR ou câmera não estiverem disponíveis.
- [ ] 4.6 Medir alinhamento e estabilidade por aparelho/navegador; decidir com evidência se WebXR basta ou se será necessário avaliar app nativo.

**Pré-requisitos:** fases 2 e 3 aprovadas; rota conhecida no mapa; QR vinculado a âncora espacial cadastrada.

**Aceite:** QR desconhecido ou de outro ambiente é recusado; posição e qualidade do tracking são explicadas; o caminho visual permanece alinhado dentro de tolerância definida nos testes de campo; alternativa 2D continua utilizável. Não prometer precisão nem compatibilidade universal antes da validação.

### Fase 5 — Operação offline e PWA
- [ ] 5.1 Persistir tarefas, checklists, ocorrências, check-in/out e evidências no armazenamento local apropriado.
- [ ] 5.2 Disponibilizar shell e dados locais necessários offline, com estados explícitos e atualização segura.
- [ ] 5.3 Exportar relatórios e dados de demonstração; distinguir trabalho local de qualquer estado remoto.
- [ ] 5.4 Manter sincronização desabilitada até haver API, autenticação e regras de conflito aprovadas.

**Aceite:** fluxos selecionados funcionam após o primeiro carregamento sem conexão; nenhuma operação é apresentada como sincronizada sem confirmação do servidor.

### Fase 6 — Qualidade e validação de campo
- [ ] 6.1 Automatizar testes de modelos, persistência, importação/exportação, rotas e fluxos principais.
- [ ] 6.2 Validar acessibilidade, teclado, telas pequenas e permissões solicitadas somente quando necessárias.
- [ ] 6.3 Testar QR, PWA, navegação e AR em aparelhos/navegadores reais; registrar limitações por configuração.

**Aceite:** critérios das fases liberadas passam em automação e teste manual; capacidades experimentais são rotuladas e têm fallback.

### Fase posterior — API e dados reais
- [ ] Integrar autenticação institucional, API, banco e sincronização somente após contrato e autorização oficiais.
- [ ] Definir idempotência, versionamento, conflitos, permissões e plano de backup/restauração antes de habilitar compartilhamento.

**Regra:** não criar login provisório nem tratar dados fictícios como dados reais da SMUP.


## Guia de leitura — o que o SMUPLOC faz

> Esta seção é um resumo em linguagem simples para orientar a leitura do projeto. Ela explica para que serve cada área da aplicação e não significa que todos os recursos já estejam concluídos ou integrados.

### Objetivo da aplicação

O **SMUPLOC — Gestão Inteligente de Ativos e Ambientes** é pensado para ajudar equipes a encontrar locais, ambientes e equipamentos, consultar informações relacionadas e organizar atividades técnicas. A proposta reúne localização externa, orientação dentro de prédios, consulta de ativos, manutenção e contexto de monitoramento IoT.

### Funções principais

1. **Mapa externo — encontrar uma unidade ou local**
   - Visualizar unidades e locais cadastrados em um mapa.
   - Pesquisar e selecionar um local, consultar sua identificação e avançar para a estrutura interna.
   - Os pontos demonstrativos precisam estar identificados como públicos, informados e pendentes de validação ou confirmados pela SMUP.

2. **Planta baixa — encontrar ambientes e equipamentos dentro do prédio**
   - Navegar pela estrutura de cliente, unidade, prédio, andar, setor e ambiente.
   - Consultar a planta do andar e a posição cadastrada dos ativos.
   - Usar referências espaciais para orientar o deslocamento até o local ou equipamento.

3. **QR Code e ficha do ativo — consultar o equipamento**
   - Ler o QR Code para localizar o cadastro correspondente.
   - Abrir a ficha do ativo e consultar as informações disponíveis, como identificação, localização, documentos e dados de monitoramento.
   - O QR ajuda a identificar o item ou uma âncora espacial; sozinho, não comprova a posição do usuário nem autentica sua identidade.

4. **Rotas e localização indoor — saber como chegar**
   - Usar pontos de referência, posição manual e caminhos cadastrados para orientar o deslocamento.
   - Considerar corredores, paredes, portas, restrições e mudanças de andar quando esses dados estiverem cadastrados.
   - A precisão depende da planta, escala, referências e validação no ambiente real.

5. **Gestão de manutenção — organizar o trabalho técnico**
   - Cadastrar ativos e acompanhar seu histórico.
   - Abrir e acompanhar ordens de serviço, responsáveis, prioridades e prazos.
   - Executar checklists, registrar observações, fotos e evidências.
   - Planejar manutenções preventivas e consultar relatórios. Este módulo faz parte da evolução planejada do piloto.

6. **Dashboard IoT — acompanhar informações dos sensores**
   - Reunir indicadores como temperatura, umidade, conectividade e estado de sensores/centrais.
   - Consultar históricos e alertas, quando houver fonte de dados disponível.
   - Até a integração autorizada com a SMUP, qualquer telemetria de demonstração deve aparecer claramente como fictícia/simulada. O SMUPLOC será somente leitura para sensores e centrais.

7. **Configurações e ajuda — entender e ajustar o uso**
   - Reunir preferências e opções de funcionamento da aplicação.
   - Disponibilizar orientações sobre as telas, os campos, os recursos e os procedimentos.
   - As explicações devem deixar claro de onde vêm os dados e quais funções dependem de integração externa.

### Acesso e origem dos dados

- **Usuários reais:** devem usar no SMUPLOC a mesma identidade/conta e autenticação institucional que usam no SMUP. O canal de entrada (aplicativo da SMUP ou bot oficial no Telegram) ainda não foi definido. Identidade, cargo, organização, hierarquia e permissões vêm da SMUP; o SMUPLOC não deve oferecer cadastro público nem login independente.
- **Teste local:** a aplicação deve continuar testável em `localhost` sem API oficial ou credenciais da SMUP. A demonstração local não autentica usuários reais, não sincroniza dados e deve ficar indisponível fora do ambiente local.
- **Dados geográficos:** podem vir de fontes públicas ou de informações ainda pendentes de validação. Isso não significa que o local seja cliente confirmado da SMUP.
- **Dados de ativos e sensores:** informações reais dependem de fontes autorizadas e da integração oficial. Dados fictícios usados em demonstrações devem ser identificados.
- **Registros de manutenção:** podem ser desenvolvidos e testados localmente no piloto; uso compartilhado por vários técnicos depende de backend, banco de dados e controle de acesso no servidor.
- **Limite de segurança:** a aplicação consulta e organiza informações, mas não envia comandos nem altera configurações dos sensores ou das centrais.


## Revisão final de consistência — 2026-11-30

> **Ordem de prevalência:** as decisões aprovadas e as seis fases do plano de piloto nesta seção prevalecem sobre notas históricas posteriores/anteriores do roadmap quando houver conflito. As seções técnicas antigas abaixo permanecem como inventário histórico de módulos e pendências, não como autorização para reativar fluxos de autenticação substituídos.

- [x] Diferenciar as **4 frentes internas já entregues pela PR #34** das **6 fases/31 entregas** do plano de preparação do piloto.
- [x] Manter separados mapa externo (unidades/endereço/geografia) e mapa indoor (prédio/andar/setor/ambiente/ativos), ligados pelo cadastro hierárquico.
- [x] Manter o cadastro geográfico como inventário demonstrativo. Endereço público, local informado pelo usuário e cliente SMUP confirmado são estados distintos; somente validação autorizada permite marcar cliente confirmado.
- [x] O total público de 98 unidades Sabin em Brasília é referência de catálogo a conferir, não prova de que os 98 endereços foram extraídos nem de que sejam clientes SMUP. A lista completa do DF e Entorno permanece tarefa da Fase 2.
- [x] O módulo de manutenção é produto próprio, inspirado em fluxos operacionais conhecidos; não copiar interface/código proprietário nem presumir acesso à API do Neovero.
- [x] O piloto pode usar dados locais e demonstrativos identificados. Operações compartilhadas entre técnicos exigem backend, banco e autenticação/autorização server-side; não prometer sincronização multiusuário enquanto isso não estiver implantado e testado.
- [x] O serviço Render atual é Static Site. Preparar backend/banco é trabalho da Fase 5; publicar frontend estático não ativa endpoints de API nem sincronização.
- [x] O SMUPLOC permanece read-only em relação aos sensores e centrais: nenhuma fase autoriza enviar comandos ou alterar configurações de hardware.
- [x] O Redmi 15C é dispositivo-alvo de teste informado pelo usuário; compatibilidade só será considerada validada depois dos testes práticos da Fase 6.

## Registro de entregas e publicação — atualizado em 2026-12-08

> Estado conferido no GitHub e no Render em 30/11/2026 (horário de Brasília). Mesclar uma PR e publicar o frontend não equivale a concluir os testes manuais nem a validar o piloto em campo.

| PR | Entrega registrada | Situação |
|---|---|---|
| [#32](https://github.com/Galinicio/SMUPLOC/pull/32) | Corrige o corte da tela de login em celulares, permitindo rolagem vertical do painel e respeitando áreas seguras. | [x] Mesclada na `main` — commit `f4f34fc540a104855b93947bdb15f0e2db89079b`. |
| [#34](https://github.com/Galinicio/SMUPLOC/pull/34) | Entrega quatro frentes internas: modelo/edição espacial, navegação por grafo, localização assistida por QR/PDR e base PWA/operação offline. | [x] Mesclada na `main` — commit `962d15349bdbb1368dee3356f0dc391a16b3ad47`. Validação prática continua pendente. |
| [#35](https://github.com/Galinicio/SMUPLOC/pull/35) | Consolida documentalmente o roadmap do piloto, decisões de escopo, dependências e critérios de aceite. | [x] Mesclada na `main` — commit `e9ade03b712b501da64b60c1e9392bc98becedb3`. |
| [#36](https://github.com/Galinicio/SMUPLOC/pull/36) | Adiciona roteiro guiado de 19 etapas, guia para iniciantes, glossário de código, registro local de progresso e exportação de relatório JSON; inclui os recursos do tutorial no cache do PWA. | [x] Mesclada na `main` — commit `6d5cde928c00bcfcaa0f93245161503dfeb2cc50`. |
| [#37](https://github.com/Galinicio/SMUPLOC/pull/37) | Atualiza o roadmap com o histórico das PRs #32, #34, #35 e #36 e separa CI de testes manuais. | [x] Mesclada na `main` — commit `d204f5079010f39c3ddec76256cc0c8da7883a7f`. |
| [#38](https://github.com/Galinicio/SMUPLOC/pull/38) | Adiciona merge automático restrito após CI verde para PRs rotineiras; alterações críticas e workflows exigem revisão manual. | [x] Mesclada na `main` — commit `1704e733ee974f7e34d5bc65c531ac4101f3b9dd`. Auto-merge validado nas PRs documentais #40 e #41. |
| [#39](https://github.com/Galinicio/SMUPLOC/pull/39) | Adiciona acionamento do Deploy Hook Render após CI verde na `main`, fixando o SHA aprovado. | [x] Mesclada na `main` — commit `cc89e9a70d5f1c665f5ea265e79cddabcb7a7902`. CI da PR aprovada; primeiro disparo falhou porque o segredo `RENDER_DEPLOY_HOOK_URL` ainda não existe no GitHub. |
| [#41](https://github.com/Galinicio/SMUPLOC/pull/41) | Corrige a anotação da validação do merge automático com evidências das PRs #40 e #41. | [x] Mesclada automaticamente após CI verde — commit `9a72755740a9795138357eba9e157433b3018fd6`; workflow run `46547052891` concluiu com sucesso. |
| [#40](https://github.com/Galinicio/SMUPLOC/pull/40) | Cria o roadmap anotado para leitura, corrige a documentação de CI/CD e registra sugestões e dependências. | [x] Mesclada automaticamente após CI verde — commit `81cbd79d47ced9a16044fabdb9200503848a9efe`. |
| [#57](https://github.com/Galinicio/SMUPLOC/pull/57) | Reconstrói a interface local, conclui gestão de ambientes/equipamentos/ordens e compatibilidade de backup. | [x] Mesclada em 2026-12-08 — commit `244f9c54142e82c9f35d35dbe7dc635a54c53a22`; CI da `main` passou (run `48144487936`) e o Render aceitou o deploy (run `48144537524`). Estado `live` ainda não foi confirmado. |

### Atualização de publicação — 2026-12-08

- [x] A PR #57 foi mesclada e a CI da `main` passou no commit `244f9c54142e82c9f35d35dbe7dc635a54c53a22`.
- [x] O workflow Render aceitou o deploy desse SHA (execução `48144537524`); o segredo e o Deploy Hook estão configurados e funcionais.
- [!] A automação ainda não acompanha o deploy até `live` nem executa smoke test; publicação efetiva permanece sem confirmação.

### CI/CD automático — registro histórico verificado em 30/11/2026

> Os itens abaixo registram a verificação feita em 30/11. Para o resultado mais recente, prevalece a atualização de publicação de 08/12 acima.
- [x] Workflow de CI do GitHub ativo: executa `npm install` e `npm run check` em PRs para `main` e em pushes nas branches configuradas.
- [x] Workflow de auto-merge adicionado pela PR #38: somente considera PRs do próprio repositório abertas por `Galinicio`, destinadas à `main`, não draft, com o mesmo SHA aprovado pela CI e sem etiquetas de bloqueio.
- [x] Auto-merge validado ponta a ponta na PR documental #40: CI da PR aprovada, job `auto-merge` concluído com sucesso (execução `46546714421`) e merge registrado automaticamente.
- [x] Repetição do teste na PR documental #41 também aprovada: job `auto-merge` da execução `46547052891` concluiu com sucesso e mesclou a PR com o commit `9a72755740a9795138357eba9e157433b3018fd6`.
- [x] Execuções do auto-merge marcadas como `skipped` para eventos de `push` são esperadas: o workflow avalia PRs após o evento `pull_request`.
- [x] O auto-merge exclui workflows, backend, configuração Render, autenticação, autorização, cliente de API e núcleo offline; essas mudanças continuam exigindo revisão manual.
- [x] Workflow de deploy Render adicionado pela PR #39: após CI verde em push para `main`, verifica se o SHA ainda é o atual e chama o Deploy Hook para esse commit.
- [x] Serviço Render configurado com branch `main`, Auto-Deploy ligado e gatilho `checksPass`.
- [x] O primeiro disparo do workflow Render falhou em 30/11 pela ausência do segredo `RENDER_DEPLOY_HOOK_URL`; o segredo foi configurado depois e o deploy do commit da PR #57 foi aceito em 08/12.
- [!] O último deploy confirmado como `live` nesta verificação continua no commit da PR #36 (`6d5cde9`); o Render aceitou um deploy posterior, mas o estado `live` ainda não foi consultado.
- [x] Criar o Deploy Hook do serviço Render e salvar a URL somente no segredo GitHub `RENDER_DEPLOY_HOOK_URL`.
- [~] CI verde e aceitação do hook foram confirmados para a PR #57; falta confirmar o deploy `live` no mesmo SHA.
- [ ] Configurar proteção da branch `main` no GitHub, exigindo PR e check `test`; a consulta de branch protection não pôde ser concluída pela integração atual. A consulta de rulesets não encontrou regras configuradas.
- [ ] Evoluir o workflow de deploy para acompanhar o ID/status até `live` e executar smoke test HTTP; hoje ele apenas solicita o deploy e registra a resposta.

### Verificações de CI e publicação

- [x] A execução de CI da PR #36 terminou com sucesso: `npm install`, `npm run check` e **77 testes automatizados aprovados, 0 falhas**.
- [x] O frontend correspondente ao commit da PR #36 foi publicado no Render; deploy `dep-dc71083l550s73ab51og`, status `live`.
- [!] Os 77 testes são verificações automatizadas da suíte do projeto; não comprovam uso real em navegador, câmera, QR, PWA ou modo avião.
- [!] O roteiro de 19 etapas orienta e registra a confirmação do usuário, mas não valida sozinho o resultado técnico. O relatório JSON ainda precisa ser executado e revisado.
- [!] A PR #33 de preparação da autenticação Telegram/SMUP permanece aberta/em espera. Não foi mesclada nem habilita autenticação real.
- [!] O serviço Render continua sendo um Static Site: o deploy do frontend não ativa backend, banco de dados, endpoints de API ou sincronização compartilhada.

---

## Plano de entrega do piloto apresentável — atualização 2026-11-30

> Este plano organiza as próximas entregas para publicar um piloto utilizável sem depender da API oficial da SMUP. Ele complementa o roadmap técnico indoor já entregue na PR #34. As quatro etapas internas da PR #34 (inteligência espacial, navegação, localização assistida e PWA/offline) **não são** as mesmas seis fases de entrega do piloto descritas abaixo.
>
> **Meta:** apresentar um SMUPLOC funcional com dados demonstrativos identificados, gestão técnica, inventário geográfico e arquitetura preparada para integrações oficiais, sem afirmar que dados simulados são reais ou que locais mapeados são clientes confirmados.

### Decisões aprovadas e regras de escopo

- [x] Manter a PR #34 como base mesclada na `main`; validar em aparelhos e navegadores reais antes de considerar a experiência de campo aceita.
- [x] Manter a PR #33 aberta/em espera. Não mesclar nem publicar como autenticação pronta enquanto não houver contrato, URLs, autorização e fluxo oficial de autenticação SMUP → SMUPLOC.
- [x] Usuários reais devem usar a mesma identidade/conta e autenticação institucional que usam no SMUP. O canal de entrada (aplicativo da SMUP ou bot oficial no Telegram) permanece indefinido até decisão e contrato oficial. A SMUP é a fonte de verdade para identidade, cargo, hierarquia, organização e permissões; o SMUPLOC não permite seleção livre de perfil ou autoelevação.
- [x] Preservar a hierarquia espacial: Cliente → Unidade → Prédio → Andar → Setor → Ambiente.
- [x] Fluxo espacial aprovado: mapa externo → clientes/unidades próximos → seleção manual quando necessário → leitura obrigatória do QR Marco Zero → mapa indoor → busca de ativos/equipamentos. O QR identifica local/âncora; não autentica o usuário nem substitui dados operacionais da API.
- [x] Considerar a UC HYB como possível SMUPLOC Anchor quando exibir o QR identificador previsto; coordenadas e dados mutáveis devem vir do cadastro/API. Não usar senha de Wi-Fi como identificador individual nem expor segredo.
- [x] Reconhecimento de QR local não prova que um equipamento inexiste na SMUP: antes da API, ausência no inventário local significa apenas "ainda não vinculado localmente". Cadastro definitivo exige identificador individual confiável e confirmação.
- [x] Desenvolver um módulo próprio de gestão de manutenção inspirado nos fluxos operacionais conhecidos de sistemas como Neovero, sem copiar código, interface proprietária ou presumir integração. Uma eventual integração com Neovero depende de autorização e API/contrato disponibilizados pelos responsáveis.
- [x] Teste prático do piloto será feito pelo usuário em ambiente doméstico e no celular Redmi 15C; esses testes permanecem pendentes até serem executados e relatados.
- [x] Incluir no inventário geográfico demonstrativo os oito grupos informados: Oncoclínicas; Rede Sabin; Rede D'Or; Aeroporto Internacional de Brasília; unidades Coco Bambu no DF; HCB; HUB; laboratório da Polícia Federal.
- [x] Para o Sabin, levantar todas as unidades publicamente listadas no DF e no Entorno. O catálogo público consultado informa 98 unidades em Brasília, mas o número não deve ser tratado como lista já extraída nem como quantidade de clientes SMUP.
- [x] Separar em cada local: existência/endereço público, origem da informação, status de validação geográfica e vínculo com a SMUP. Usar rótulos como "mapeado publicamente", "informado pelo usuário — validar" e "cliente SMUP confirmado". Não transformar automaticamente todos os pontos em clientes confirmados.
- [x] Dados de sensores, alertas, históricos e produtividade usados na demonstração serão fictícios/simulados e identificados claramente. O SMUPLOC permanece somente leitura em relação a sensores e centrais: não envia comandos nem altera configurações de hardware.

### Fases de execução para o piloto — 6 fases / 31 entregas

#### Fase 1 — Auditoria e estabilização da base (5 entregas)
- [~] 1.1 Auditoria parcial da `main` após a PR #34: entregas das PRs #32, #34, #35 e #36 e estado publicado foram conferidos; falta a comparação funcional completa dos fluxos em navegador real.
- [~] 1.2 Inventário inicial de módulos, limitações e instruções foi ampliado com o guia para iniciantes e o glossário da PR #36; a revisão técnica completa dos módulos ainda está pendente.
- [~] 1.3 CI executada com sucesso no commit da PR #36: `npm install`, `npm run check` e 77 testes automatizados aprovados, 0 falhas. Ampliar a regressão e validar manualmente QR, ficha, mapas, espaços, grafo, PWA e persistência.
- [ ] 1.4 Validar em navegador real os fluxos principais, estados vazios, erros e permissões de câmera/localização.
- [ ] 1.5 Corrigir bloqueadores de estabilidade antes de ampliar funcionalidades.

#### Fase 2 — Inventário geográfico e demonstração de locais (6 entregas)
- [ ] 2.1 Consolidar o modelo Cliente → Unidade → Prédio → Andar → Setor → Ambiente e o cadastro de locais externos.
- [ ] 2.2 Implementar/validar mapa externo com busca, proximidade, seleção manual e transição controlada para o ambiente indoor.
- [ ] 2.3 Preparar registros de referência para os oito grupos: Oncoclínicas, Sabin, Rede D'Or, Aeroporto de Brasília, Coco Bambu, HCB, HUB e laboratório da Polícia Federal.
- [ ] 2.4 Levantar o catálogo oficial completo do Sabin no DF e no Entorno, incluindo a extração individual dos endereços; usar o número público de 98 unidades em Brasília apenas como referência a conferir.
- [ ] 2.5 Geocodificar, deduplicar e classificar cada local por cidade/região, fonte e estado de validação; não inventar endereços ausentes.
- [ ] 2.6 Aplicar o fluxo do QR Marco Zero e distinguir local mapeado, local informado como atendido e cliente SMUP confirmado. A lista de pontos é demonstrativa até validação interna.

#### Fase 3 — Gestão técnica e manutenção (6 entregas)
- [ ] 3.1 Criar cadastro de ativos/equipamentos com identificador estável, categoria, fabricante/modelo, documentos e vínculo espacial.
- [ ] 3.2 Criar ordens de serviço com abertura, tipo, descrição, ativo/local, prioridade, responsável, prazo, status e encerramento.
- [ ] 3.3 Criar planos e agenda de manutenção preventiva, periodicidade, vencimentos e alertas.
- [ ] 3.4 Criar checklists configuráveis por tipo de serviço/equipamento, com itens obrigatórios, resultado, observação e assinatura/identificação do executor conforme permissões.
- [ ] 3.5 Criar fluxo de atribuição e acompanhamento: fila, responsável, prioridade, prazo/SLA, estados, comentários e histórico de alterações.
- [ ] 3.6 Anexar fotos, evidências e documentos; gerar histórico por ativo/ordem de serviço e relatórios operacionais. Preservar armazenamento local/offline no piloto e preparar sincronização futura.

#### Fase 4 — Dashboard e demonstração IoT (4 entregas)
- [ ] 4.1 Criar conjunto de dados demonstrativos coerente e claramente marcado como fictício.
- [ ] 4.2 Montar dashboard com temperatura, umidade, estado de sensores/centrais, conectividade e indicadores operacionais pertinentes.
- [ ] 4.3 Implementar gráficos históricos, alertas simulados, filtros por cliente/unidade/setor e estados sem dados.
- [ ] 4.4 Ligar os cartões e gráficos aos detalhes do ativo e à sua localização no mapa, sempre em modo somente leitura e sem comandos ao hardware.

#### Fase 5 — Preparação técnica para API e infraestrutura (5 entregas)
- [ ] 5.1 Separar fontes demonstrativas, armazenamento local e futuras fontes remotas por adaptadores/contratos estáveis; padronizar IDs, modelos e versionamento.
- [ ] 5.2 Revisar e preparar backend e banco de dados para operações compartilhadas; o código existente não equivale a serviço implantado. Definir serviços Render, variáveis, segredos, backups e ambientes.
- [ ] 5.3 Preparar sincronização offline/online com fila, idempotência, versionamento, resolução de conflitos e recuperação após falha; manter sincronização remota desativada até infraestrutura e testes estarem prontos.
- [ ] 5.4 Preparar adaptador de autenticação para o fluxo oficial SMUP → SMUPLOC sem inventar protocolo; aguardar a definição do canal de entrada (aplicativo da SMUP ou bot oficial no Telegram), documentação, credenciais, autorização e contrato real.
- [ ] 5.5 Implementar/testar isolamento por organização, autorização server-side, auditoria, validação, rate limiting, proteção de sessão, gestão de segredos e política de retenção de evidências.

#### Fase 6 — Aceite, testes de campo e apresentação (5 entregas)
- [~] 6.1 Roteiro guiado de 19 etapas disponível desde a PR #36 para orientar os testes em casa e no Redmi 15C: responsividade, toque, câmera, QR, instalação/abertura PWA e permissões. Executar o roteiro e revisar o relatório JSON; a disponibilidade do roteiro não significa teste concluído.
- [ ] 6.2 Testar em desktop e Android os fluxos de mapa externo/indoor, ficha, navegação, ordem de serviço, checklist e dashboard.
- [ ] 6.3 Testar offline, fechamento/reabertura, exportação/importação e reconexão; verificar que nenhum dado pendente seja perdido ou apresentado como sincronizado sem confirmação.
- [ ] 6.4 Montar roteiro de demonstração ponta a ponta: selecionar local → ler Marco Zero → localizar ativo → abrir/realizar ordem de serviço → registrar checklist/evidência → consultar dashboard/relatório.
- [ ] 6.5 Corrigir achados, documentar limitações, definir critérios de aceite e publicar a versão de apresentação após validação. Deploy não significa integração oficial nem aceite de campo.

### Trilha separada — itens que só podem ser concluídos com API/contrato oficial

Esta trilha não bloqueia o desenvolvimento das seis fases acima, mas bloqueia a ativação de funcionalidades reais integradas:
- [!] Autenticação de usuários reais com a mesma identidade/conta institucional do SMUP; o canal (aplicativo da SMUP ou bot oficial no Telegram) e o mecanismo técnico ainda precisam ser definidos. O backend deverá validar a resposta oficial e emitir sessão segura.
- [!] Obtenção de identidade, cargo, hierarquia, organização e permissões reais a partir da SMUP; mapear permissões com a equipe responsável.
- [!] Leitura de cadastro e telemetria reais (clientes, unidades, prédios, ativos, sensores, centrais, leituras, alarmes e histórico) conforme endpoints autorizados.
- [!] Sincronização compartilhada de ordens, checklists, ocorrências e evidências, se a SMUP aprovar esses fluxos e disponibilizar contrato/API. Até lá, os registros do piloto são locais ou demonstrativos.
- [!] Integração com Neovero somente se a empresa responsável disponibilizar API/contrato e autorização. O módulo próprio de manutenção pode ser desenvolvido sem isso.

### Contagem e regra de conclusão
- **6 fases de execução**, com **31 entregas/subetapas**: 5 + 6 + 6 + 4 + 5 + 5.
- **8 grupos de locais** no inventário geográfico inicial.
- **1 alvo de teste mobile informado:** Redmi 15C, além de desktop/navegadores.
- **1 trilha separada de dependências externas/API**, com 5 itens acima.
- Nenhuma fase será marcada como concluída apenas por código escrito: exige testes e critérios de aceite correspondentes.
- As quatro etapas internas entregues pela PR #34 permanecem registradas como implementação indoor já mesclada; a validação de campo e os limites descritos na PR continuam pendentes.

---

## 1. Agora — estabilização e validação

Objetivo: garantir que o fluxo atual seja confiável antes de ampliar as funcionalidades.

### Autenticação e primeiro acesso — decisão vigente

- [x] Decisão vigente: usuários reais usam a mesma identidade/conta institucional que usam no SMUP. O canal de entrada (aplicativo da SMUP ou bot oficial no Telegram) ainda não foi definido. Não haverá login independente por e-mail/senha, cadastro público ou seletor de perfil para usuários da operação.
- [x] A SMUP é a fonte de verdade para identidade, cargo, hierarquia, organização e permissões. O SMUPLOC valida e aplica as permissões recebidas; não cria privilégios operacionais nem permite autoelevação.
- [!] O fluxo real depende da definição do canal de entrada e de documentação, autorização, URLs, credenciais e contrato oficial de autenticação SMUP → SMUPLOC.
- [ ] Implementar a validação server-side do código/credencial temporária conforme o contrato oficial, incluindo state, issuer, audience, redirect, expiração e prevenção de replay; emitir sessão própria segura.
- [ ] Aplicar autorização server-side em cada operação e testar isolamento entre organizações.
- [ ] Se houver conta administrativa local para manutenção técnica do SMUPLOC, mantê-la separada dos usuários reais, restrita, auditada e protegida por MFA. Ela nunca será rota alternativa para técnicos ou clientes.
- [x] Nota de compatibilidade documental: propostas antigas de login por e-mail, bootstrap por `BOOTSTRAP_ADMIN_EMAIL`, cadastro independente e papéis/organizações controlados pelo SMUPLOC estão supersedidas e não devem orientar novas implementações.

### Autenticação SMUP e acesso administrativo do SMUPLOC

- [x] Decisão de produto: usuários reais usam a mesma identidade/conta institucional do SMUP; o canal de entrada (aplicativo da SMUP ou bot oficial no Telegram) permanece a definir. Não haverá login independente por e-mail/senha, cadastro público ou seletor de perfil.
- [x] A SMUP é a fonte de verdade para identidade, cargo, hierarquia, organização e permissões. O SMUPLOC consome e aplica essas informações; não permite autoelevação nem escolha manual de privilégios.
- [x] A SMUP realiza a validação de identidade pelo canal e mecanismo oficiais que definir; o SMUPLOC não substitui nem simula essa autenticação.
- [~] PR #33 prepara parte da arquitetura e interface do fluxo, mas permanece aberta/em espera e não está aprovada para merge/publicação como autenticação funcional.
- [!] Definir o canal de entrada e obter documentação, URLs, credenciais, autorização e contrato técnico oficial do fluxo de autenticação SMUP → SMUPLOC.
- [ ] Implementar no backend a validação do código temporário diretamente com a SMUP, incluindo state, issuer, audience, redirect, expiração e prevenção de replay; emitir sessão própria segura.
- [ ] Aplicar autorização server-side em cada operação, com organização e permissões retornadas/confirmadas pela SMUP.
- [ ] Migrar sessão para cookie HttpOnly, Secure e SameSite, com proteção CSRF; não manter token de produção em sessionStorage.
- [ ] Testar usuário válido, usuário desativado, organização incorreta, permissões insuficientes, código expirado/reutilizado, revogação e isolamento multi-organização.
- [ ] Se existir acesso administrativo local para manutenção do SMUPLOC, mantê-lo separado dos usuários comuns, restrito, auditado e protegido por MFA; nunca usá-lo como rota alternativa para usuários da operação.

### Leitura de QR Code e ficha digital
- [x] Leitura de QR Code validada pelo usuário no dispositivo testado; falta repetir no outro tipo de aparelho (computador/celular).
- [x] Confirmar que a leitura de QR Code abre a ficha digital sobre a câmera (validado pelo usuário).
- [x] Testar as seis páginas da ficha em navegador real: Resumo, Monitoramento, Gráficos, Notificações, Calibração e Localização (validado pelo usuário).
- [x] Simular a abertura da ficha e a navegação pelas seis páginas, verificando abas, contador e limites dos botões anterior/próximo.
- [x] Validar pelo usuário a navegação entre as seis páginas e o fechamento da ficha; botões/abas também passaram pela simulação estática.
- [x] Confirmar que a câmera/leitor volta a funcionar depois de fechar a ficha (validado pelo usuário).
- [ ] Testar QR Code desconhecido, inválido, repetido e equipamento sem dados opcionais.
- [x] Alinhar a busca no inventário aos identificadores aceitos pelo leitor (ID, UUID, código, código único, serial, número de série, tag e IDs externos); validar a correspondência em simulação.
- [x] Simular QR desconhecido e conteúdo textual que não é JSON, confirmando que a ficha informa que o cadastro ainda não está vinculado.
- [~] Revisar a experiência em telas pequenas: controles de parede ficaram mais simples e responsivos; falta teste em aparelhos reais.
- [ ] Melhorar mensagens de erro e estados vazios para que o usuário saiba o que aconteceu e como continuar.
- [ ] Verificar se os elementos da ficha continuam funcionando quando faltam informações de certificado, localização ou monitoramento.

### Estabilidade geral
- [ ] Fazer uma revisão dos módulos JavaScript, ordem de carregamento, eventos e referências ao HTML.
- [ ] Verificar erros no console do navegador durante os principais fluxos.
- [x] Conferir a ordem de carregamento dos scripts e confirmar que todos os IDs HTML usados pelo leitor QR, ficha digital e inicialização principal existem no HTML.
- [~] Criar rotina de testes de regressão: CI e testes iniciais de QR, HTML, sintaxe, API e navegação adicionados; execução verde confirmada no commit atual da branch; ampliar cobertura.
- [x] Verificar sintaxe de todos os 14 módulos JavaScript atuais (validação estática; não substitui teste no navegador).
- [x] Documentar como a API deve ser ativada com segurança e como a AR será evoluída; ainda falta um guia operacional de cadastro de equipamentos de teste.

### Situação conhecida
- [x] Corrigida a redeclaração de variável que impedia o módulo do leitor QR de carregar (PR #18).
- [x] Publicação do commit da correção confirmada como `live` no Render.
- [x] Validação prática da câmera, leitura da etiqueta, abertura/navegação da ficha e retomada da câmera após fechar (confirmado pelo usuário na versão publicada anteriormente).
- [!] O deploy publicado não equivale a um teste funcional em todos os navegadores e celulares.

## 2. Próximas etapas — evolução planejada

### Reconhecimento de dispositivos por assinatura do QR Code
- [x] Implementar reconhecimento automático da categoria UC pela combinação observada: `www.smupweb.com.br`, `EL5200.05VUSB` e `correntout2000mA` (regra implementada na branch; significado técnico dos campos ainda precisa ser confirmado).
- [x] Implementar reconhecimento automático da categoria UC HYB quando o conteúdo lido for exatamente `wifismup` (regra implementada na branch; o conteúdo é tratado como senha do Access Point, não como ID individual).
- [ ] Validar no navegador, com etiquetas reais, as regras de reconhecimento da UC e da UC HYB.
- [!] Não confundir reconhecimento da categoria com cadastro automático de uma unidade: a criação individual ainda exige ID único e fluxo de confirmação.
- [ ] Descobrir e documentar a assinatura QR dos dispositivos US.
- [!] Cadastro automático de uma unidade individual ainda depende de identificador único: os dados conhecidos da UC não incluem número de série confirmado e o QR da UC HYB contém somente a senha do Access Point. A senha é tratada como informação sensível e não é usada como ID nem exibida na ficha.
- [~] Criar fluxo de cadastro provisório a partir de assinatura reconhecida, com confirmação do técnico, ID local gerado e posicionamento pendente; QR compartilhado ainda exige confirmação humana.
- [ ] Após obter identificadores individuais confiáveis, automatizar vínculo definitivo e evitar duplicidades.

### Cadastro e ficha dos ativos
- [ ] Padronizar o cadastro de qualquer ativo físico: nome, categoria, fabricante, modelo, código, cliente, unidade, prédio, andar, setor e ambiente.
- [ ] Diferenciar claramente **ativo/localizável** de **dispositivo monitorado**.
- [ ] Permitir anexar fotos, manuais, documentos e certificados ao cadastro.
- [ ] Melhorar a ficha QR para apresentar informações conforme o tipo de ativo e o nível de acesso.
- [ ] Definir um identificador único e estável para cada ativo, independente da descrição impressa no QR Code.

### Certificados e calibração
- [ ] Definir os campos de calibração: número do certificado, laboratório, data, validade e resultado.
- [ ] Permitir visualizar e abrir o PDF do certificado na ficha do equipamento.
- [ ] Exibir claramente quando o certificado estiver ausente, vencido ou próximo do vencimento.
- [ ] Planejar histórico de certificados e calibrações, quando houver dados disponíveis.

### Dados, persistência e integração SMUP
- [~] Fonte central de dados: esquema PostgreSQL, API própria inicial e cliente frontend opcional criados; login e sincronização continuam bloqueados até publicar/testar API e banco. A interface não deve simular um login funcional antes disso.
- [~] Backend inicial com Express, JWT, papéis, isolamento por organização, validação e auditoria implementado; criação administrativa de usuários adicionada; redefinição de acesso, testes de integração e publicação pendentes.
- [ ] Sincronização autenticada entre dispositivos. Cliente API carregado, mas ainda sem sincronização automática; preservar modo local e exportação/importação até validar migração.
- [!] Integração com API oficial SMUP adiada conforme decisão do projeto.
- [ ] Integrar dados de monitoramento da SMUP: leituras, temperatura, umidade, sinal, histórico e atualização mais recente, conforme disponibilidade da API.
- [ ] Integrar alarmes, notificações e ocorrências, respeitando permissões.
- [ ] Evitar duplicar no SMUPLOC funções já oferecidas pelo smuPweb: o SMUPLOC deve acrescentar localização, orientação e contexto espacial.
- [ ] Planejar funcionamento com conexão instável, fila offline e resolução de conflitos.

### Plantas e navegação indoor
- [ ] Padronizar cadastro de clientes, locais, prédios, andares, plantas, setores e ambientes.
- [ ] Permitir posicionar ativos cadastrados na planta baixa.
- [ ] Calibrar a escala da planta com medidas reais.
- [ ] Cadastrar QR Codes como marcos espaciais com posição conhecida.
- [ ] Permitir que o usuário defina ou corrija manualmente sua posição.
- [~] Melhorar a orientação até um ativo: roteador A* em grade, desenho de obstáculos por dois pontos e rota visual evitando paredes cadastradas implementados; controles de largura no painel e bloqueio do arraste durante o desenho adicionados; falta validar em plantas reais e calibrar escala.
- [ ] Testar a navegação em locais reais, medir o erro de posicionamento e verificar rotas com paredes/portas reais.

### Itens de maior esforço — precisam de projeto técnico e decisões antes de implementar

Estes itens não são pequenas correções. Precisam de arquitetura, testes e/ou dependências externas; devem ser analisados em etapas antes de começar a codificação:

- [~] **Backend compartilhado e sincronização:** esquema PostgreSQL, API Express, login JWT, perfis, isolamento por organização, auditoria, listagem/criação de usuários e cliente API opcional implementados em código; faltam interface de login, sincronização real, testes com banco, infraestrutura e migração com backup.
- [!] **Integração com a API oficial SMUP:** deliberadamente adiada; não iniciar nesta fase.
- [~] **Cadastro automático seguro:** reconhecimento de categoria e cadastro provisório com confirmação humana implementados; vínculo definitivo ainda depende de identificador individual e regras para QR compartilhado.
- [~] **Navegação indoor confiável:** A* e cadastro manual de obstáculos implementados em código; falta estrutura completa por pavimento, portas/áreas restritas, escala real e validação de campo.
- [~] **AR ancorada no ambiente:** diagnóstico de compatibilidade e documento técnico `docs/AR-ROADMAP.md` implementados; sessão AR, hit-test, ancoragem persistente e reconhecimento de planos/profundidade continuam pendentes.
- [~] **Experiência mobile:** reforçar alvos de toque, rolagem, foco acessível e comportamento do painel em telas pequenas; controles de obstáculos simplificados; testes em aparelhos/navegadores reais ainda pendentes.
- [~] **Testes automatizados de regressão:** CI verde confirmado no commit atual; testes iniciais de QR, sintaxe, integridade HTML, cliente API e A* adicionados; ampliar cobertura de cadastro, ficha, planta, API real e persistência.

## 3. Futuro — recursos avançados

### Realidade aumentada (AR)
- [x] Documentar arquitetura, limites e matriz de testes em `docs/AR-ROADMAP.md`.
- [~] Diagnóstico de compatibilidade WebXR/câmera/sensores/WebGL sem solicitar permissões; sessão AR ancorada e integração ARCore/ARKit continuam pendentes.
- [ ] Ancorar marcadores e fichas de ativos em posições físicas reconhecidas pela câmera.
- [ ] Avaliar reconhecimento de paredes, planos, profundidade e obstáculos em dispositivos compatíveis.
- [ ] Criar uma experiência de orientação visual que indique o caminho até o ativo.
- [ ] Implementar alternativas para celulares sem suporte aos recursos avançados de AR.

### Localização e precisão
- [ ] Combinar marcos QR cadastrados com sensores do celular para corrigir deriva de movimento.
- [ ] Avaliar sensores adicionais, como Bluetooth beacons, UWB ou infraestrutura disponível no cliente.
- [ ] Comparar precisão, custo, consumo de bateria e compatibilidade das tecnologias.
- [ ] Criar ferramentas para medir e registrar a precisão em diferentes ambientes.

### Rotas e inteligência espacial
- [ ] Criar rotas entre a posição do usuário e o ativo desejado.
- [ ] Considerar paredes, portas, corredores, áreas restritas e obstáculos.
- [ ] Permitir rotas por andar e orientação entre pavimentos.
- [ ] Avaliar rotas acessíveis e restrições específicas de cada ambiente.

## 4. Ideias futuras — explorar antes de assumir compromisso

- [ ] Modo de onboarding para visitantes, novos funcionários e prestadores de serviço.
- [ ] Perfis e permissões diferentes para técnicos SMUP, manutenção, calibração, funcionários e visitantes.
- [ ] Histórico de intervenções e anotações de campo por ativo.
- [ ] Registro de fotos do local e observações feitas durante uma visita.
- [ ] Alertas de certificado vencendo e manutenção preventiva.
- [ ] Busca por linguagem natural: por exemplo, “encontrar o freezer do laboratório de microbiologia”.
- [ ] Leitura de QR para abrir instruções de segurança e procedimentos do equipamento.
- [ ] Painel administrativo para gerenciar vários clientes, unidades e prédios.
- [ ] Importação de plantas e cadastros a partir de planilhas.
- [ ] Modo offline para consultar plantas e dados previamente sincronizados.
- [ ] Relatórios de ativos sem localização, com cadastro incompleto ou com documentação vencida.
- [ ] Mapa de calor de ativos e áreas com maior concentração de equipamentos.
- [ ] Integração com sistemas de chamados e manutenção, caso existam APIs autorizadas.
- [ ] Avaliar uso de visão computacional para reconhecer equipamentos e apoiar o cadastro, sempre com confirmação do usuário.

## 5. Princípios do produto

1. **O SMUPLOC localiza e orienta.** O smuPweb continua sendo a referência para o monitoramento já existente.
2. **Qualquer ativo pode ser localizado.** Nem todo ativo precisa ser um dispositivo monitorado pela SMUP.
3. **QR identifica; cadastro espacial localiza.** O QR Code identifica o ativo. A posição física precisa estar cadastrada ou ser determinada por um recurso de localização.
4. **Dados reais não podem ser simulados como se fossem reais.** Enquanto a API não estiver integrada, a interface deve indicar claramente dados indisponíveis ou de demonstração.
5. **Compatibilidade importa.** Recursos avançados de câmera e AR devem ter alternativas para aparelhos incompatíveis.
6. **Validar antes de expandir.** Priorizar testes em ambientes reais antes de adicionar camadas complexas.

## 6. Dependências e limitações conhecidas

- A integração com a API oficial da SMUP ainda não foi realizada. Depende de documentação, credenciais e autorização.
- O projeto atual é publicado como site estático e utiliza armazenamento local no navegador para os dados locais. Isso não substitui um backend compartilhado.
- A ficha com aparência 3D é uma apresentação visual; ainda não significa que o painel esteja ancorado espacialmente no ambiente por AR.
- A leitura de QR Code não determina, sozinha, a posição do usuário nem a posição do ativo.
- Precisão indoor depende de marcos conhecidos, sensores, calibração e validação no local.
- Disponibilidade de profundidade, rastreamento e AR varia conforme aparelho, sistema operacional e navegador.

---

**Regra de manutenção:** quando uma ideia nova surgir, registrá-la em “Ideias futuras”. Quando houver decisão de implementar, movê-la para “Próximas etapas” ou “Agora”, conforme prioridade. Marcar como concluída somente depois de validar o resultado.
