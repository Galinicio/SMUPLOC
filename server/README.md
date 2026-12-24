# Backend do SMUPLOC

Backend Node.js/Express que intermedeia consultas somente leitura à nuvem SMUP e, separadamente, poderá persistir recursos próprios do SMUPLOC.

## Limites de segurança

- A nuvem SMUP continua sendo a autoridade de login, identidade e permissões.
- O formulário do piloto encaminha a credencial individual diretamente ao endpoint oficial de login da SMUP. Isso não é SSO/OIDC: é um fluxo de sessão individual baseado no endpoint documentado, cuja utilização externa ainda precisa de autorização formal da SMUP.
- A senha não é persistida. Após o login, o backend mantém somente o TOKEN_SESSION na memória do processo e o associa a um identificador aleatório enviado ao navegador em cookie HttpOnly, Secure em produção e SameSite=Strict.
- O navegador nunca recebe TOKEN_SESSION nem envia Bearer token. Não existe credencial SMUP compartilhada em variável de ambiente.
- Sessões são voláteis: reinício do processo encerra as sessões. O piloto usa memória local do processo e não deve ser escalado para múltiplas instâncias sem um desenho de sessão aprovado.
- O proxy só libera listagem e dados atuais em GET. Antes de consultar um ID_OBJ recebido do QR, o backend confirma que ele consta na lista devolvida àquela sessão.
- CPF, telefone, caminhos de imagem e outros campos desnecessários são removidos da resposta.
- QR só é aceito quando contém JSON com campo explícito ID_OBJ positivo. Não há correspondência aproximada por serial, nome ou número isolado.
- As rotas administrativas e de dados próprios do SMUPLOC continuam bloqueadas por INSTITUTIONAL_AUTH_PENDING. Login de consulta não concede papéis locais nem libera escrita.
- Nenhuma rota deste piloto escreve na nuvem SMUP ou envia comandos aos sensores.

## Rotas do piloto de leitura

- `POST /api/smup/session`: recebe usuário/senha em HTTPS, autentica no endpoint oficial, valida que `getObjs` retorna lista e cria cookie HttpOnly. Limite de tentativas por IP.
- `GET /api/smup/session`: verifica a sessão.
- `DELETE /api/smup/session`: encerra a sessão no processo e limpa o cookie.
- `GET /api/smup/objects`: lista apenas ID, nome e descrição básica dos objetos da sessão.
- `GET /api/smup/objects/:objectId/data`: revalida a presença do ID na lista da própria conta e consulta `getObjData`; devolve campos selecionados dos sensores.
- `GET /api/smup/status`: informa que a sessão está ativa e que o acesso é somente leitura.

Histórico fica desabilitado neste piloto. Recursos próprios do SMUPLOC (`/api/environments`, `/api/assets`, mapas e sincronização offline) continuam fail-closed até que a autorização individual e a matriz de permissões sejam formalmente confirmadas.

## Variáveis de ambiente

- `PORT`: porta do serviço (Render fornece em produção).
- `NODE_ENV`: `production` na publicação.
- `CORS_ORIGINS`: origens externas adicionais autorizadas; opcional quando frontend e API são servidos na mesma origem. Em Render, a origem própria é reconhecida por `RENDER_EXTERNAL_URL`.
- `DATABASE_URL`: opcional para iniciar o proxy de leitura; necessária somente para recursos próprios persistidos do SMUPLOC.

Não configure `SMUP_API_USERNAME` ou `SMUP_API_PASSWORD`. A pessoa usa sua própria credencial no formulário; nunca coloque senha ou token no Git, HTML, JavaScript público, `.env`, logs ou mensagens.

## Executar localmente

Com Node.js 20 ou superior:

```powershell
npm install
npm run check:frontend
npm run check:backend
npm run backend:start
```

O backend também serve o frontend na mesma origem. Abra `http://localhost:10000/reader.html`. Se preferir continuar usando o servidor estático separado (`npm run dev`, porta 8080), mantenha o backend ativo na porta 10000; o leitor local encaminha as chamadas para ele.

No Render, o Web Service serve a página e a API na mesma origem. Isso mantém o cookie HttpOnly SameSite=Strict sem depender de cookies de terceiros entre domínios.
 
## Testes reais controlados

O script `scripts/test-smup-personal-sensor-data.ps1` solicita a senha de forma oculta, autentica com a conta pessoal, consulta a lista e tenta `getObjData` do objeto autorizado. Exibe apenas contagens e nomes de campos de topo, nunca valores, nomes pessoais, CPF, telefone, senha ou token. É um teste somente leitura.

Os testes automatizados usam respostas simuladas. Eles não substituem a execução desse script com uma conta autorizada nem a confirmação do contrato pela equipe SMUP.

## Publicação

O serviço backend ainda não está publicado por esta alteração. O Web Service também serve os arquivos do frontend na mesma origem, evitando cookies de terceiros. Antes de liberar o formulário em produção:
1. executar CI e testes locais;
2. confirmar com a SMUP que o uso do endpoint oficial de login por este aplicativo é permitido e que `getObjs`/ `getObjData` aplicam as permissões individuais;
3. executar o script sanitizado para confirmar o formato real de `getObjData`;
4. criar o serviço backend no Render com CORS limitado ao domínio do frontend;
5. configurar o URL público do backend em `js/smup-reader-config.js`;
6. testar cookies, login, logout, expiração, câmera e QR em celular HTTPS;
7. manter as demais rotas bloqueadas até validação independente de permissões.

A saúde de `/api/health` não comprova autorização. Não publicar dados reais antes desses critérios.
