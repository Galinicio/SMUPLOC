# SMUPLOC — Roadmap anotado para leitura

> **Este documento é para entender o projeto sem precisar conhecer programação.**
> Atualizado em 30/11/2026, horário de Brasília, após conferir o GitHub, os workflows, a configuração do Render e o histórico de deploys.

## Como ler as anotações

- **[DECISÃO APROVADA]**: requisito já definido para o SMUPLOC; não é uma sugestão minha.
- **[ENTREGUE]**: está no repositório ou foi publicado, conforme a evidência indicada.
- **[EM ANDAMENTO]**: há código ou configuração, mas ainda falta comprovar o funcionamento completo.
- **[PENDÊNCIA]**: falta fazer ou validar.
- **[MINHA SUGESTÃO]**: recomendação de engenharia para reduzir risco, retrabalho ou trabalho manual.
- **[DEPENDE DE VOCÊ]**: ação que exige acesso à sua conta ou decisão sua.

---

## 1. Onde o projeto está hoje

O SMUPLOC tem uma base web publicada e já recebeu as primeiras funções de ambiente interno, navegação e operação local/offline. Também começamos a automatizar testes, integração de código e publicação.

**Atenção à diferença entre GitHub e aplicativo publicado:** a branch `main` já recebeu as PRs #37, #38 e #39, mas o último deploy Render confirmado como `live` ainda corresponde ao commit da PR #36. As PRs #37–#39 tratam de documentação e automação, não de novas telas ou funções de operação.

### Entregas confirmadas

