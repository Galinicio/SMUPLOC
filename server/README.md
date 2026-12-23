# Backend do SMUPLOC

Este serviço é a camada de backend do SMUPLOC. Ele não substitui a nuvem SMUP e não cria contas humanas próprias.

## Regras de arquitetura

- Identidade, login e permissões humanas pertencem à nuvem SMUP.
- O backend deve validar a identidade e as permissões por mecanismo institucional oficial antes de liberar qualquer rota protegida.
- O login local está desativado: `POST /api/auth/login` retorna HTTP 410 (`LOCAL_AUTH_DISABLED`).
- Todas as rotas protegidas retornam HTTP 503 (`INSTITUTIONAL_AUTH_PENDING`) até que o contrato institucional seja implementado e homologado.
- O token técnico usado para consultar a API smuP fica somente no backend e não representa a pessoa que está usando o SMUPLOC.
- Consultas à nuvem SMUP são somente leitura.
- Plantas, ambientes, posições visuais e demais recursos próprios do SMUPLOC ficam isolados e não podem alterar a nuvem ou comandar sensores.
- Nenhum papel local como `admin`, `technician` ou `client` deve ser considerado autorização institucional. O mapeamento só será feito com a matriz oficial fornecida pela SMUP.

## Estado atual

- Backend Node.js/Express com Helmet, CORS, rate limit e validação Zod.
- PostgreSQL opcional na inicialização; schema para recursos próprios do SMUPLOC e auditoria.
- A tabela local de usuários/senhas foi removida.
- Cliente de API oficial smuP implementa as operações documentadas: listar objetos, consultar dados atuais e consultar histórico.
- O token técnico fica em memória e é renovado quando a API responde HTTP 401; o tempo de validade não é presumido.
- As rotas proxy da nuvem continuam bloqueadas pela autenticação institucional pendente.
- O frontend não sincroniza automaticamente com o backend. O editor de planta baixa atual salva plantas e posições apenas no armazenamento local do navegador.
- Nenhum serviço backend foi publicado por esta configuração e nenhuma credencial técnica deve ser colocada no repositório.

## Variáveis de ambiente

- `PORT`: porta do serviço (padrão 10000; fornecida pela plataforma em produção).
- `NODE_ENV`: usar `production` na publicação.
- `CORS_ORIGINS`: lista separada por vírgulas das origens HTTPS autorizadas; obrigatória em produção.
- `SMUP_API_USERNAME`: conta técnica autorizada para consultas à API smuP.
- `SMUP_API_PASSWORD`: senha da conta técnica.
- `DATABASE_URL`: conexão PostgreSQL; necessária somente para recursos próprios persistidos no backend.

Não configure credenciais neste repositório, no HTML, no JavaScript público ou em mensagens. Segredos devem ser inseridos diretamente no painel privado do serviço depois de autorização da SMUP.

## Executar localmente

Na raiz do projeto, com Node.js 20 ou superior:

```powershell
npm install
npm run check:frontend
npm run check:backend
npm run dev
```

O frontend local abre no endereço informado pelo servidor estático. Para iniciar o backend separadamente, execute `npm run backend:start`. Sem banco configurado, `GET /api/health` informa `database: not-configured`. O endpoint de saúde não significa que a autenticação ou a integração real estejam liberadas.

## Rotas

### Saúde e login desativado
- `GET /api/health`: saúde do processo, estado do banco e indicação de configuração técnica.
- `POST /api/auth/login`: retorna 410 `LOCAL_AUTH_DISABLED`.

### Consultas somente leitura à nuvem SMUP
- `GET /api/smup/status`
- `GET /api/smup/objects`
- `GET /api/smup/objects/:objectId/data`
- `GET /api/smup/objects/:objectId/history?dateInit=<unix>&dateEnd=<unix>`

Todas exigem autenticação e autorização institucionais; atualmente retornam 503 até a integração oficial.

### Recursos próprios do SMUPLOC
- `GET /api/environments` e `POST /api/environments`
- `GET /api/environments/:environmentId/assets`
- `POST /api/assets`, `PATCH /api/assets/:assetId`, `DELETE /api/assets/:assetId`
- `GET /api/offline/records` e `POST /api/offline/sync`

Estas rotas também permanecem protegidas. Quando o contrato institucional estiver disponível, as permissões para cada ação deverão ser mapeadas conforme a matriz oficial da SMUP, sem inventar papéis paralelos.

## Publicação no Render

O arquivo `render.yaml` prepara um Web Service separado, com deploy automático desativado. Antes de publicar:
1. confirmar o domínio real do frontend e ajustar `CORS_ORIGINS`;
2. obter autorização para a conta técnica e inserir os segredos diretamente no Render;
3. decidir se PostgreSQL é necessário para os recursos próprios e aprovar custos;
4. implementar e homologar autenticação individual e autorização;
5. validar HTTPS, CORS, logs sem segredos, backup e recuperação;
6. só então habilitar o serviço para usuários.

Não publicar nem liberar dados reais enquanto as rotas protegidas permanecerem em 503.

## Testes

`npm run check:frontend` cobre interface, regras locais, mapa e QR. `npm run check:backend` valida sintaxe, cliente da API e bloqueio HTTP das rotas protegidas. Os testes do cliente smuP usam respostas simuladas: não comprovam conectividade com a conta real nem autorização de dados reais.
