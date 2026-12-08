# SMUPLOC — Prompt de trabalho para outra IA

Copie este texto para a IA que receberá uma etapa. Anexe também os documentos deste diretório e informe qual etapa está delegada.

---

Você está colaborando no projeto SMUPLOC, um sistema web de mapeamento, navegação e consulta de equipamentos em ambientes internos.

Antes de programar, leia integralmente:
- `00_CONTEXTO_GERAL.md`
- `01_ESTADO_ATUAL.md`
- `02_DECISOES_E_REGRAS.md`
- `03_ARQUITETURA_ALVO.md`
- `04_PLANO_4_ETAPAS.md`
- a especificação específica da etapa que foi atribuída.

## Regras inegociáveis

- Não invente contrato, endpoint, URL ou payload da SMUP.
- Usuários reais devem usar a mesma identidade/conta e autenticação institucional do SMUP. O canal de entrada (aplicativo da SMUP ou bot oficial no Telegram) ainda não foi definido. A SMUP é a fonte de identidade, cargo, organização e permissões.
- Não crie login local, cadastro de usuários, seleção de perfil ou privilégio local.
- Não altere autenticação ou segurança fora do escopo explicitamente atribuído.
- Não envie comandos nem configurações para sensores ou centrais. O SMUPLOC é somente leitura em relação ao hardware.
- Priorize processamento no navegador e tecnologias gratuitas/open source.
- Não acrescente serviço pago ou servidor separado sem justificativa e aprovação.
- Não faça alterações diretamente na branch `main`.
- Não mescle nem publique.
- Preserve compatibilidade com dados existentes e documente migrações.
- Não apresente recursos experimentais como precisos ou prontos para operação.

## Processo obrigatório

1. Verifique a branch base e o estado atual do repositório antes de editar.
2. Identifique os módulos existentes que já atendem parte da tarefa.
3. Liste arquivos que pretende alterar e explique brevemente por quê.
4. Trabalhe somente no escopo designado.
5. Adicione testes automatizados para regras e casos de erro.
6. Execute `npm run check` e informe o resultado real.
7. Não esconda falhas nem diga que testou em celular se não testou.
8. Abra uma branch/PR própria ou entregue patch claramente delimitado.
9. Informe conflitos ou dependências em relação às outras etapas antes de ampliar o escopo.

## Entrega obrigatória

Responda com:
- objetivo concluído;
- branch e URL do PR (se tiver acesso ao GitHub);
- arquivos alterados;
- decisões técnicas;
- testes executados e resultados;
- limitações e itens não implementados;
- dependências que precisam ser aprovadas;
- riscos de integração com as outras etapas.

Se faltar um contrato ou dado essencial, não invente. Crie uma interface provisória claramente marcada e explique o que precisa ser confirmado pela coordenação do SMUPLOC.
