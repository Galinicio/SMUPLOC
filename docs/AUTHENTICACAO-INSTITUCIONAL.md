# Autenticação e autorização da nuvem SMUP

## Princípios obrigatórios

- A nuvem SMUP é a autoridade de identidade, login, usuários e permissões.
- O SMUPLOC não cria contas humanas, senhas, perfis ou permissões paralelas.
- O SMUPLOC não altera usuários, configurações ou dados da nuvem e não envia comandos aos sensores.
- Toda consulta deve usar a identidade individual da pessoa e respeitar o escopo que a nuvem autoriza.
- Credenciais e tokens nunca podem aparecer no navegador, em arquivos versionados ou em logs.
- Se a autorização não puder ser comprovada, a funcionalidade correspondente permanece bloqueada.

## O que já foi comprovado

O teste manual isolado do responsável pelo piloto confirmou:
- `POST /app/user/login` aceitou a credencial pessoal e retornou TOKEN_SESSION;
- a mesma sessão foi aceita por `POST /app/object/getObjs`;
- a lista retornada continha um objeto.

Isso comprova login e listagem para aquela conta. Ainda não comprova `getObjData`, a aplicação completa de permissões individuais nem autorização formal da SMUP para que um aplicativo externo receba credenciais pessoais dessa maneira.

## Implementação restrita preparada para o piloto

Foi criada uma implementação em validação que utiliza o endpoint oficial documentado:
1. A pessoa informa seu próprio usuário e senha na página `reader.html`.
2. O backend encaminha os dados por HTTPS a `POST /app/user/login`.
3. A senha não é persistida; após a resposta do login, o cliente descarta as referências à credencial.
4. O TOKEN_SESSION fica somente na memória do processo backend.
5. O navegador recebe apenas um identificador aleatório em cookie HttpOnly, SameSite=Strict e Secure em produção. Não recebe Bearer token e não grava credenciais em localStorage ou sessionStorage.
6. O backend valida `getObjs` durante o login. Antes de consultar um ID_OBJ vindo do QR, repete a listagem com a mesma sessão e exige correspondência exata.
7. Em resposta 401 da SMUP, o token é descartado e a sessão local é encerrada.

Esse fluxo **não é SSO/OIDC**. É um formulário do piloto que encaminha a credencial ao endpoint oficial de login. Antes de usar com dados reais em produção, a equipe SMUP precisa confirmar formalmente que esse uso externo é permitido e que `getObjs` e `getObjData` respeitam as permissões individuais. Se isso não for confirmado, não publicar o login para uso real.

A sessão é volátil e armazenada em memória. Reiniciar o backend encerra as sessões. É adequada apenas para validação controlada de uma instância; não escalar horizontalmente sem mecanismo de sessão seguro, compartilhado e aprovado.

## Rotas liberadas apenas para a sessão de leitura

- `POST /api/smup/session`: autentica na SMUP e cria sessão.
- `GET /api/smup/session`: verifica sessão.
- `DELETE /api/smup/session`: encerra sessão.
- `GET /api/smup/status`: informa sessão ativa e modo somente leitura.
- `GET /api/smup/objects`: lista campos básicos dos objetos retornados à própria conta.
- `GET /api/smup/objects/:objectId/data`: consulta leituras atuais somente se o ID_OBJ constar na lista da mesma sessão.

As respostas são filtradas para não enviar CPF, telefone ou campos desnecessários. Histórico fica desabilitado neste piloto. As consultas não escrevem na nuvem.

## Rotas que continuam bloqueadas

As rotas de ambientes, ativos, plantas, mapas, ordens e sincronização próprias do SMUPLOC continuam respondendo HTTP 503 com `INSTITUTIONAL_AUTH_PENDING`. O login de leitura da nuvem não cria papéis locais e não concede autorização para editar recursos compartilhados. A persistência de plantas preparada na PR #63 não deve ser habilitada até existir identidade, organização e matriz de permissões oficialmente confirmadas.

O login local `POST /api/auth/login` continua desativado e responde HTTP 410. Não há administrador local nem JWT local aceito como identidade SMUP.

## Contrato que ainda precisamos confirmar com a SMUP

1. Se o uso externo do endpoint oficial `POST /app/user/login` com credenciais individuais é permitido.
2. Se `getObjs` retorna exclusivamente os objetos autorizados para a pessoa.
3. Se `getObjData` também respeita o escopo individual e não permite consultar objetos fora dele.
4. Como expiração, revogação, logout e bloqueio de conta funcionam.
5. Se existe ambiente de homologação e contas de diferentes níveis para testar segregação.
6. Qual identificador estável de usuário/organização e qual matriz de permissões deve ser usada para recursos próprios do SMUPLOC.

Não inventar endpoints, claims, chaves, URLs ou mecanismos SSO. Se a equipe SMUP não aprovar o fluxo de credenciais individuais, substituir por SSO/OIDC ou outro mecanismo oficial que ela disponibilize.

## QR Code e identificação

A API documentada não descreve busca por QR, MAC, número de série ou coordenadas indoor. O leitor aceita somente JSON com campo explícito `ID_OBJ` inteiro positivo. Não aceita números soltos, seriais ou correspondência aproximada. A associação definitiva QR → objeto/sensor depende da confirmação do padrão pela SMUP.

## Segurança do navegador e publicação

- CORS deve listar somente a origem HTTPS do frontend.
- Cookies de sessão são HttpOnly, SameSite=Strict e Secure em produção.
- Respostas de leitura usam `Cache-Control: no-store`.
- O token da SMUP não é persistido em banco, navegador ou logs.
- O backend e o leitor devem ser publicados separadamente e testados em HTTPS.
- Nenhum dado real deve ser liberado antes da validação de `getObjData`, da confirmação de permissões e da autorização formal da SMUP.

O frontend publicado atualmente é um Static Site e não executa as rotas Express. O backend ainda precisa de revisão, CI e publicação controlada. A saúde de `/api/health` não comprova autenticação ou autorização.
