# Integração segura com a API oficial smuP

## O que o guia fornecido documenta

Base URL: `https://smupweb.com.br/smupweb`

| Operação | Método e rota | Corpo |
| --- | --- | --- |
| Login | POST `/app/user/login` | `USER_NAME_ACC`, `PASSWORD` |
| Listar objetos | POST `/app/object/getObjs` | `{}` |
| Resumo atual | POST `/app/object/getObjData` | `ID_OBJ` |
| Histórico | POST `/app/object/getAllObjData` | `ID_OBJ`, `DATE_INIT`, `DATE_END` |

O login retorna `data.TOKEN_SESSION`. O guia determina o uso desse token no cabeçalho `Authorization: Bearer <TOKEN_SESSION>` nas consultas seguintes. Os períodos do histórico usam Unix timestamp.

**Limite da documentação:** ela não informa se o login aceita contas pessoais de funcionários ou somente uma conta técnica; também não comprova limite de sessões nem aplicação das permissões individuais nas consultas.

## Escopo de autenticação do piloto

O piloto deve usar a conta pessoal institucional de um único funcionário. Não usar uma conta técnica compartilhada como identidade humana. A evolução para outros funcionários deverá criar sessões individuais e isoladas, sem mudar a arquitetura.

Antes de ativar esse fluxo, a equipe SMUP precisa confirmar que `/app/user/login` aceita credenciais pessoais e que as rotas de consulta respeitam as permissões do usuário autenticado. Até essa confirmação, as rotas protegidas do SMUPLOC permanecem bloqueadas.

## Cliente técnico atualmente preparado

O cliente `server/smup-api-client.js` foi preparado para uma eventual conta técnica de integração configurada por `SMUP_API_USERNAME` e `SMUP_API_PASSWORD`. Esse mecanismo **não é o login pessoal do piloto**, não deve receber a senha pessoal do funcionário e não pode substituir a identidade/permissões humanas. Não configurar essas variáveis com credenciais pessoais.

Se a SMUP autorizar uma conta técnica, ela deverá ter privilégio mínimo, autorização explícita e finalidade distinta da autenticação de pessoas. O token técnico fica no servidor e nunca é devolvido ao navegador.

## Rotas proxy do SMUPLOC

- `GET /api/smup/status`: informa se a integração técnica está configurada (não revela usuário, senha ou token).
- `GET /api/smup/objects`: lista objetos disponíveis à identidade usada na integração.
- `GET /api/smup/objects/:objectId/data`: resumo atual dos sensores do objeto.
- `GET /api/smup/objects/:objectId/history?dateInit=<unix>&dateEnd=<unix>`: histórico do período.

**Estado atual:** todas essas rotas permanecem bloqueadas com HTTP 503 (`INSTITUTIONAL_AUTH_PENDING`) até que a autenticação individual e a autorização oficial da nuvem SMUP estejam integradas e validadas. Não há JWT local aceito como identidade humana. Quando liberadas, as consultas à nuvem deverão continuar estritamente somente leitura.

## Limite importante: associação QR ↔ objeto

O guia fornecido não documenta consulta por QR Code, MAC, número de série ou identificador de sensor. A listagem documentada retorna `ID_OBJ` e dados descritivos do objeto; o resumo retorna campos como `description`, `current`, `isOnline` e `lastAtt`. O histórico retorna `NAME_SENSOR`, `DATE`, `VALUE` e `DESCRIPTION`.

Assim, a API permite consultar objetos, valores atuais e histórico, mas não prova por si só qual objeto corresponde a determinado QR Code. Para validação automática, a SMUP precisa confirmar qual campo/cadastro contém o identificador impresso no QR e como relacioná-lo a `ID_OBJ` ou ao sensor. Até essa confirmação, não se deve tratar coincidência numérica como vínculo oficial.

## Testes

Os testes atuais usam respostas simuladas e verificam o cliente da API, parâmetros das consultas, bloqueio das rotas protegidas e desativação do login local. Eles não autenticam com a conta pessoal do funcionário nem comprovam conectividade com uma conta real. Após a definição do contrato institucional, será necessário validar em homologação com a conta do piloto e, antes de escalar, com contas de diferentes níveis de acesso.

## Estado da publicação e dos dados reais

O frontend publicado em `smuploc-piloto.onrender.com` é um **Static Site**. Ele não executa as rotas Express deste repositório. A ponte descrita acima ainda precisa ser implantada como serviço backend. Nenhuma credencial pessoal deve ser configurada como variável de ambiente técnica.

A interface não deve exibir exemplos como se fossem equipamentos reais. Os registros antigos de demonstração foram retirados do carregamento inicial e a nova versão usa uma chave de armazenamento local diferente, para não reaproveitar automaticamente os dados sem origem da demonstração anterior. A API oficial smuP documentada fornece objetos e leituras atuais/históricas; ela não fornece ambientes, ordens de serviço, plantas, posições indoor nem associação de QR. Essas áreas devem permanecer vazias até receberem fontes oficiais ou cadastros reais autorizados.

**Não considerar a integração ativa** até que o backend esteja implantado, a autenticação individual esteja confirmada e uma consulta real seja validada. Não inserir credenciais da smuP no frontend ou no Git.