| PR | O que mudou | Estado conferido |
|---|---|---|
| [#32](https://github.com/Galinicio/SMUPLOC/pull/32) | Corrige a rolagem/corte da tela de login no celular. | **Mesclada** |
| [#34](https://github.com/Galinicio/SMUPLOC/pull/34) | Modelo espacial, editor de ambientes, grafo de navegação, localização assistida e base PWA/offline. | **Mesclada**; validação real pendente |
| [#35](https://github.com/Galinicio/SMUPLOC/pull/35) | Roadmap do piloto e regras de escopo. | **Mesclada** |
| [#36](https://github.com/Galinicio/SMUPLOC/pull/36) | Roteiro guiado de 19 testes, glossário e guia para iniciantes. | **Mesclada e publicada** |
| [#37](https://github.com/Galinicio/SMUPLOC/pull/37) | Atualização do roadmap após as entregas anteriores. | **Mesclada** |
| [#38](https://github.com/Galinicio/SMUPLOC/pull/38) | Merge automático limitado após CI verde. | **Mesclada**; teste ponta a ponta do auto-merge ainda pendente |
| [#39](https://github.com/Galinicio/SMUPLOC/pull/39) | Disparo do Render via GitHub Actions após CI verde. | **Mesclada**; falta cadastrar o segredo do Deploy Hook |
| [#40](https://github.com/Galinicio/SMUPLOC/pull/40) | Roadmap anotado para leitura e revisão do CI/CD. | **Mesclada automaticamente após CI verde**; run `46546714421` terminou com sucesso. |
| [#41](https://github.com/Galinicio/SMUPLOC/pull/41) | Corrige a anotação de validação do auto-merge. | **Mesclada automaticamente após CI verde**; run `46547052891` terminou com sucesso. |
| [#40](https://github.com/Galinicio/SMUPLOC/pull/40) | Roadmap anotado para leitura e revisão do CI/CD. | **Mesclada automaticamente após CI verde**; run `46546714421` terminou com sucesso. |

**[ENTREGUE] Testes automatizados:** na CI da PR #36, foram confirmados 77 testes aprovados e 0 falhas. As PRs #37, #38 e #39 também tiveram suas execuções de CI concluídas com sucesso.

**[PENDÊNCIA] Testes reais:** o roteiro de 19 etapas ainda precisa ser executado em navegador e no Redmi 15C. O roteiro ajuda a testar e registra sua confirmação; ele não prova sozinho que uma câmera, QR ou modo offline funcionou corretamente.

---

## 2. Automação: o que funciona e o que ainda falta

### O fluxo que estamos construindo

`PR → testes automáticos → merge elegível → CI na main → disparo do Render → verificação da publicação`

| Parte | Situação | Explicação |
|---|---|---|
| Testes na PR | **Ativo** | GitHub executa `npm install` e `npm run check`. |
| Merge automático | **Validado em dois testes controlados** | As PRs documentais #40 e #41 passaram na CI e foram mescladas automaticamente; mudanças críticas continuam com revisão manual. |
| Proteção de mudanças críticas | **Implementada no workflow** | Workflows, backend, autenticação, segurança, cliente de API e núcleo offline ficam para revisão manual. |
| Disparo de deploy Render | **Implementado, bloqueado por segredo** | O workflow existe, mas falhou porque `RENDER_DEPLOY_HOOK_URL` não está cadastrado. |
| Confirmar publicação `live` | **Ainda não automatizado** | O workflow solicita o deploy, mas não acompanha o Render até o fim nem testa o endereço publicado. |

### Validação observada do merge automático

- [x] A PR documental #40 passou na CI.
- [x] O job `auto-merge` da execução `46546714421` terminou com sucesso.
- [x] Na PR #41, o job `auto-merge` da execução `46547052891` também terminou com sucesso e registrou o merge automaticamente.
- [x] A PR #40 foi integrada automaticamente na `main` pelo commit `81cbd79d47ced9a16044fabdb9200503848a9efe`.
- [!] Os dois testes foram documentais/rotineiros; não autorizam mesclar automaticamente mudanças críticas.

### [DECISÃO IMPORTANTE] Como o merge automático está limitado

O workflow atual só aceita PRs do próprio repositório, abertas por `Galinicio`, direcionadas à `main`, não marcadas como draft e com o mesmo commit que passou na CI. Também respeita etiquetas como `manual-merge`, `hold` e `external-dependency`.

Ele não mescla automaticamente mudanças em:
- `.github/workflows/`, `server/` e `render.yaml`;
- arquivos de autenticação, autorização, segurança, Telegram, sessão e permissões;
- cliente da API e núcleo de operação offline;
- branch de autenticação SMUP/Telegram enquanto não existir contrato oficial.

**[MINHA SUGESTÃO]** Manter esse limite. Automatizar uma alteração de cor ou texto é diferente de automatizar uma mudança em autenticação, permissões, dados ou infraestrutura.

**[MINHA SUGESTÃO]** Antes de abrir o repositório para outros colaboradores, mudar a regra para exigir uma etiqueta explícita `auto-merge`. Hoje, para PRs do próprio proprietário que não entram nas exceções, o merge pode ocorrer sem uma aprovação humana adicional.

### [DEPENDE DE VOCÊ] Uma configuração necessária para o Render

1. Abrir o [serviço SMUPLOC no Render](https://dashboard.render.com/static/srv-dc4u3k3l550s73ao7mcg).
2. Nas configurações do serviço, criar/copiar o **Deploy Hook**.
3. Abrir [GitHub → Secrets and variables → Actions](https://github.com/Galinicio/SMUPLOC/settings/secrets/actions).
4. Criar um segredo chamado exatamente `RENDER_DEPLOY_HOOK_URL`.
5. Colar a URL do Deploy Hook como valor. **Não envie essa URL no chat e não a coloque em arquivos do projeto.**

Esse é o bloqueio conhecido para o disparo automático. Depois de cadastrado, o workflow pode ser testado no próximo commit aprovado.

**[MINHA SUGESTÃO]** Depois que o primeiro hook funcionar, conferir se o Render também dispara um deploy nativo. Se publicar duas vezes o mesmo commit, desligar o Auto-Deploy nativo e deixar o GitHub Actions como único responsável pelo disparo.

**[MINHA SUGESTÃO]** Na etapa seguinte, adicionar uma chave de API do Render como segredo para acompanhar o deploy até `live` e fazer testes HTTP automáticos. Não precisamos compartilhar essa chave no chat.

---

## 3. Prioridades recomendadas

Esta é minha ordem sugerida de trabalho. Ela complementa as seis fases e as 31 entregas do [roadmap principal](../ROADMAP.md), sem apagá-las ou alterar as decisões já aprovadas.

### Prioridade 0 — Fechar a automação de publicação

- [x] Workflow de CI do GitHub.
- [x] Workflow de merge automático restrito.
- [x] Workflow de disparo de deploy Render depois da CI.
- [ ] Cadastrar o segredo `RENDER_DEPLOY_HOOK_URL`.
- [ ] Fazer um teste real: PR → CI → merge → deploy Render.
- [ ] Confirmar que o Render publica exatamente o SHA aprovado.
- [ ] Adicionar polling até `live` e smoke tests HTTP.
- [ ] Configurar proteção de branch `main`: PR obrigatória, check `test`, sem force-push.

**Por que vem primeiro?** Porque não adianta acelerar o desenvolvimento se cada entrega ainda depende de alguém lembrar de publicar e conferir manualmente.

### Prioridade 1 — Testar o que já foi construído

- [ ] Abrir o aplicativo no computador e seguir o roteiro de 19 etapas.
- [ ] Repetir no Redmi 15C: toque, rolagem, orientação retrato, câmera e QR.
- [ ] Instalar/abrir como PWA, desligar a internet e confirmar que a tarefa local continua disponível.
- [ ] Exportar o relatório JSON do roteiro e revisar cada etapa.
- [ ] Corrigir os problemas encontrados antes de chamar a experiência de pronta para campo.

**[MINHA SUGESTÃO]** Não avançar para recursos complexos de localização/AR antes de validar o caminho simples: selecionar o ambiente, ler o Marco Zero, encontrar o ativo e conseguir voltar ao ponto correto.

### Prioridade 2 — Concluir o inventário geográfico

- [ ] Fazer o mapa externo realmente exibir os marcadores dos locais.
- [ ] Consolidar os oito grupos definidos: Oncoclínicas, Sabin, Rede D'Or, Aeroporto de Brasília, Coco Bambu, HCB, HUB e laboratório da Polícia Federal.
- [ ] Extrair individualmente as unidades Sabin do DF e Entorno, conferindo endereço, duplicidade e situação atual.
- [ ] Distinguir local público mapeado, local informado pelo usuário e cliente SMUP confirmado.
- [ ] Permitir busca, filtros e abertura dos detalhes da unidade.

**[IMPORTANTE]** Uma clínica aparecer no mapa não prova que é cliente SMUP. Só marcar como cliente confirmado após validação autorizada.

### Prioridade 3 — Construir a gestão técnica/manutenção

- [ ] Cadastro de ativos/equipamentos e vínculo com cliente, unidade e ambiente.
- [ ] Ordens de serviço com responsável, prioridade, prazo, status e histórico.
- [ ] Manutenção preventiva e agenda.
- [ ] Checklists configuráveis por tipo de equipamento/serviço.
- [ ] Fotos, documentos e evidências, com armazenamento local/offline no piloto.
- [ ] Relatórios de execução e histórico por ativo.

**[MINHA SUGESTÃO]** Fazer primeiro um fluxo completo de ordem de serviço em dados fictícios. Depois ampliar para agendas, relatórios e integrações.

### Prioridade 4 — Consolidar dashboard e demonstração IoT

- [ ] Dados fictícios claramente identificados.
- [ ] Indicadores de temperatura, umidade, sensores, centrais e conectividade.
- [ ] Gráficos históricos e alertas demonstrativos.
- [ ] Filtros por cliente, unidade, setor e ambiente.
- [ ] Abrir o ativo correto ao clicar nos cartões e gráficos.
- [ ] Manter o SMUPLOC somente leitura para hardware.

### Prioridade 5 — Backend, banco e integrações oficiais

- [ ] Decidir e preparar backend e banco para dados compartilhados.
- [ ] Implementar autorização server-side e isolamento por organização.
- [ ] Preparar sincronização offline/online com idempotência e resolução de conflitos.
- [ ] Aguardar contrato, credenciais e autorização da API oficial da SMUP.
- [ ] Integrar o fluxo oficial de autenticação SMUP → SMUPLOC; o canal (aplicativo da SMUP ou bot oficial no Telegram) ainda precisa ser definido.
- [ ] Só então habilitar autenticação e dados operacionais reais.

**[DECISÃO APROVADA]** Usuários reais devem usar a mesma identidade/conta e autenticação institucional que usam no SMUP. O canal de entrada (aplicativo da SMUP ou bot oficial no Telegram) ainda não foi definido. A SMUP é a fonte da verdade para identidade, cargo, hierarquia, organização e permissões. A PR #33 continua em espera até haver decisão e contrato oficial.

**[IMPORTANTE]** O Render atual é um Static Site. Publicar o site não cria backend, banco nem sincronização multiusuário.

---

## 4. O que não devemos fazer agora

- Não inventar endpoints, credenciais ou respostas da API SMUP.
- Não ativar autenticação real sem o fluxo oficial.
- Não tratar QR como prova de identidade.
- Não chamar os pontos geográficos de clientes confirmados sem validação.
- Não usar dados de pacientes ou informações reais de saúde em testes.
- Não enviar comandos a sensores ou centrais; o SMUPLOC permanece somente leitura.
- Não tratar CI verde ou deploy `live` como prova de aceite em campo.

---

## 5. Decisões e sugestões que merecem sua leitura

| Tipo | Tema | Minha recomendação |
|---|---|---|
| **Ação sua** | Segredo do Deploy Hook | Cadastrar `RENDER_DEPLOY_HOOK_URL` no GitHub, sem compartilhar o valor. |
| **Segurança** | Proteção da `main` | Exigir PR e CI verde; bloquear force-push. |
| **Automação** | Merge automático | Manter automático para mudanças rotineiras, com exceções críticas; considerar etiqueta `auto-merge` explícita. |
| **Qualidade** | Testes | Adicionar teste real de navegador automatizado, sem abandonar o teste físico no Redmi 15C. |
| **Deploy** | Verificação | Fazer o workflow aguardar `live` e testar a página publicada, não apenas disparar o hook. |
| **Produto** | Escopo | Priorizar fluxo indoor confiável, mapa externo validado e ordem de serviço antes de AR avançada. |
| **Infraestrutura** | Backend | Não provisionar banco/backend até a necessidade e o contrato de sincronização estarem claros. |

---

## 6. Glossário rápido

- **PR (Pull Request):** proposta de mudança no código para entrar na versão principal.
- **main:** branch principal do projeto.
- **CI:** testes automáticos executados pelo GitHub.
- **Merge:** integração da PR na branch principal.
- **Deploy:** publicação de uma versão no servidor.
- **Deploy Hook:** URL secreta que autoriza iniciar um deploy no Render.
- **SHA:** identificador único de um commit; permite conferir exatamente qual versão passou nos testes e foi publicada.
- **PWA:** aplicativo web que pode ser instalado e ter recursos offline.
- **API:** interface oficial para sistemas trocarem dados.
- **Backend:** parte do sistema que roda no servidor e aplica regras, autenticação e persistência compartilhada.
- **Smoke test:** teste rápido depois do deploy para confirmar que a versão publicada responde e carrega os arquivos essenciais.

---

## 7. Critério para chamar o piloto de pronto

O piloto só deve ser considerado pronto para apresentação operacional quando:
1. a CI passar;
2. o merge e o deploy automático estiverem comprovados;
3. o Render estiver `live` no SHA correto;
4. os fluxos principais forem testados em computador e no Redmi 15C;
5. câmera, QR, PWA e operação offline forem verificados;
6. os dados de demonstração estiverem claramente identificados;
7. as limitações de API, autenticação e sincronização estiverem visíveis e documentadas.

**Minha conclusão:** o projeto já tem uma base importante e o caminho de automação está quase completo, mas não vou chamar a publicação de totalmente automática até o segredo do Deploy Hook ser cadastrado e o fluxo CI → Render ser comprovado em uma execução real.
