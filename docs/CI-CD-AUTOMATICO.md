# Pipeline automático do SMUPLOC

## Fluxo esperado

1. Uma PR é aberta ou atualizada.
2. O GitHub executa `.github/workflows/ci.yml` (`npm install` e `npm run check`).
3. Quando a CI termina com sucesso, `.github/workflows/auto-merge.yml` avalia a PR.
4. PRs elegíveis são mescladas via squash na `main`.
5. O Render acompanha a `main` e publica automaticamente o commit integrado.

## Limites de segurança do merge automático

A automação somente considera PRs:
- abertas no próprio repositório (não forks);
- criadas pelo usuário proprietário `Galinicio`;
- destinadas à branch `main`;
- não marcadas como draft;
- cujo commit atual corresponde exatamente ao commit que passou na CI;
- sem etiquetas `hold`, `manual-merge`, `do-not-merge` ou `external-dependency`.

A automação não mescla:
- a branch `feat/smup-telegram-auth-adapter`, que aguarda contrato/API oficial da SMUP;
- alterações em workflows do GitHub, no backend, em `render.yaml`, no cliente de API, no núcleo offline ou nos arquivos críticos de autenticação/segurança. Essas mudanças exigem revisão manual.

A automação não executa código da PR no contexto privilegiado: utiliza o evento `workflow_run` depois da conclusão da CI e consulta a PR pela API do GitHub.

## Configuração única restante no Render

O serviço `smuploc-piloto` está vinculado à branch `main` e com Auto-Deploy ligado, mas está atualmente em `On Commit`. Para só publicar depois de todos os checks passarem, altere em Render → serviço → Settings → Auto-Deploy para **After CI Checks Pass**.

Depois dessa mudança, a sequência fica CI verde → merge automático de PR elegível → deploy automático do Render. A configuração do serviço Render deve ser confirmada no Dashboard; a integração atual do Render MCP não oferece uma ação para alterar esse campo.

## O que continua exigindo validação humana

- Testes em aparelho físico, câmera, QR, PWA e modo avião.
- Integrações que dependem de contrato, credenciais e autorização externas.
- Revisão de alterações classificadas como críticas acima.
- Verificação de que o deploy terminou em `live`; a execução do pipeline não deve ser confundida com aceite de campo.

## Deploy Render disparado pelo GitHub Actions

O serviço atual não disparou um novo deploy após commits recentes na `main`, apesar de CI verde e do gatilho `checksPass`. Para não depender da entrega de webhooks do Git provider, o repositório inclui também `.github/workflows/render-deploy.yml`.

A automação:
- só roda depois do workflow `SMUPLOC CI` terminar com sucesso em um push para `main`;
- confirma pela API do GitHub que a `main` ainda aponta para o mesmo SHA aprovado;
- chama o Deploy Hook com o parâmetro `ref` fixado nesse SHA;
- aceita respostas Render HTTP 200 (deploy iniciado) ou 202 (deploy enfileirado); isso não significa que o deploy já ficou `live`.

### Configuração única do segredo

1. No Render, abra o serviço `smuploc-piloto` → Settings → seção **Deploy Hook** (ou Deploy → Deploy Hook, conforme a interface).
2. Crie/ copie o URL secreto do hook. Não o publique, não o coloque no código e não o envie no chat.
3. No GitHub, abra o repositório → Settings → Secrets and variables → Actions → New repository secret.
4. Crie exatamente o nome `RENDER_DEPLOY_HOOK_URL` e cole o URL do hook como valor.
5. Depois de adicionar o segredo, reexecute a execução que falhou por ausência dele ou faça o próximo merge aprovado; o fluxo então será automático.

Como o GitHub Actions passa a comandar os deploys após CI, a configuração nativa do Render pode ficar em `Off` para evitar deploy duplicado quando a fonte Git também estiver conectada. O Deploy Hook continua funcionando com esse ajuste.

**Segurança:** o URL do Deploy Hook é uma credencial capaz de iniciar deploys. Se for exposto, regenere-o no Render e atualize o segredo do GitHub.

