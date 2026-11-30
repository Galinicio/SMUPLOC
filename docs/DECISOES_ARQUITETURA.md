# Decisões de arquitetura — SMUPLOC

## ADR-001 — Telegram como único ponto de entrada de autenticação

**Status:** Aprovada como direção obrigatória para produção.

### Decisão
O único fluxo permitido para autenticar usuários reais no SMUPLOC deverá começar no Telegram, por meio do fluxo oficial de autenticação do SMUP.

### Regras
- Não oferecer login independente por e-mail e senha.
- Não oferecer cadastro local de usuários ou administradores.
- Não aceitar autenticação iniciada diretamente por CPF, telefone ou formulário próprio no SMUPLOC.
- O Telegram é o ponto de partida obrigatório do fluxo; a identidade e a autenticação devem ser confirmadas pelo backend oficial do SMUP.
- O SMUP é a fonte de verdade para usuário, perfil, cargo, hierarquia, organização/cliente e permissões.
- O SMUPLOC consome as declarações/permissões recebidas e não permite ao usuário escolher ou elevar o próprio perfil.
- Qualquer sessão de produção precisa ter origem comprovável no fluxo oficial Telegram → SMUP → SMUPLOC.
- Demonstração local só pode existir isolada em desenvolvimento/homologação, explicitamente desabilitada em produção.

### Fluxo de referência
1. Usuário inicia no Telegram oficial do SMUP.
2. O SMUP realiza a autenticação e os desafios de verificação que já utiliza.
3. O SMUP emite um código temporário, de uso único, vinculado ao cliente SMUPLOC e ao redirect URI previamente cadastrado.
4. O backend confiável do SMUPLOC valida o código diretamente com o SMUP, confere estado, audiência, expiração e redirect URI.
5. O backend cria uma sessão curta para o SMUPLOC e consulta/recebe perfil, hierarquia e permissões oficiais.
6. O SMUPLOC aplica somente as permissões concedidas; o backend valida autorização em cada operação protegida.

## ADR-002 — Segurança em profundidade

**Status:** Requisito de arquitetura.

Proteger a API é necessário, mas não suficiente. A segurança deve abranger:

- Backend/API SMUPLOC: autenticação de serviço, autorização por recurso e organização, validação rigorosa de entrada, rate limiting, proteção contra abuso, CORS restritivo, CSRF quando aplicável, gestão segura de sessão e segredos.
- Integração SMUP/Telegram: HTTPS, validação criptográfica de respostas/webhooks conforme o protocolo oficial, tokens e segredos apenas no servidor, rotação/revogação, proteção contra replay, códigos de uso único e curta duração, validação de audiência/issuer/redirect.
- Frontend: nenhuma chave privada, token de bot ou segredo embutido; CSP, dependências controladas, prevenção de XSS e nenhuma confiança em controles visuais para autorização.
- Dados: isolamento por cliente/organização, menor privilégio, criptografia em trânsito e em repouso quando aplicável, backups protegidos, retenção mínima e trilha de auditoria.
- Infraestrutura: atualizações, permissões mínimas, firewall/rede, gestão de secrets, logs/alertas, monitoramento, backups e plano de resposta a incidentes.
- Operação: revisão de dependências, testes de segurança, gestão de vulnerabilidades e procedimento para revogar sessões/credenciais.

### Princípio
O Telegram autentica a pessoa no fluxo de origem; o SMUP atesta a identidade e as permissões; o backend SMUPLOC valida a sessão e aplica autorização. Nenhuma camada isolada substitui as demais.
