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
