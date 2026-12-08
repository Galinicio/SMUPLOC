# SMUPLOC API (fase inicial)

Esta API é um backend próprio do SMUPLOC. Ela **não integra a API oficial da SMUP** e não substitui o smuPweb.

## Estado da implementação

- O fluxo principal do projeto é estruturar e validar o frontend com dados locais/demonstrativos, sem depender desta API ou de PostgreSQL.
- O CI executa somente a validação do frontend (`npm run check:frontend`). Mudanças neste backend não bloqueiam esse fluxo.
- API Node.js/Express com PostgreSQL.
- Isolamento de dados por organização.
- O backend ainda mantém login próprio legado para testes isolados; não é a autenticação oficial da SMUP e não é usado pelo frontend.
- Papéis iniciais: `admin`, `technician` e `client`.
- Ambientes e ativos com operações de leitura/criação/atualização/remoção conforme papel.
- Registro de auditoria para alterações.
- Validação de entrada, limite de requisições de login, Helmet e CORS.
- Migração inicial idempotente em `schema.sql`.

A API ainda não está publicada e o frontend ainda não sincroniza automaticamente com ela. Não exibir um login que pareça operacional enquanto não houver URL HTTPS, banco e serviço publicados e testados. O modo local atual permanece preservado até concluir a camada cliente e validar a migração sem perda.

## Variáveis de ambiente

Obrigatórias:
- `DATABASE_URL`: conexão PostgreSQL.
- `JWT_SECRET`: segredo aleatório com pelo menos 32 caracteres.
- `CORS_ORIGINS`: origens do frontend separadas por vírgula (obrigatório em produção).
- `PORT`: fornecida pela plataforma (padrão local 10000).

Conta administrativa inicial (obrigatória em produção na primeira implantação):
- `BOOTSTRAP_ADMIN_EMAIL`
- `BOOTSTRAP_ADMIN_PASSWORD`
- `BOOTSTRAP_ADMIN_NAME`
- `BOOTSTRAP_ORG_NAME`

O bootstrap cria a organização e o administrador somente quando ainda não há usuários; em produção, email e senha precisam estar configurados juntos. Não coloque segredos no Git. Configure-os no painel de hospedagem.

## Executar localmente

### Testar a aplicação (frontend)

Esse modo não inicia a API e não precisa de PostgreSQL, credenciais da SMUP ou chaves externas:

1. Instale Node.js 20 ou superior e execute `npm install` na raiz do projeto.
2. Execute `npm run dev`.
3. Abra `http://127.0.0.1:4173` e selecione **Entrar na demonstração**. Enquanto a API não estiver configurada, a mesma demonstração também fica disponível no site estático público.

A demonstração não autentica usuários reais e salva dados apenas no navegador/dispositivo. Não use informações reais ou confidenciais. Ela não testa API, login institucional nem sincronização entre dispositivos. O frontend não possui login avulso: a autenticação real será iniciada pelo aplicativo SMUP ou bot oficial, conforme o contrato futuro.

### Testar a API própria

Para testar os endpoints do backend legado, instale PostgreSQL, crie um banco local e configure `DATABASE_URL`, `JWT_SECRET` e as demais variáveis necessárias acima. Depois execute `npm run backend:start` e consulte `GET /api/health`. Isso testa a API própria, não a integração oficial da SMUP.

## Rotas iniciais

- `GET /api/health`: saúde da API e conexão com banco.
- `POST /api/auth/login`: rota legada do backend próprio, não usada pelo frontend nem válida como autenticação institucional SMUP.
- `GET /api/me`: identidade do usuário autenticado.
- `GET /api/users`: lista usuários da organização (somente administrador).
- `POST /api/users`: cria usuário da organização (somente administrador; senha inicial forte definida pelo administrador).
- `GET /api/environments`: lista ambientes da organização.
- `POST /api/environments`: cria/atualiza ambiente (admin/técnico).
- `GET /api/environments/:environmentId/assets`: lista ativos do ambiente.
- `POST /api/assets`: cria ativo (admin/técnico).
- `PATCH /api/assets/:assetId`: atualiza ativo (admin/técnico).
- `DELETE /api/assets/:assetId`: remove ativo (admin).

## Próximas etapas necessárias

1. Provisionar PostgreSQL e serviço web somente depois de revisar e aprovar os custos, configurar segredos e validar HTTPS/CORS.
2. Executar testes de integração com PostgreSQL, login, autorização multi-organização e isolamento de dados.
3. Configurar a URL HTTPS da API no frontend e confirmar o endpoint de saúde.
4. Implementar o início de autenticação pelo aplicativo SMUP ou bot oficial conforme o contrato; não adicionar login avulso por usuário/senha.
5. Mapear os perfis do frontend (`admin`, `tecnico`, `cliente`) para os papéis da API (`admin`, `technician`, `client`).
6. Implementar sincronização incremental e fila offline sem substituir os dados locais automaticamente.
7. Criar exportação/backup, prévia de conflitos e confirmação antes da primeira migração; testar restauração.
8. Só então habilitar sincronização remota por configuração, mantendo fallback local.

## Limitações deliberadas

- A senha `wifismup` nunca deve ser persistida como ID ou segredo de ativo.
- Assinaturas de categoria UC/UC HYB não identificam sozinhas unidades individuais.
- Telemetria, alarmes, histórico e certificados oficiais continuam fora desta API até a futura integração autorizada com a SMUP.
