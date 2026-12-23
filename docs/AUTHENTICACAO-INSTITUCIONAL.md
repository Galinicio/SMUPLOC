# Autenticação institucional do SMUPLOC

## Decisão de arquitetura

O acesso de produção ao SMUPLOC deve começar pelo fluxo institucional da SMUP/Telegram. A SMUP é a autoridade de identidade, organização, papéis e permissões. O SMUPLOC não deve criar uma segunda base de senhas nem decidir sozinho quem é administrador, técnico ou cliente.

A conta usada pelo backend para consultar a API smuP é uma credencial técnica de integração. Ela **não** autentica uma pessoa e não deve ser confundida com a sessão do usuário.

## Estado implementado nesta etapa

- O login local `POST /api/auth/login` foi desativado e responde HTTP 410.
- A criação automática de administrador no início do servidor foi removida.
- Não há aceitação de JWT local como identidade institucional.
- As rotas protegidas respondem HTTP 503 com `INSTITUTIONAL_AUTH_PENDING` até que o contrato institucional seja implementado.
- O backend pode iniciar sem PostgreSQL para permitir publicar e verificar a infraestrutura básica. Recursos que dependem de banco continuam indisponíveis sem `DATABASE_URL`.
- O proxy da API smuP permanece somente de leitura. As credenciais técnicas ficam no ambiente privado do backend.

Este bloqueio é intencional: é preferível mostrar que a autenticação está pendente a aceitar uma identidade inventada ou expor dados dos objetos.

## Contrato que precisamos receber da SMUP

Antes de liberar as rotas protegidas, confirmar com a equipe responsável:

1. Como o usuário sai do Telegram e entra no SMUPLOC: link profundo, redirecionamento, WebView ou outro fluxo aprovado.
2. Qual artefato o SMUP entrega ao SMUPLOC: JWT assinado ou código temporário de uso único.
3. Como o backend valida esse artefato: chave pública/JWKS, endpoint de introspecção ou troca server-to-server.
4. Valores oficiais de emissor (`issuer`), público-alvo (`audience`), algoritmo e tolerâncias de relógio, quando aplicável.
5. Identificador estável do usuário, organização/unidade, papéis e permissões que podem ser confiados.
6. Como expiração, renovação, logout e revogação de sessão funcionam.
7. Se há ambiente de homologação e contas de teste autorizadas.

Não criar endpoints, claims, chaves ou URLs presumidos. O contrato deve vir da SMUP.

## Fluxo-alvo

1. Usuário inicia pelo Telegram conforme o processo oficial.
2. A SMUP autentica o usuário e emite ou troca uma credencial curta destinada ao SMUPLOC.
3. O backend valida a credencial diretamente com o mecanismo oficial.
4. O backend monta o contexto de usuário e permissões a partir de claims institucionais verificadas.
5. O frontend usa a sessão autorizada para consultar o backend.
6. O backend consulta a API smuP com sua própria conta técnica e devolve somente os campos necessários.

O navegador nunca recebe `SMUP_API_USERNAME`, `SMUP_API_PASSWORD` nem o token técnico `TOKEN_SESSION` da API smuP.

## Publicação independente no Render

O arquivo `render.yaml` prepara um Web Service Node separado do Static Site atual. Ele usa o plano gratuito, não cria banco de dados e não faz deploy automático. A configuração de segredos é solicitada no próprio Render.

Variáveis previstas:
- `NODE_ENV=production`
- `CORS_ORIGINS=https://smuploc-piloto.onrender.com`
- `SMUP_API_USERNAME` (segredo inserido no Render)
- `SMUP_API_PASSWORD` (segredo inserido no Render)

`DATABASE_URL` é opcional para iniciar o serviço e verificar saúde; funcionalidades locais persistidas exigirão um PostgreSQL aprovado e configurado separadamente.

O serviço pode responder saudável em `/api/health` enquanto a autenticação institucional permanece pendente. Isso **não** significa que as consultas de objetos estejam liberadas: as rotas protegidas continuam bloqueadas.

## O que ainda não está liberado

- Login e autorização institucional.
- Listagem de objetos e leituras reais pelo frontend.
- Associação automática QR Code → `ID_OBJ`.
- Mapa indoor alimentado por dados oficiais.
- Sincronização de dados locais/offline.

A documentação da API smuP atualmente disponível descreve listagem de objetos, dados atuais e histórico. Ela não documenta busca por QR, serial, MAC ou coordenadas indoor. O vínculo do QR precisa ser confirmado antes de qualquer correspondência automática.

## Critérios de aceite

- Token inválido, expirado, de outro público ou revogado é recusado.
- Um usuário não consegue consultar organização/unidade fora de suas permissões.
- Credenciais técnicas e tokens nunca aparecem no frontend, respostas ou logs.
- As rotas de dados funcionam somente após autenticação institucional validada.
- Consultas à API smuP permanecem somente de leitura.
- Teste real em homologação com conta autorizada antes de liberar produção.
