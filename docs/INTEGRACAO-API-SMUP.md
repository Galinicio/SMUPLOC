# Integração segura com a API oficial smuP

## O que o guia oficial documenta
Base URL: `https://smupweb.com.br/smupweb`

| Operação | Método e rota | Corpo |
| --- | --- | --- |
| Login | POST `/app/user/login` | `USER_NAME_ACC`, `PASSWORD` |
| Listar objetos | POST `/app/object/getObjs` | `{}` |
| Resumo atual | POST `/app/object/getObjData` | `ID_OBJ` |
| Histórico | POST `/app/object/getAllObjData` | `ID_OBJ`, `DATE_INIT`, `DATE_END` |

O login retorna `data.TOKEN_SESSION`. O guia determina o uso desse JWT no cabeçalho `Authorization: Bearer <TOKEN_SESSION>` nas consultas seguintes. Os períodos do histórico usam Unix timestamp.

## Configuração no servidor
Configure somente no ambiente privado do serviço backend (por exemplo, Environment no Render):
- `SMUP_API_USERNAME`: usuário da conta smuP autorizada para integração.
- `SMUP_API_PASSWORD`: senha dessa conta.

Não coloque essas variáveis no frontend, em arquivos versionados, no HTML, no JavaScript público ou em mensagens. Não compartilhe credenciais neste chat. Recomenda-se uma conta de integração com o menor privilégio disponível e autorização explícita da SMUP.

O backend obtém o token, mantém uma cópia temporária apenas em memória, renova após resposta 401 e nunca devolve o JWT institucional ao navegador. As rotas abaixo exigem JWT válido do próprio SMUPLOC e são somente leitura, com limite de 30 consultas por minuto por instância.

## Rotas proxy do SMUPLOC
- `GET /api/smup/status`: informa se as credenciais estão configuradas (não revela usuário, senha ou token).
- `GET /api/smup/objects`: lista objetos vinculados à conta smuP.
- `GET /api/smup/objects/:objectId/data`: resumo atual dos sensores do objeto.
- `GET /api/smup/objects/:objectId/history?dateInit=<unix>&dateEnd=<unix>`: histórico do período.

Todas exigem `Authorization: Bearer <token do SMUPLOC>`. Não recebem nem executam comandos de controle de equipamentos.

## Autenticação de pessoas (separada da conta técnica)\n\nAs credenciais `SMUP_API_USERNAME` e `SMUP_API_PASSWORD` autenticam somente o backend na API de dados smuP. Elas não identificam o usuário humano do SMUPLOC. O login local foi desativado e as rotas protegidas permanecem bloqueadas até implementação do fluxo institucional. Consulte [Autenticação institucional](./AUTHENTICACAO-INSTITUCIONAL.md) para o contrato necessário.\n\n## Limite importante: associação QR ↔ objeto
O guia fornecido não documenta consulta por QR Code, MAC, número de série ou identificador de sensor. A listagem documentada retorna `ID_OBJ` e dados descritivos do objeto; o resumo retorna chaves de sensores e seus campos `description`, `current`, `isOnline`, `lastAtt`, entre outros. O histórico retorna `NAME_SENSOR`, `DATE`, `VALUE` e `DESCRIPTION`.

Assim, a API permite consultar objetos, valores atuais e histórico, mas não prova por si só qual objeto corresponde a determinado QR Code. Para validação automática, a SMUP precisa confirmar qual campo/cadastro contém o identificador impresso no QR e como relacioná-lo a `ID_OBJ` ou ao sensor. Até essa confirmação, o leitor mostra o conteúdo QR e a conferência por planilha continua independente; não se deve tratar coincidência numérica como vínculo oficial.

## Testes
Os testes usam respostas simuladas e verificam login, cabeçalho Bearer, parâmetros das consultas e ausência de credenciais. Eles não autenticam em produção nem comprovam conectividade com a conta real. Após configurar as variáveis, validar em homologação com uma conta autorizada e objetos não críticos.


## Estado da publicação e dos dados reais

O frontend publicado em `smuploc-piloto.onrender.com` é um **Static Site**. Ele não executa as rotas Express deste repositório. A ponte descrita acima ainda precisa ser implantada como serviço backend e receber as variáveis secretas no ambiente privado do Render.

A interface não deve exibir exemplos como se fossem equipamentos reais. Os registros antigos de demonstração foram retirados do carregamento inicial e a nova versão usa uma chave de armazenamento local diferente, para não reaproveitar automaticamente os dados sem origem da demonstração anterior. A API oficial smuP documentada fornece objetos e leituras atuais/históricas; ela não fornece ambientes, ordens de serviço, plantas, posições indoor nem associação de QR. Essas áreas devem permanecer vazias até receberem fontes oficiais ou cadastros reais autorizados.

**Não considerar a integração ativa** até que o backend esteja implantado, a autenticação institucional esteja configurada e uma consulta real seja validada. Não inserir credenciais da smuP no frontend ou no Git.
