# SMUPLOC — Arquitetura-alvo web-first

## Visão geral

A arquitetura desejada mantém o navegador como ambiente principal de execução. O servidor não deve processar localização, renderizar mapas ou calcular rotas se o dispositivo puder fazê-lo localmente.

```text
Celular / computador
  └── Navegador / PWA
      ├── Interface e mapas
      ├── Modelo espacial local
      ├── Roteamento e otimização
      ├── QR / câmera / marcadores visuais
      ├── Estimativa de movimento (experimental)
      ├── Cache e dados offline
      └── Gráficos e análises locais
             │
             ├── Backend mínimo SMUPLOC
             │     ├── validação do fluxo oficial de autenticação
             │     ├── sessão e autorização
             │     ├── isolamento por organização
             │     └── sincronização, quando necessária
             │
             └── API oficial SMUP
                   ├── identidade e permissões
                   ├── cadastro oficial de ativos
                   └── dados de monitoramento (somente leitura)
```

## Separação de responsabilidades

### Navegador
- Interface responsiva e touch-first.
- Renderização 2D/3D.
- Seleção de edifício, pavimento, setor, ambiente e ativo.
- Geometria de mapas e camadas.
- Cálculos de rota e ordenação de visitas.
- Leitura QR e reconhecimento de marcadores quando suportado.
- Processamento de imagens local.
- Cache de arquivos e consulta offline de dados previamente autorizados.
- Relatórios e gráficos a partir de dados recebidos.

### Backend SMUPLOC — somente quando necessário
- Troca segura do código de autenticação com a SMUP.
- Emissão e revogação de sessão.
- Verificação de permissões e escopo de organização.
- Proteção de rotas e recursos.
- Sincronização de cadastros locais, tarefas e evidências, se a API SMUP não oferecer isso diretamente.
- Auditoria e controle de acesso.

Não criar microserviços separados para mapas, rotas ou processamento de imagem.

### API SMUP
- Fonte oficial da identidade, perfil, hierarquia e permissões.
- Fonte oficial dos dados de monitoramento e ativos, conforme endpoints e contrato disponibilizados.
- SMUPLOC consome dados; não controla o hardware.

## Modelo espacial e rede de navegação

Modelo local versionado já implementado na Etapa 1 e ampliado na Etapa 2. Ainda não é o contrato oficial da API SMUP:
- **Site/Unidade:** hospital, prédio ou instalação.
- **Building:** edifício dentro da unidade.
- **Floor:** pavimento, com identificador, nome e ordem vertical.
- **Space:** sala, corredor, área técnica, UTI, laboratório, CAF, elevador, escada etc.
- **Geometry:** limites e posição do espaço em coordenadas locais.
- **NavigationNode:** ponto caminhável de decisão, entrada, cruzamento ou conexão.
- **NavigationEdge:** ligação caminhável entre nós, com distância, largura, acessibilidade, sentido e estado.
- **VerticalConnector:** elevador, escada ou rampa conectando pavimentos.
- **Anchor:** referência espacial física, como QR ou marcador visual, ligada a uma coordenada conhecida.
- **Asset:** sensor, central ou equipamento, ligado ao ambiente e à coordenada local.
- **Observation:** leitura/status recebido da SMUP, com horário e origem.

IDs devem ser estáveis e únicos dentro do escopo apropriado. Coordenadas precisam declarar seu sistema de referência local, escala e pavimento. Não misturar latitude/longitude com X/Z do mapa sem transformação explícita.

### Implementação local atual

- `SpatialModel` define edifício, pavimento, referência local X/Z, escala e geometria de espaços.
- `IndoorGraph` guarda nós e arestas por edifício. Cada nó tem pavimento/ambiente, tipo e posição; cada aresta define o trecho caminhável, largura, acessibilidade, sentido e bloqueio.
- Arestas entre pavimentos só podem usar elevador, escada ou rampa com o mesmo tipo de conector nas duas pontas.
- A navegação executa Dijkstra no grafo explicitamente cadastrado. A grade A* anterior permanece como compatibilidade quando a rede nova ainda não foi configurada para o destino selecionado.
- A rede é local e acompanha os arquivos JSON de exportação dos pavimentos; não existe sincronização entre técnicos nesta etapa.
- Conexões cruzando obstáculos cadastrados são recusadas e a rota revalida as arestas no cálculo.


## Compatibilidade e migração

- Não descartar o modelo atual de ambientes/equipamentos em `localStorage` sem migração.
- Criar adaptadores para dados legados quando isso for mais seguro do que reescrever tudo.
- Preservar importação/exportação JSON enquanto sincronização multiusuário não estiver ativa.
- Evitar salvar imagens grandes no localStorage; avaliar IndexedDB para plantas e anexos.
- Separar dado oficial SMUP, dado local de apoio e dado fictício de demonstração.
- Registrar origem, horário e estado de sincronização dos dados.

## Bibliotecas e tecnologias preferenciais

Preferir primeiro capacidades nativas (Canvas/SVG, Web Workers, IndexedDB, Service Worker, Web Crypto, MediaDevices). Reutilizar bibliotecas já carregadas no projeto quando adequadas.

Candidatas a uso justificado:
- Leaflet para mapas/camadas 2D, sem exigir mapa terrestre.
- Three.js para visualização 3D, somente quando houver demanda concreta.
- A* ou Dijkstra em módulo de roteamento testável.
- OpenCV.js ou detector de marcadores leve para visão computacional, após prova de conceito.
- PDF.js para leitura de plantas PDF, já carregado no HTML.

Cada dependência nova precisa de análise de licença, tamanho, manutenção, compatibilidade móvel e possibilidade de execução local.
