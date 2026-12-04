# SMUPLOC — Decisões e regras obrigatórias

Estas regras prevalecem sobre sugestões de implementação feitas por qualquer colaborador ou IA.

## Acesso e identidade

1. Usuários reais devem usar no SMUPLOC a mesma identidade/conta e autenticação institucional que usam no SMUP.
2. O canal de entrada ainda não foi definido: poderá ser pelo aplicativo da SMUP ou pelo bot oficial no Telegram, conforme decisão e contrato da SMUP.
3. A SMUP valida a pessoa e é a fonte oficial de identidade, perfil, cargo, hierarquia, organização/cliente e permissões.
4. O SMUPLOC não cria cargos, não permite que o usuário escolha seu próprio perfil e não concede privilégios por cadastro local.
5. Não criar login paralelo por CPF, telefone, e-mail/senha ou conta administrativa local para usuários reais.
6. Enquanto a integração oficial não estiver disponível, a demonstração sem login pode ser acessada para avaliação. Ela não autentica usuários, mantém dados somente no navegador e não deve receber informações reais ou confidenciais. O SMUPLOC não terá login avulso: o acesso real começará pelo aplicativo da SMUP ou pelo bot oficial, conforme o contrato a ser definido.
7. A autorização deve ser validada no backend em toda operação protegida. Ocultar botões no frontend não é segurança.

## Fluxo federado esperado

Fluxo-alvo conceitual, sujeito ao contrato oficial da SMUP:
1. Usuário inicia a autenticação pelo canal oficial que a SMUP definir (aplicativo da SMUP ou bot oficial no Telegram).
2. A SMUP autentica e identifica o usuário com a mesma conta institucional usada nos serviços SMUP.
3. A SMUP disponibiliza ao SMUPLOC um mecanismo oficial de autenticação e retorno de identidade; formato e canal ainda estão pendentes de definição.
4. Backend SMUPLOC valida a resposta diretamente com a SMUP conforme o contrato oficial, incluindo as proteções contra falsificação e reutilização que esse mecanismo exigir.
5. Backend SMUPLOC emite sessão própria segura com identidade e permissões verificadas pela SMUP.
6. A cada requisição protegida, backend verifica sessão, permissão e organização.

Não inventar URL, endpoint, payload, algoritmo, segredo, fluxo de entrada ou nome final de permissão. Usar o contrato real quando a equipe SMUP o fornecer.

## Teste local da aplicação

1. A interface deve poder ser executada em `localhost` para teste sem API oficial, credenciais da SMUP, PostgreSQL ou sincronização remota.
2. O comando de desenvolvimento é `npm run dev`; a aplicação fica disponível em `http://127.0.0.1:4173`.
3. Enquanto a integração oficial não estiver configurada, a demonstração sem login pode ser usada em localhost e no site estático público. Ela não autentica o usuário, salva dados apenas no navegador e não deve ser usada com informações reais ou confidenciais. O frontend não oferece formulário de usuário/senha; o acesso autenticado será pelo aplicativo SMUP ou bot oficial, após definição do contrato.
4. Testes do backend e da sincronização são uma etapa separada; exigem banco local e configuração de desenvolvimento, mas não devem depender de credenciais da API oficial até a integração ser autorizada.

## Hardware e monitoramento

- SMUPLOC é uma interface de consulta, localização e apoio operacional.
- Não enviar comandos para sensores, centrais ou unidades.
- Não alterar parâmetros, firmware, calibração ou configuração do hardware.
- Não presumir que todos os equipamentos tenham BLE, UWB ou recursos de posicionamento.
- Status e leituras precisam vir de dados reais da API SMUP. Não inventar estados operacionais.
- Dados de demonstração devem ser identificados claramente como fictícios e nunca confundidos com dados reais.

## Segurança obrigatória

- HTTPS em produção.
- Segredos e tokens privados somente no servidor; nunca embutir em HTML/JS ou arquivos públicos.
- Sessão web preferencialmente em cookie `HttpOnly; Secure; SameSite`, com proteção CSRF apropriada.
- Códigos temporários de autenticação curtos, de uso único e protegidos contra repetição.
- Validação de autorização e escopo da organização no backend em cada leitura/escrita.
- Negação por padrão para rotas e recursos sem permissão explícita.
- Validação de entrada no servidor; limitar tamanho/tipo de payload e uploads.
- CORS por allowlist explícita; CORS não substitui autenticação.
- CSP, proteção contra XSS, CSRF e dependências vulneráveis.
- Auditoria para eventos administrativos e operações sensíveis.
- Não registrar tokens, códigos temporários, senhas ou dados pessoais desnecessários nos logs.
- QR Code identifica um recurso; não pode conter credenciais ou autorizar acesso por si só.
- Tratar plantas, SVG, PDFs, imagens e arquivos importados como entrada não confiável.
- Dados offline devem ser mínimos, ter escopo de organização e política de expiração/limpeza.
- Não expor ambientes ou equipamentos de outra organização.

## Tecnologia e custo

- Preferir APIs nativas do navegador e bibliotecas open source maduras.
- Priorizar processamento local para mapas, rotas, imagens e análises.
- Não adicionar servidor alternativo apenas para executar cálculos que o dispositivo consegue executar.
- Não introduzir serviços pagos, chaves comerciais ou dependências de infraestrutura sem aprovação.
- Recursos que dependem de hardware/permissão devem ter diagnóstico de compatibilidade e fallback.
- Nunca prometer precisão de localização indoor sem medições e validação em campo.

## Regras de contribuição

- Uma tarefa por branch/PR.
- Não trabalhar diretamente na `main`.
- Não alterar autenticação, modelo de permissões ou integração SMUP fora de tarefa explicitamente autorizada.
- Não mudar contratos ou formatos de dados compartilhados sem documentar migração e compatibilidade.
- Antes de remover comportamento existente, identificar quem o utiliza e criar teste de regressão.
- Executar `npm run check`; adicionar testes específicos para a funcionalidade.
- Descrever o que não foi testado.
- Não mesclar nem publicar sem autorização do responsável.
