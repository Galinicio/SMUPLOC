# Pipeline automático do SMUPLOC

> Estado conferido em 30/11/2026, horário de Brasília. Este documento descreve o que está no repositório e o que ainda precisa de configuração externa.

## Fluxo pretendido

1. Uma PR é aberta ou atualizada.
2. O GitHub executa `.github/workflows/ci.yml`: `npm install` e `npm run check`, que valida o frontend sem iniciar a API nem exigir banco de dados.
3. Quando a CI de uma PR termina com sucesso, `.github/workflows/auto-merge.yml` avalia se ela pode ser mesclada automaticamente.
4. Uma PR elegível é integrada via squash na `main`.
5. O push na `main` dispara novamente a CI.
6. Depois da CI da `main` terminar com sucesso, `.github/workflows/render-deploy.yml` solicita ao Render o deploy do SHA aprovado, pelo Deploy Hook.
7. **Ainda falta** confirmar que o Render ficou `live` no SHA esperado. O workflow atual ainda não faz polling do deploy nem smoke test HTTP.

## CI e auto-merge

O auto-merge só considera PRs:
- abertas no próprio repositório, sem origem em fork;
- criadas pelo usuário proprietário `Galinicio`;
- destinadas à branch `main`;
- não marcadas como draft;
- cujo SHA é exatamente o SHA que passou na CI;
- sem etiquetas `hold`, `manual-merge`, `do-not-merge` ou `external-dependency`.

Exigem revisão manual:
- alterações em `.github/workflows/`, `server/` ou `render.yaml`;
- mudanças em `js/auth-ui.js`, `js/api-client.js`, `js/offline-core.js`, `js/offline-ops.js`;
- arquivos cujos caminhos indiquem autenticação, autorização, permissões, segurança, Telegram, tokens ou sessões;
- a branch `feat/smup-telegram-auth-adapter`, enquanto não houver contrato/API oficial da SMUP.

**Importante:** para mudanças rotineiras elegíveis, o workflow faz o merge sem uma aprovação humana adicional. Caso se prefira revisar todas as PRs antes do merge, a regra deve ser alterada para exigir uma etiqueta explícita `auto-merge` em vez de liberar por padrão as mudanças elegíveis.

O workflow usa `workflow_run`, não faz checkout nem executa código da PR com permissões elevadas, e confere o SHA e os checks antes de mesclar.

### Validação do frontend e backend separado

- `npm run dev` ou `npm start` serve a demonstração local em `http://127.0.0.1:4173`, sem iniciar a API nem precisar de PostgreSQL.
- `npm run check` e `npm run check:frontend` executam os testes do frontend; esse é o escopo do CI.
- `npm run backend:start` inicia a API antiga explicitamente. `npm run check:backend` valida apenas a sintaxe do servidor e o schema; esses comandos não fazem parte do fluxo de validação do frontend.
- `npm test` continua disponível para executar a suíte completa, inclusive os testes do schema.

### Validação ponta a ponta do auto-merge

- [x] A PR documental #40 passou na CI e foi mesclada automaticamente pelo workflow.
- [x] Execução do GitHub Actions `46546714421`: job `auto-merge` concluído com sucesso em 30/11/2026 (horário de Brasília).
- [x] PR #41 também foi mesclada automaticamente; execução `46547052891`, job `auto-merge` concluído com sucesso e commit `9a72755740a9795138357eba9e157433b3018fd6`.
- [x] As execuções `skipped` observadas nos eventos de `push` são esperadas: o job só processa execuções da CI associadas a `pull_request`.
- [!] O teste validou uma PR documental rotineira. Mudanças críticas continuam deliberadamente fora do merge automático.

## Deploy Render — configuração atual

O serviço `smuploc-piloto` está configurado assim:

- Tipo: Static Site.
- Repositório: `Galinicio/SMUPLOC`.
- Branch: `main`.
- Auto-Deploy: ligado.
- Gatilho nativo: `checksPass`.

Apesar dessa configuração, não foi observado um deploy automático após os commits recentes. Por isso, o projeto também usa o workflow `.github/workflows/render-deploy.yml` com Deploy Hook.

### Única configuração obrigatória que falta

1. Abra o [serviço SMUPLOC no Render](https://dashboard.render.com/static/srv-dc4u3k3l550s73ao7mcg).
2. Em Settings/Deploy, crie ou copie o **Deploy Hook** do serviço.
3. Abra [GitHub → Settings → Secrets and variables → Actions](https://github.com/Galinicio/SMUPLOC/settings/secrets/actions).
4. Crie um **Repository secret** com o nome exato `RENDER_DEPLOY_HOOK_URL`.
5. Cole a URL do Deploy Hook como valor. Não coloque essa URL no código, em issues ou em mensagens.

O URL do hook é uma credencial capaz de iniciar deploys. Se for exposto, regenere-o no Render e substitua o segredo.

### O que o workflow de deploy faz e não faz

- Só executa após `SMUPLOC CI` concluir com sucesso em um push para `main`.
- Confirma que a branch `main` ainda aponta para o mesmo SHA aprovado, evitando deploy de versão ultrapassada.
- Chama o Deploy Hook com `ref=<SHA aprovado>`.
- Considera HTTP 200 como deploy aceito e HTTP 202 como deploy enfileirado.
- **Não** considera a resposta do hook como prova de publicação concluída.
- **Ainda não** acompanha o deploy até `live` nem testa a página publicada.

Depois de o hook funcionar, verificar se o Auto-Deploy nativo também inicia uma segunda publicação. Se houver deploy duplicado, desligar o Auto-Deploy nativo e manter o workflow do GitHub como único responsável pelo disparo.

## Proteção recomendada da branch `main`

Configurar nas regras da branch:
- exigir Pull Request para alterar `main`;
- exigir o check `test` antes do merge;
- bloquear force-push e exclusão da branch;
- permitir bypass apenas para uma emergência deliberada e documentada.

A integração atual não conseguiu consultar o endpoint de branch protection; portanto, esta regra precisa ser conferida no GitHub.

## Próximas melhorias recomendadas

1. Adicionar acompanhamento automático do deploy Render até o estado `live`, usando um segredo `RENDER_API_KEY` se necessário.
2. Adicionar smoke tests HTTP na publicação: página inicial, manifesto PWA e arquivos essenciais.
3. Trocar `npm install` por `npm ci` na CI, pois o repositório possui `package-lock.json`, para instalação reprodutível.
4. Adicionar testes de navegador automatizados para fluxos críticos. Os testes atuais são Node.js e não substituem validação real em Android.
5. Enviar notificação clara se CI, merge ou deploy falhar.

## Limites que continuam humanos

- Testes físicos no Redmi 15C: câmera, QR, toque, instalação PWA e modo avião.
- Revisão de mudanças críticas de autenticação, backend, segurança e infraestrutura.
- Integração da autenticação oficial SMUP (canal ainda a definir) e sincronização multiusuário, dependentes de contrato, autorização e credenciais oficiais.
- Aceite operacional do piloto. CI verde e deploy `live` não comprovam sozinho o uso em campo.
