# Autenticação e autorização da nuvem SMUP

## Decisão arquitetural obrigatória

O SMUPLOC deve reutilizar a identidade, o login e as permissões da própria nuvem SMUP, por meio de um mecanismo oficial e seguro disponibilizado pela SMUP. A nuvem SMUP é a autoridade final sobre quem é o usuário, a quais organizações/unidades pertence e quais dados pode consultar.

O SMUPLOC não cria usuários paralelos, não mantém senhas próprias para substituir as da nuvem e não concede permissões que a nuvem não concedeu. Também não altera usuários, senhas, perfis, permissões, configurações ou dados da nuvem.

A autenticação humana e a credencial técnica usada pelo backend para consultar a API smuP são coisas distintas. A credencial técnica nunca representa a identidade de uma pessoa e deve permanecer exclusivamente no ambiente privado do backend.

## Limite de escrita

O SMUPLOC é somente leitura em relação à nuvem SMUP. Pode consultar e apresentar exclusivamente os dados autorizados para o usuário autenticado.

As únicas alterações permitidas são nos recursos próprios do SMUPLOC, armazenados separadamente:
- cadastro e manutenção de plantas baixas;
- posicionamento visual de sensores e objetos nas plantas;
- mapas, ambientes e configurações criados no SMUPLOC;
- demais funcionalidades próprias, sem escrita na nuvem ou nos equipamentos.

É proibido criar ou alterar usuários, senhas, permissões, perfis, configurações ou dados na nuvem SMUP; também é proibido enviar comandos ou configurações aos sensores.

## Estado implementado nesta etapa

- O login local POST /api/auth/login foi desativado e responde HTTP 410.
- A criação automática de administrador local foi removida.
- O esquema PostgreSQL não cria tabela local de usuários, senhas, perfis ou papéis. Campos de auditoria guardam apenas o identificador de ator fornecido pelo fluxo institucional futuro, sem FK para uma tabela de usuários do SMUPLOC.
- Nenhum JWT local é aceito como identidade da nuvem.
- As rotas protegidas permanecem bloqueadas com HTTP 503 e INSTITUTIONAL_AUTH_PENDING até a integração oficial de identidade e autorização da SMUP.
- O backend pode iniciar sem PostgreSQL para permitir verificar a infraestrutura básica. Recursos próprios que exigem persistência precisam de banco separado e configurado.
- O proxy da API smuP permanece somente de leitura. Credenciais técnicas ficam no ambiente privado do backend.

O bloqueio é intencional: não se deve liberar dados usando uma identidade presumida ou uma conta técnica compartilhada como se fosse o usuário humano.

## Contrato que precisamos confirmar com a SMUP

A documentação de API atualmente disponível descreve um login técnico (POST /app/user/login) e rotas de consulta de objetos, leituras atuais e histórico. Ela ainda não comprova um fluxo de autenticação individual para aplicações externas nem descreve como recuperar e aplicar todas as permissões do usuário.

Antes de liberar consultas protegidas, confirmar com a equipe SMUP:

1. Qual mecanismo oficial permite ao usuário entrar no SMUPLOC com a mesma conta da nuvem (SSO, OAuth/OIDC, sessão delegada ou outro fluxo aprovado).
2. Como o backend valida a identidade: assinatura/JWKS, introspecção ou troca server-to-server.
3. Como obter identificador estável do usuário, organização/unidade e permissões efetivas.
4. Se cada consulta à API respeita as permissões individuais do usuário, ou como o backend deve aplicar essas restrições.
5. Como expiração, renovação, logout e revogação de sessão funcionam.
6. Se há ambiente de homologação e contas de teste autorizadas.

Não inventar endpoints, claims, chaves, URLs ou fluxos. O contrato deve ser confirmado pela SMUP.

## Fluxo-alvo

1. A pessoa inicia o acesso ao SMUPLOC usando a identidade da nuvem SMUP.
2. O SMUPLOC recebe ou troca uma credencial delegada, limitada ao público e às permissões necessários.
3. O backend valida a credencial pelo mecanismo oficial da SMUP.
4. A identidade e as permissões efetivas são obtidas da fonte oficial; o SMUPLOC não as redefine.
5. Cada consulta é autorizada conforme o escopo do usuário. Se a API não aplicar permissões individualmente, o backend deve aplicar as restrições verificadas antes de devolver qualquer dado.
6. O backend consulta a API smuP somente por operações de leitura e devolve ao frontend apenas os campos necessários.

O navegador nunca recebe TOKEN_SESSION nem um Bearer token. A senha é enviada no corpo HTTPS do login e não é armazenada. Não existe credencial SMUP compartilhada em variável de ambiente.

## Publicação independente no Render

O arquivo render.yaml prepara um Web Service Node separado do Static Site atual. Usa o plano gratuito, não cria banco de dados e não faz deploy automático. Segredos devem ser configurados diretamente no Render.

Variáveis previstas:
- NODE_ENV=production
- CORS_ORIGINS=https://smuploc-piloto.onrender.com
- SMUP_API_USERNAME (segredo inserido no Render)
- SMUP_API_PASSWORD (segredo inserido no Render)

DATABASE_URL é opcional para iniciar o serviço e verificar saúde. Recursos próprios persistidos exigirão PostgreSQL separado. Esse banco não será fonte de identidade ou permissões dos usuários.

O serviço pode responder saudável em /api/health enquanto a integração de identidade SMUP permanece pendente. Isso não significa que consultas de objetos estejam liberadas.

