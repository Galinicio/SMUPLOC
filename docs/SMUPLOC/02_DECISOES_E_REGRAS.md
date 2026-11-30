# SMUPLOC — Decisões e regras obrigatórias

Estas regras prevalecem sobre sugestões de implementação feitas por qualquer colaborador ou IA.

## Acesso e identidade

1. Usuários reais só poderão entrar no SMUPLOC partindo do fluxo oficial do bot Telegram da SMUP.
2. O Telegram é o ponto de entrada; não é um provedor de identidade independente criado pelo SMUPLOC.
3. A SMUP valida a pessoa e é a fonte oficial de identidade, perfil, cargo, hierarquia, organização/cliente e permissões.
4. O SMUPLOC não cria cargos, não permite que o usuário escolha seu próprio perfil e não concede privilégios por cadastro local.
5. Não criar login paralelo por CPF, telefone, e-mail/senha ou conta administrativa local para usuários reais.
6. Demonstração local, se mantida, deve ser exclusivamente para desenvolvimento em localhost, isolada e indisponível em produção.
7. A autorização deve ser validada no backend em toda operação protegida. Ocultar botões no frontend não é segurança.

## Fluxo federado esperado

Fluxo-alvo conceitual, sujeito ao contrato oficial da SMUP:
1. Usuário inicia pelo bot oficial Telegram da SMUP.
2. SMUP autentica e identifica o usuário.
3. SMUP fornece um código temporário de uso único ou mecanismo oficial equivalente ao fluxo do SMUPLOC.
4. Backend SMUPLOC valida o retorno diretamente com a SMUP, incluindo estado/nonce, emissor, audiência, destino, expiração e prevenção de replay.
5. Backend SMUPLOC emite sessão própria segura contendo apenas identidade e permissões verificadas.
6. A cada requisição protegida, backend verifica sessão, permissão e organização.

Não inventar URL, endpoint, payload, algoritmo, segredo ou nome final de permissão. Usar contrato real quando a equipe SMUP o fornecer.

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
