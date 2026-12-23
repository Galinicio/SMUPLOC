# Autenticação e autorização da nuvem SMUP

## Decisão arquitetural obrigatória

O SMUPLOC deve reutilizar a identidade, o login e as permissões da própria nuvem SMUP, por meio de um mecanismo oficial e seguro disponibilizado pela SMUP. A nuvem SMUP é a autoridade final sobre quem é o usuário, a quais organizações/unidades pertence e quais dados pode consultar.

O SMUPLOC não cria usuários paralelos, não mantém senhas próprias para substituir as da nuvem e não concede permissões que a nuvem não concedeu. Também não altera usuários, senhas, perfis, permissões, configurações ou dados da nuvem.

A autenticação humana e uma eventual credencial técnica de integração são coisas distintas. Uma conta técnica compartilhada jamais pode ser apresentada como se fosse a identidade do funcionário.

## Escopo do piloto

- **Primeira etapa:** somente um funcionário (o responsável pelo piloto) entra usando seu próprio usuário e senha institucionais da SMUP.
- **Evolução prevista:** permitir que outros funcionários entrem com suas próprias contas, sem mudar a arquitetura nem compartilhar sessões.
- Não haverá senha local, cadastro paralelo, usuário administrador fictício ou credencial pessoal fixa no código/variáveis de ambiente.
- Cada sessão deverá ficar vinculada à pessoa que autenticou; o token/sessão retornado pela SMUP deverá permanecer no backend, protegido e isolado por sessão.
- O login e as consultas só serão ativados depois de confirmar que o endpoint oficial aceita contas pessoais e que as consultas respeitam as permissões individuais.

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
- O cliente técnico de API atualmente preparado usa credenciais de serviço configuradas no servidor; ele não implementa o login pessoal do piloto e não pode ser usado como substituto da identidade humana.

O bloqueio é intencional: não se deve liberar dados usando uma identidade presumida ou uma conta técnica compartilhada como se fosse o usuário humano.

## O que a documentação da API confirma — e o que não confirma

O material fornecido descreve POST /app/user/login com USER_NAME_ACC e PASSWORD, retornando data.TOKEN_SESSION, usado como Bearer nas rotas de consulta. Isso confirma a existência do endpoint e o formato básico, mas **não confirma** se ele aceita as credenciais pessoais de cada funcionário, se há limite de sessões, nem se getObjs/getObjData aplicam as permissões individuais daquela pessoa.

Antes de implementar o login pessoal do piloto, confirmar com a equipe SMUP:

1. O endpoint POST /app/user/login aceita o usuário e a senha pessoais de cada funcionário, ou é exclusivo de uma conta técnica?
2. Cada TOKEN_SESSION fica associado ao usuário autenticado e as rotas getObjs, getObjData e getAllObjData respeitam as permissões dessa conta?
3. Há limite de sessões simultâneas por usuário? Um novo login invalida sessões anteriores?
4. Como funcionam expiração, renovação, logout e revogação de TOKEN_SESSION?
5. Qual identificador estável do usuário, organização/unidade e permissões efetivas podem ser obtidos para auditoria e isolamento?
6. Existe ambiente de homologação e conta autorizada para testar o piloto?

Não inventar endpoints, claims, chaves, URLs ou fluxos. O contrato deve ser confirmado pela SMUP.

## Fluxo-alvo

1. O funcionário informa suas próprias credenciais institucionais em uma tela HTTPS do SMUPLOC.
2. O backend recebe as credenciais somente para executar o fluxo oficial aprovado pela SMUP; não as grava em banco, logs ou armazenamento do navegador.
3. O backend mantém o token/sessão resultante no servidor, associado àquela sessão individual, e aplica expiração, logout e revogação conforme o contrato oficial.
4. Cada consulta à API é feita no contexto do usuário autenticado. Nenhuma sessão pode reutilizar o token de outra pessoa.
5. A identidade e as permissões efetivas vêm da fonte oficial; o SMUPLOC não as redefine. Se a API não aplicar permissões individualmente, a SMUP deverá fornecer um mecanismo verificável para o backend aplicar os escopos antes de devolver dados.
6. O backend consulta a API smuP somente por operações de leitura e devolve ao frontend apenas os campos necessários.

O navegador nunca recebe TOKEN_SESSION nem credenciais técnicas. Não armazenar senha pessoal em variável de ambiente, arquivo versionado ou banco de dados.

## Publicação independente no Render

O arquivo render.yaml prepara um Web Service Node separado do Static Site atual. Usa o plano gratuito, não cria banco de dados e não faz deploy automático. Segredos de integração técnica, se futuramente autorizados, devem ser configurados diretamente no ambiente privado do Render.

DATABASE_URL é opcional para iniciar o serviço e verificar saúde. Recursos próprios persistidos exigirão PostgreSQL separado. Esse banco não será fonte de identidade ou permissões dos usuários.

O serviço pode responder saudável em /api/health enquanto a integração de identidade SMUP permanece pendente. Isso não significa que consultas de objetos estejam liberadas.

## O que ainda não está liberado

- Login pessoal funcional no SMUPLOC, inclusive para o responsável pelo piloto.
- Aplicação verificável das permissões individuais em todas as consultas.
- Listagem de objetos e leituras reais pelo frontend.
- Associação automática QR Code → ID_OBJ.
- Mapa indoor alimentado por dados oficiais.
- Persistência em produção das plantas e configurações próprias.

A API smuP atualmente documentada não descreve busca por QR, serial, MAC ou coordenadas indoor. O vínculo do QR precisa ser confirmado antes de qualquer correspondência automática.

## Critérios de aceite

- O responsável pelo piloto entra com sua própria identidade oficial da nuvem SMUP.
- A autenticação pessoal não depende de conta técnica compartilhada.
- Token inválido, expirado ou revogado é recusado; logout encerra a sessão conforme o contrato oficial.
- Um usuário não consegue consultar dados fora das permissões efetivas da nuvem.
- Tokens e credenciais nunca aparecem no frontend, respostas ou logs.
- As rotas da nuvem aceitam somente consultas de leitura.
- Nenhuma operação do SMUPLOC cria ou altera dados na nuvem.
- Plantas, posições visuais e configurações próprias ficam isoladas no armazenamento do SMUPLOC.
- A arquitetura permite adicionar outras contas individuais sem compartilhar sessões.
- Testes em homologação comprovam a segregação antes da produção.
