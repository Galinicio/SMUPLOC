# SMUPLOC — Contexto geral do projeto

## Objetivo

O SMUPLOC é uma aplicação web de localização, mapeamento e consulta de equipamentos em ambientes internos. O foco é apoiar técnicos e usuários autorizados a encontrar equipamentos, entender sua localização no edifício, navegar entre ambientes e consultar informações disponibilizadas pela SMUP.

O produto deve evoluir para uma plataforma indoor com:
- mapas de edifícios, pavimentos, setores e salas;
- cadastro e visualização espacial de sensores, centrais e outros ativos;
- navegação por corredores e passagens realmente caminháveis;
- localização assistida do técnico;
- consulta somente leitura dos dados de monitoramento da SMUP;
- ferramentas de inspeção e manutenção;
- funcionamento offline parcial e sincronização quando a API estiver disponível.

## Princípios do projeto

1. **Web-first:** priorizar navegador e PWA, sem exigir aplicativo nativo.
2. **Local-first quando seguro:** mapas, geometria, cálculos e processamento visual devem rodar no dispositivo sempre que possível.
3. **Infraestrutura mínima:** evitar serviços pagos, servidores de localização, banco extra ou serviços de terceiros sem benefício demonstrável.
4. **SMUP como fonte oficial:** identidade, perfil, organização, permissões e dados de monitoramento vêm da SMUP.
5. **Somente leitura do hardware:** o SMUPLOC não configura nem comanda sensores ou centrais.
6. **Evolução incremental:** preservar funções que já funcionam; substituir módulos somente com justificativa, testes e migração compatível.
7. **Precisão honesta:** mostrar quando uma posição é manual, estimada ou confirmada por marcador. Nunca apresentar estimativa como localização exata.

## Repositório

- Repositório: `Galinicio/SMUPLOC`
- Aplicação piloto conhecida: https://smuploc-piloto.onrender.com
- Frontend: HTML, CSS e JavaScript modular sem framework obrigatório.
- Backend existente no código: Node.js + Express + PostgreSQL.
- Testes: Node.js test runner (`node --test`).
- Verificação: `npm run check`.
- Deploy estático do frontend no Render foi usado no piloto. Não presumir que o backend e o PostgreSQL estejam implantados ou integrados ao frontend sem verificar a configuração atual do Render.

## Como trabalhar

- Consultar este pacote antes de alterar o projeto.
- Conferir o estado atual da branch `main` e os PRs abertos antes de iniciar uma tarefa.
- Trabalhar em branch isolada por módulo ou entrega.
- Não fazer commit diretamente em `main`.
- Não mesclar ou publicar sem autorização do responsável pelo projeto.
- Entregar PR, lista de arquivos alterados, testes executados e limitações conhecidas.
