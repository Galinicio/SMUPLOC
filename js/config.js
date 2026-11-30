/**
 * Configuração pública da integração federada com o SMUP.
 * Preencher somente com URLs públicas; nunca colocar tokens, senhas ou segredos neste arquivo.
 * smupLoginUrl: início do fluxo oficial do bot/Telegram (que já valida a pessoa por SMS).
 * smupApiBaseUrl: backend confiável que troca o código temporário por sessão e permissões.
 */
window.SMUPLOC_CONFIG = Object.freeze({
  smupLoginUrl: '',
  smupApiBaseUrl: '',
  // Demonstração local disponível somente em localhost; nunca no domínio publicado.
  allowLocalDemo: ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
});