## O que ainda não está liberado

- Login individual integrado à nuvem SMUP.
- Aplicação verificável das permissões individuais em todas as consultas.
- Listagem de objetos e leituras reais pelo frontend.
- Associação automática QR Code → ID_OBJ.
- Mapa indoor alimentado por dados oficiais.
- Persistência em produção das plantas e configurações próprias.

A API smuP atualmente documentada não descreve busca por QR, serial, MAC ou coordenadas indoor. O vínculo do QR precisa ser confirmado antes de qualquer correspondência automática.

## Critérios de aceite

- Usuário entra com a identidade oficial da nuvem SMUP.
- Token inválido, expirado, de outro público ou revogado é recusado.
- Um usuário não consegue consultar dados fora das permissões efetivas da nuvem.
- Credenciais técnicas e tokens nunca aparecem no frontend, respostas ou logs.
- As rotas da nuvem aceitam somente consultas de leitura.
- Nenhuma operação do SMUPLOC cria ou altera dados na nuvem.
- Plantas, posições visuais e configurações próprias ficam isoladas no armazenamento do SMUPLOC.
- Testes em homologação com contas de diferentes níveis de acesso comprovam a segregação antes da produção.


## Recursos locais já disponíveis no frontend

O editor de mapa permite enviar uma planta autorizada e marcar manualmente a posição visual dos equipamentos. Nesta fase, a imagem e as posições são salvas apenas no armazenamento local do navegador e podem ser incluídas no backup local. Nenhuma dessas operações grava na nuvem SMUP. A persistência compartilhada no backend dependerá da autenticação institucional e de provisionamento aprovado. As rotas compartilhadas foram preparadas na PR #63, mas continuam fechadas até a homologação.

O leitor QR reconhece somente o campo explícito `ID_OBJ` no nível superior de um JSON como candidato numérico. Isso não equivale a associação oficial: nenhum objeto é consultado até a SMUP confirmar o padrão do QR e o vínculo. Campos genéricos, números isolados e correspondências aproximadas não são usados para identificar objetos da nuvem.


## Persistência compartilhada de plantas e posições (preparação técnica)

Foi adicionada uma estrutura própria do SMUPLOC no PostgreSQL:
- `environment_floorplans` guarda a imagem da planta em BYTEA, MIME permitido (PNG/JPEG/WebP), dimensões e autor técnico/auditoria.
- A chave primária é organização + ambiente; a chave estrangeira garante que a planta pertença a um ambiente da mesma organização.
- Imagens são limitadas a 2 MB, validadas pelo MIME e pela assinatura binária, não apenas pelo nome/extensão.
- As posições visuais são armazenadas nos campos próprios do ativo (`assets.x`, `assets.z`, `assets.positioned`) e nunca enviadas à API SMUP.
- As rotas `GET/PUT /api/environments/:environmentId/map` leem e gravam apenas recursos SMUPLOC, dentro do escopo da organização obtida da futura sessão institucional.
- A gravação de planta e posições usa transação PostgreSQL; ativos de outra organização/ambiente são recusados.
- A API aceita apenas coordenadas percentuais de 0 a 100 e permite remover uma posição sem apagar o equipamento.

**Bloqueio mantido:** as rotas usam o middleware institucional que ainda responde HTTP 503. Não há login provisório, token local ou bypass. Portanto, a persistência compartilhada está preparada no backend, mas ainda não pode ser usada até a SMUP fornecer e homologar a autenticação individual e até o PostgreSQL ser provisionado.


## Piloto de sessão individual via endpoint oficial (em validação)

O teste manual do responsável pelo piloto confirmou que o endpoint oficial `POST /app/user/login` aceitou sua credencial pessoal e que a mesma sessão foi aceita por `POST /app/object/getObjs`, retornando uma lista com um objeto. Isso confirma o login e a listagem para essa conta; não comprova ainda a autorização de `getObjData`, a aplicação completa de permissões nem a aprovação formal da SMUP para uso externo desse fluxo.

Foi preparada uma implementação restrita para o piloto:
- A pessoa informa a própria credencial no formulário dedicado `reader.html`.
- O backend envia usuário e senha diretamente ao endpoint oficial e descarta as referências à senha após a autenticação.
- O TOKEN_SESSION fica somente na memória do backend e é associado a um cookie de sessão aleatório, HttpOnly, SameSite=Strict e Secure em produção.
- O navegador não armazena nem recebe senha ou TOKEN_SESSION.
- A sessão é volátil e termina quando o processo reinicia ou quando a API SMUP recusa o token.
- A listagem é obtida com a própria sessão. Um ID_OBJ enviado pelo QR só pode ser consultado se estiver na lista devolvida à mesma sessão.
- A resposta pública remove CPF, telefone e campos que não são necessários à tela.
- O proxy expõe somente consultas de leitura. As rotas de ambientes, ativos, mapas e sincronização continuam bloqueadas.

**Atenção:** esse fluxo usa o endpoint oficial documentado, mas não é SSO/OIDC. Antes de uso externo, a equipe SMUP deve confirmar que aplicações de terceiros podem receber a credencial individual dessa forma e que as rotas de leitura aplicam as permissões individuais. Se isso não for confirmado, o piloto não deve ser publicado com credenciais reais.

A sessão em memória é adequada apenas para validação de uma instância. Não usar múltiplas instâncias ou escalar sem mecanismo de sessão compartilhada seguro e aprovado.
