# Integração segura com a API oficial smuP

## O que o guia oficial documenta
Base URL: `https://smupweb.com.br/smupweb`

| Operação | Método e rota | Corpo |
| --- | --- | --- |
| Login técnico | POST `/app/user/login` | `USER_NAME_ACC`, `PASSWORD` |
| Listar objetos | POST `/app/object/getObjs` | `{}` |
| Resumo atual | POST `/app/object/getObjData` | `ID_OBJ` |
| Histórico | POST `/app/object/getAllObjData` | `ID_OBJ`, `DATE_INIT`, `DATE_END` |

O login técnico retorna `data.TOKEN_SESSION`. O guia determina o uso desse token no cabeçalho `Authorization: Bearer <TOKEN_SESSION>` nas consultas seguintes. Os períodos do histórico usam Unix timestamp.

## Configuração no servidor
Configure somente no ambiente privado do serviço backend (por exemplo, Environment no Render):
- `SMUP_API_USERNAME`: usuário da conta técnica autorizada para integração.
- `SMUP_API_PASSWORD`: senha dessa conta.

Não coloque essas variáveis no frontend, em arquivos versionados, no HTML, no JavaScript público ou em mensagens. Não compartilhe credenciais neste chat. Recomenda-se uma conta de integração com o menor privilégio disponível e autorização explícita da SMUP.

O backend obtém o token técnico, mantém uma cópia temporária apenas em memória, renova após resposta 401 e nunca devolve o token ao navegador. Esse token autentica o backend na API de dados; ele não representa a identidade da pessoa que usa o SMUPLOC.

## Rotas proxy do SMUPLOC
- `GET /api/smup/status`: informa se as credenciais técnicas estão configuradas (não revela usuário, senha ou token).
- `GET /api/smup/objects`: lista objetos vinculados à conta técnica.
- `GET /api/smup/objects/:objectId/data`: resumo atual dos sensores do objeto.
- `GET /api/smup/objects/:objectId/history?dateInit=<unix>&dateEnd=<unix>`: histórico do período.

**Estado atual:** todas essas rotas permanecem bloqueadas com HTTP 503 (`INSTITUTIONAL_AUTH_PENDING`) até que a autenticação individual e a autorização oficial da nuvem SMUP estejam integradas e validadas. Não há JWT local aceito como identidade humana. Quando liberadas, as consultas à nuvem deverão continuar estritamente somente leitura.

## Autenticação de pessoas (separada da conta técnica)
As credenciais `SMUP_API_USERNAME` e `SMUP_API_PASSWORD` autenticam somente o backend na API de dados smuP. Elas não identificam o usuário humano do SMUPLOC. O login local foi desativado e as rotas protegidas permanecem bloqueadas até implementação do fluxo institucional. Consulte [Autenticação institucional](./AUTHENTICACAO-INSTITUCIONAL.md) para o contrato necessário.

## Limite importante: associação QR ↔ objeto
O guia fornecido não documenta consulta por QR Code, MAC, número de série ou identificador de sensor. A listagem documentada retorna `ID_OBJ` e dados descritivos do objeto; o resumo retorna campos como `description`, `current`, `isOnline` e `lastAtt`. O histórico retorna `NAME_SENSOR`, `DATE`, `VALUE` e `DESCRIPTION`.

Assim, a API permite consultar objetos, valores atuais e histórico, mas não prova por si só qual objeto corresponde a determinado QR Code. Para validação automática, a SMUP precisa confirmar qual campo/cadastro contém o identificador impresso no QR e como relacioná-lo a `ID_OBJ` ou ao sensor. Até essa confirmação, não se deve tratar coincidência numérica como vínculo oficial.

## Testes
Os testes usam respostas simuladas e verificam o cliente da API, os parâmetros das consultas, o bloqueio das rotas protegidas e a desativação do login local. Eles não autenticam em produção nem comprovam conectividade com uma conta real. Após a definição do contrato institucional, será necessário validar em homologação com contas de diferentes níveis de acesso e objetos não críticos.

## Estado da validação real\nO responsável pelo piloto executou um teste isolado no Windows: login pessoal aceito e `getObjs` retornando uma lista com um objeto. A consulta `getObjData` ainda precisa ser executada com o script sanitizado `scripts/test-smup-personal-sensor-data.ps1`. O teste não compartilha nem exibe senha, token ou valores de leitura.\n\nO leitor dedicado `reader.html` está preparado para QR e consulta atual. O backend e o endereço de API ainda precisam de CI, revisão e publicação controlada. O navegador não guarda credenciais; o cookie é HttpOnly.\n\n## Estado da publicação e dos dados reais
O frontend publicado em `smuploc-piloto.onrender.com` é um **Static Site**. Ele não executa as rotas Express deste repositório. A ponte descrita acima ainda precisa ser implantada como serviço backend separado e o endereço público deve ser configurado no leitor. Nenhuma credencial SMUP fixa deve ser cadastrada no Render.

A interface não deve exibir exemplos como se fossem equipamentos reais. Os registros antigos de demonstração foram retirados do carregamento inicial e a nova versão usa uma chave de armazenamento local diferente, para não reaproveitar automaticamente os dados sem origem da demonstração anterior. A API oficial smuP documentada fornece objetos e leituras atuais/históricas; ela não fornece ambientes, ordens de serviço, plantas, posições indoor nem associação de QR. Essas áreas devem permanecer vazias até receberem fontes oficiais ou cadastros reais autorizados.

**Não considerar a integração ativa** até que o backend esteja implantado, a autenticação institucional esteja configurada e uma consulta real seja validada. Não inserir credenciais da smuP no frontend ou no Git.


## Tratamento de QR Code no frontend

O leitor de estoque continua sendo uma ferramenta de conferência local contra a planilha escolhida. Foi acrescentado um reconhecimento restrito de JSON que contenha o campo explícito de primeiro nível `ID_OBJ` com inteiro positivo. Esse reconhecimento apenas exibe o número como candidato explícito; não consulta a nuvem nem prova que o QR representa aquele objeto.

Não são aceitos como vínculo com a nuvem:
- números soltos;
- campos genéricos como `id`, `serial`, `mac`, `tag` ou `codigo`;
- correspondência parcial, remoção de pontuação ou busca aproximada;
- campos `ID_OBJ` aninhados em estruturas não documentadas.

A associação definitiva QR → objeto/sensor continua dependente da especificação oficial da SMUP e de confirmação em homologação. QR de Wi-Fi é recusado como etiqueta de equipamento e sua senha não é armazenada na conferência. Campos comuns de senha, token, CPF e telefone são ocultados nas prévias/exportações.

## Plantas e posicionamento indoor

A interface agora permite cadastrar uma planta autorizada em PNG, JPEG ou WebP (até 2 MB) e posicionar visualmente equipamentos dentro de um ambiente. Nesta etapa, a planta e as coordenadas percentuais são salvas no armazenamento local do navegador/dispositivo, junto ao backup local. Não há upload para o backend nem sincronização entre dispositivos. O usuário precisa manter um backup do dispositivo.

As posições são marcações manuais na planta; não são localização automática, triangulação, GPS indoor ou coordenadas fornecidas pela nuvem. A API smuP documentada não fornece plantas ou coordenadas indoor. A funcionalidade não envia comandos nem altera registros da nuvem.
