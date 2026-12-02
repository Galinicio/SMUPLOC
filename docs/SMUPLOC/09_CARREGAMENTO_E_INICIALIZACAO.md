# SMUPLOC — padrão de carregamento e inicialização

## Objetivo

Manter a interface e o login disponíveis sem depender da resposta de CDNs de recursos opcionais. Uma biblioteca externa lenta ou indisponível não pode bloquear a fila principal de scripts.

## Sequência crítica

1. O navegador interpreta HTML e CSS essencial.
2. js/dependency-loader.js é carregado antes dos módulos e disponibiliza o carregamento sob demanda.
3. Os módulos locais são executados em ordem determinística por scripts clássicos com defer. A ordem existente no fim de index.html é contrato de dependências: não reordenar sem auditar referências globais.
4. O núcleo local (API client, autenticação, modelo espacial e estado) é preparado.
5. A interface, navegação e operações locais são conectadas.
6. A autenticação continua independente de bibliotecas de câmera, QR, PDF e mapa externo.
7. O Service Worker é registrado pela rotina PWA sem bloquear a apresentação da interface.

## Dependências externas sob demanda

| Biblioteca | Quando carregar |
|---|---|
| A-Frame + MindAR | Somente quando a pessoa ativa a câmera/AR |
| jsQR | Quando há vídeo ativo e o leitor QR precisa analisar quadros |
| QRCode.js | Quando o usuário solicita gerar um QR |
| PDF.js | Quando o usuário importa uma planta em PDF |
| Leaflet | Quando o usuário abre o mapa externo |

Todas passam por DependencyLoader, que:
- evita downloads duplicados simultâneos;
- carrega scripts com async;
- aplica timeout de 15 segundos;
- verifica se a API global esperada ficou disponível;
- permite nova tentativa após falha;
- apresenta erro no recurso solicitado, sem travar o restante do aplicativo.

## Cache e offline

- O Service Worker mantém o shell local versionado.
- A versão do cache deve ser incrementada quando um recurso do shell muda.
- A lista SHELL precisa conter /js/dependency-loader.js.
- Recursos de terceiros só entram no cache runtime quando realmente solicitados ou quando o usuário pede explicitamente a preparação offline.
- Respostas autenticadas e rotas /api/ continuam fora do cache.

## Regras para novas dependências

1. Não adicionar CDN como script bloqueante no HTML.
2. Registrar a biblioteca em DependencyLoader com URL e verificação da API global.
3. Carregá-la no ponto de uso, não no boot.
4. Tratar timeout/falha e oferecer nova tentativa.
5. Atualizar testes de integridade e cache.
6. Testar primeiro carregamento, recurso sem internet e retorno após falha.

## Limites da validação

Os testes automatizados verificam sintaxe, ordem, presença dos arquivos e regras do carregador. Eles não substituem testes reais no Chrome/Android/iOS, principalmente para câmera, AR, geolocalização e funcionamento offline.
