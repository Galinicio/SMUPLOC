# Integração somente leitura com a API oficial SMUP

## Endpoints documentados

Base URL: `https://smupweb.com.br/smupweb`

| Operação | Método e rota | Corpo |
| --- | --- | --- |
| Login | POST `/app/user/login` | `USER_NAME_ACC`, `PASSWORD` |
| Listar objetos | POST `/app/object/getObjs` | `{}` |
| Dados atuais | POST `/app/object/getObjData` | `ID_OBJ` |
| Histórico | POST `/app/object/getAllObjData` | `ID_OBJ`, `DATE_INIT`, `DATE_END` |

O login retorna `data.TOKEN_SESSION`, usado como `Authorization: Bearer <TOKEN_SESSION>` nas consultas. O histórico utiliza Unix timestamps.

## Resultado real já confirmado

O responsável pelo piloto executou um teste isolado no Windows:
- login pessoal aceito pelo endpoint oficial;
- `getObjs` aceito com a mesma sessão;
- uma lista com 1 objeto retornada.

Isso confirma somente o login e a listagem para aquela conta. Ainda falta executar `getObjData` com a conta pessoal e confirmar que as permissões individuais são aplicadas corretamente.

## Sessão individual preparada no SMUPLOC

O piloto não usa uma conta técnica compartilhada nem variáveis `SMUP_API_USERNAME`/`SMUP_API_PASSWORD`.

1. A pessoa informa seu próprio usuário e senha no formulário `reader.html`.
2. O backend encaminha a credencial ao endpoint oficial por HTTPS.
3. A senha não é persistida; após o login, o backend mantém somente o token da SMUP na memória do processo.
4. O navegador recebe apenas um cookie aleatório HttpOnly, SameSite=Strict e Secure em produção.
5. O navegador não recebe TOKEN_SESSION e não grava credenciais em localStorage ou sessionStorage.
6. O token é descartado se a SMUP responder 401; a pessoa precisa entrar novamente.

Esse fluxo usa o endpoint oficial documentado, mas **não é SSO/OIDC**. A SMUP precisa confirmar formalmente que aplicações externas podem receber credenciais individuais dessa maneira e que as rotas de leitura respeitam o escopo de cada conta. Sem essa confirmação, não liberar uso real em produção.

## Rotas do backend SMUPLOC

- `POST /api/smup/session`: login individual, valida `getObjs` e cria sessão.
- `GET /api/smup/session`: verifica sessão.
- `DELETE /api/smup/session`: encerra sessão.
- `GET /api/smup/objects`: lista objetos autorizados pela própria conta.
- `GET /api/smup/objects/:objectId/data`: consulta dados atuais se o ID estiver na lista da mesma sessão.

Antes de consultar um ID_OBJ recebido do QR, o backend refaz a listagem com a mesma sessão e exige correspondência exata. CPF, telefone e campos não necessários são removidos. O histórico retorna HTTP 501 e está desabilitado neste piloto.

As rotas de ambientes, ativos, plantas, mapas e sincronização permanecem bloqueadas por `INSTITUTIONAL_AUTH_PENDING`. Nenhuma operação escreve na nuvem ou envia comandos aos sensores.

## QR Code

O guia da API não documenta busca por QR, MAC, número de série ou coordenadas indoor. O leitor aceita somente JSON com campo explícito `ID_OBJ` inteiro positivo. Números isolados, seriais, Wi-Fi e correspondências aproximadas são recusados.

A associação oficial QR → objeto/sensor ainda precisa ser confirmada pela SMUP. Até lá, o leitor apenas testa um ID_OBJ explícito e confirma se ele aparece na lista autorizada da conta.

## Teste isolado de getObjData

O script `scripts/test-smup-personal-sensor-data.ps1` solicita senha oculta, autentica, lista objetos e consulta os dados atuais do objeto autorizado. Ele exibe somente contagens e nomes de campos de topo quando a estrutura é inesperada; não exibe valores, nomes pessoais, CPF, telefone, senha ou token. É uma operação somente leitura.

Execute no PowerShell:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-smup-personal-sensor-data.ps1
```

O resultado desse teste é necessário para confirmar a estrutura real de `getObjData`. Testes automatizados usam respostas simuladas e não substituem a validação com a conta autorizada.

## Publicação

O frontend publicado em `smuploc-piloto.onrender.com` é um Static Site e não executa as rotas Express. O backend precisa ser publicado como serviço separado, após CI, revisão e autorização da SMUP. Depois, o endereço público deve ser configurado em `js/smup-reader-config.js`.

A sessão atual fica em memória e é encerrada quando o processo reinicia. É adequada apenas para teste controlado de uma instância, não para escalabilidade horizontal. Não publicar dados reais antes de validar o formato de `getObjData`, os cookies em HTTPS, a câmera no celular e a autorização individual.
