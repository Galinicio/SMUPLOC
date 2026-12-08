# SMUPLOC — Plano de desenvolvimento em quatro etapas

> **Nota de status (2026-12-08):** este documento registra o plano e as entregas da arquitetura anterior, incluindo as quatro frentes da PR #34. O reboot substituiu a interface ativa; os módulos antigos não devem ser considerados recursos acessíveis na nova aplicação. Para a sequência vigente de reconstrução frontend-first, incluindo QR e rota desenhada em AR, consulte [`ROADMAP.md`](../../ROADMAP.md). A AR continua planejada, não implementada na nova interface.

As etapas são sequenciais na definição dos contratos de dados, mas podem ser desenvolvidas por colaboradores diferentes em branches isoladas depois que as interfaces entre módulos forem aprovadas.

## Etapa 1 — Inteligência espacial e mapas

**Objetivo:** fazer o sistema representar corretamente a estrutura física do edifício.

Escopo:
- modelo de unidade, edifício e pavimento;
- espaços e áreas com geometria;
- camadas de visualização (planta, setores, portas, equipamentos, âncoras);
- escala e coordenadas locais por pavimento;
- importação de planta e vínculo com ambiente;
- cadastro de corredor, sala, porta, escada e elevador;
- busca de ambientes e identificação no mapa;
- compatibilidade com cadastros locais atuais e importação/exportação JSON.

Não faz parte desta etapa:
- localização automática contínua;
- reconstrução 3D automática;
- alteração da autenticação;
- integração não documentada com APIs da SMUP.

Critérios de aceite:
- dois ou mais pavimentos podem ser representados sem misturar coordenadas;
- um ambiente tem ID estável, pavimento e geometria;
- ativos existentes continuam associados ao ambiente correto;
- abrir, editar e exportar/importar um mapa não destrói dados existentes;
- interface utilizável em celular e desktop;
- testes para validação de geometria, coordenadas e migração.

## Etapa 2 — Navegação indoor

**Objetivo:** calcular rotas por áreas realmente caminháveis.

Escopo:
- grafo de nós e conexões entre corredores, portas e espaços;
- algoritmo A* ou Dijkstra sobre o grafo;
- distância/custo das arestas;
- restrições de acesso, bloqueios temporários e rotas acessíveis;
- ligações entre pavimentos por elevador, escada ou rampa;
- rotas passo a passo e estimativa de distância;
- otimização de sequência de visitas de manutenção.

Critérios de aceite:
- rota nunca atravessa uma parede ou espaço marcado como não caminhável;
- caminho alternativo é encontrado quando uma aresta é bloqueada;
- rota entre pavimentos usa conector vertical cadastrado;
- rota acessível respeita restrições definidas;
- ausência de caminho é comunicada, sem desenhar uma linha enganosa;
- testes determinísticos para rotas simples, bloqueios e pavimentos.

Observação: o A* atual em grade pode ser aproveitado ou adaptado. Não presumir que a implementação atual já satisfaz o roteamento por grafo.

### Registro de implementação — Etapa 2 (em revisão)

A branch adiciona a primeira versão operacional da rede de navegação:

- grafo local por edifício, com nós por pavimento e conexões entre pontos;
- cadastro manual de pontos de passagem, portas, entradas, elevadores, escadas e rampas;
- validação de conectores verticais: os dois pontos precisam representar o mesmo tipo de conector em pavimentos distintos;
- cálculo Dijkstra em trechos cadastrados, com bloqueio temporário, sentido opcional e filtragem de acessibilidade;
- recusa de conexões que cruzam obstáculos/paredes ou polígonos marcados como área restrita no pavimento;
- seleção de pontos e equipamentos como destino, com encaixe em nó da rede próximo;
- instruções por trecho e conectores verticais, sem desenhar linhas diretas entre pavimentos;
- sugestão gulosa de ordem para várias visitas, informando destinos sem caminho;
- persistência local por edifício e inclusão do grafo na exportação/importação JSON de pavimento.

**Limites:** o grafo é manual e local; não é reconstruído automaticamente da planta nem sincronizado entre usuários. O encaixe à rede procura ponto em até 12 m. A distância exibida soma trechos horizontais e não estima a distância vertical de elevadores/escadas/rampas. A heurística de visitas não garante ótimo global. Ainda falta validação visual e de toque em Android/iOS reais.

O procedimento de configuração está em `docs/SMUPLOC/06_GUIA_REDE_INDOOR.md`.

## Etapa 3 — Localização indoor assistida

**Objetivo:** melhorar a identificação de onde o técnico está, com precisão e limitações claramente apresentadas.

Ordem recomendada:
1. QR Code de ambiente como referência simples e barata.
2. QR de âncora espacial com ID estável e posição conhecida.
3. Reposicionamento manual e confirmação explícita.
4. Teste de AprilTag/ArUco com processamento local, se houver ganho em relação ao QR.
5. PDR por passos/orientação como estimativa complementar entre âncoras, sem prometer precisão.
6. WebXR/AR apenas como modo opcional em dispositivos compatíveis.

Critérios de aceite:
- leitura de marcador leva a uma âncora válida dentro do pavimento correto;
- códigos desconhecidos ou adulterados são recusados;
- usuário entende se a posição é confirmada, manual ou estimada;
- permissão de câmera/movimento é solicitada somente quando necessária;
- fallback manual sempre disponível;
- deriva do PDR é corrigida por nova âncora;
- nenhum recurso exige rastreamento em nuvem para funcionar.

Fora do escopo sem aprovação:
- BLE/UWB/Wi-Fi RTT com compra ou instalação de hardware;
- rastreamento de funcionários sem política, consentimento e autorização institucional;
- prometer localização centimétrica por câmera ou sensores comuns.

### Registro de implementação — Etapa 3 (PR #34, em revisão)

A branch implementa localização assistida local com:

- QR do ambiente como marco zero, vinculado ao ID do cadastro/pavimento já importado no dispositivo;
- QR de referência espacial com versão, ID de ambiente e ID estável da âncora; as coordenadas são resolvidas no cadastro local, não aceitas diretamente do QR;
- geração do QR de referência para equipamentos fixos marcados por administrador;
- rejeição de marcadores SMUPLOC desconhecidos, versões não suportadas e referências de outro ambiente;
- compatibilidade legada para QR de equipamento quando o identificador corresponde a uma referência conhecida do ambiente ativo;
- posição manual como fallback, reinicializando a estimativa;
- núcleo determinístico em `js/indoor-positioning.js` para passos, projeção por orientação, suavização de bússola e correção por QR;
- incerteza heurística que cresce com passos e é reduzida ao reconhecer uma âncora;
- calibração do comprimento médio do passo pela contagem e distância real medida.

**Limites:** PDR continua experimental e pode derivar; a margem exibida é heurística, não precisão estatística. QR é identificador local copiável, não assinatura criptográfica nem autenticação. Nenhum dado de rastreamento é enviado ao servidor. AprilTag/ArUco, BLE/UWB/Wi-Fi RTT e WebXR não foram adicionados sem validação de benefício e compatibilidade. Testes em aparelhos reais ainda são necessários.

Guia operacional: `docs/SMUPLOC/07_GUIA_POSICIONAMENTO_ASSISTIDO.md`.

## Etapa 4 — Operação, offline e integração de dados

**Objetivo:** tornar o SMUPLOC uma ferramenta operacional robusta para técnicos.

Escopo:
- PWA com manifesto, ícones e service worker;
- cache versionado da aplicação, plantas e dados necessários;
- IndexedDB para mapas/anexos maiores, se justificado;
- filas locais de tarefas/inspeções/evidências;
- sincronização quando a rede voltar, com estados pendente/sincronizado/conflito;
- check-in/check-out por QR;
- checklist e registro de ocorrência;
- exportação de relatório;
- gráficos e indicadores baseados em dados reais da SMUP;
- consulta offline apenas dos dados já baixados e autorizados;
- atualização e expiração de dados locais.

Critérios de aceite:
- app abre offline depois de carregamento prévio;
- mapa e dados locais continuam acessíveis;
- operações pendentes ficam identificadas e não são apresentadas como sincronizadas;
- sincronização repetida não cria duplicatas;
- conflitos são detectados e resolvidos por regra documentada;
- logout/revogação remove ou bloqueia dados sensíveis conforme política;
- nenhuma operação de controle de hardware é criada;
- API valida sessão, organização e permissões no servidor.

### Registro de implementação — Etapa 4 (PR #34, em revisão)

A branch adiciona a primeira versão de operação offline-first:

- `manifest.webmanifest`, ícone próprio, registro do Service Worker e instalação PWA;
- shell versionado em Cache Storage, fallback offline e atualização/limpeza de versões antigas;
- cache de recursos estáticos same-origin; respostas de `/api/`, tokens e dados autenticados nunca são armazenados pelo Service Worker;
- preparo opcional de bibliotecas externas de câmera/QR para uso offline, após ação explícita do usuário;
- `js/offline-ops.js` e `js/offline-core.js`: tarefas locais, checklist, ocorrência, check-in/out por QR e evidências no IndexedDB;
- exportação JSON de tarefas/eventos e metadados das evidências; imagens podem ser baixadas separadamente;
- sincronização API preparada para tarefas e eventos, com chave idempotente por operação, versionamento otimista, isolamento por organização, log de auditoria e resolução explícita de conflitos;
- feature gate duplo no servidor (`ENABLE_OFFLINE_SYNC` e `SMUPLOC_SYNC_AUTH_APPROVED`), ambas desabilitadas por padrão.

**Limites e segurança:** fotos permanecem no IndexedDB local e não são enviadas à API nesta entrega. O relatório JSON inclui metadados, não os binários. O logout bloqueia a sessão de acesso às operações, mas preserva o trabalho não sincronizado; IndexedDB não é criptografado em repouso. A sincronização remota só deve ser habilitada depois da integração e revisão da autenticação institucional oficial da SMUP; o JWT próprio legado do repositório não deve ser tratado como provedor oficial. O Service Worker não garante sincronização em segundo plano; a ação é manual e depende de rede.

Guia operacional: `docs/SMUPLOC/08_GUIA_OPERACAO_OFFLINE.md`.

**Validação pendente:** execução de CI desta etapa e teste manual em desktop/Android/iOS, incluindo primeiro carregamento online, reabertura offline, câmera/QR, persistência e atualização do Service Worker.

## Trabalho paralelo com outras IAs

Cada colaborador deve receber:
- este plano;
- contexto geral;
- estado atual;
- regras obrigatórias;
- arquitetura-alvo;
- somente a especificação da etapa delegada.

Desenvolvimento deve ocorrer em branch própria e PR separado. Etapas que alterem contratos compartilhados precisam primeiro propor o contrato; não implementar formatos incompatíveis em paralelo.

## Definição de pronto comum

- escopo atendido;
- testes automatizados adicionados;
- `npm run check` executado;
- evidência de teste manual em desktop e mobile quando envolver interface;
- acessibilidade básica de teclado/toque preservada;
- sem segredo no frontend;
- sem regressão nas funções existentes;
- documentos atualizados;
- PR aberto e não mesclado até revisão.

---

## Registro de implementação

### Etapa 1 — base espacial inicial

Implementação adicionada nesta branch:

- módulo local versionado `js/spatial-model.js`, com edifício, pavimento, sistema de coordenadas X/Z em metros e espaços;
- agrupamento dos mapas por instituição e edifício, com seleção dos pavimentos no seletor existente;
- identificação de níveis conhecidos (subsolo, térreo e andares numerados), sem atribuir nível quando o nome é ambíguo;
- migração não destrutiva do contorno legado de `cantos` para uma área espacial identificada como `legacy-outline`;
- editor no próprio mapa para desenhar salas, corredores e áreas como polígonos e marcar portas, elevadores, escadas e rampas como pontos;
- desenho das geometrias no canvas do minimapa e do mapa expandido;
- registro explícito da calibração métrica quando o usuário conclui a calibração por dois pontos;
- persistência no cadastro local existente e transporte no JSON de exportação/importação, sem criar servidor adicional.

**Limites desta entrega:** os mapas continuam locais a cada dispositivo; o agrupamento de edifício usa os campos locais de instituição/unidade e não substitui um identificador oficial de organização da SMUP. A geometria dos espaços não é inferida automaticamente da imagem da planta. A validação visual em celulares reais ainda precisa ser feita.

### Etapas seguintes

- **Etapa 2:** grafo de navegação por portas, corredores e conectores verticais. O editor da Etapa 1 registra a geometria; ainda não cria conexões navegáveis entre pavimentos.
- **Etapa 3:** entregue nesta branch em revisão; ver registro de implementação acima.
- **Etapa 4:** primeira versão implementada nesta branch em revisão; ver registro de implementação acima. Sincronização remota segue bloqueada até aprovação da autenticação institucional.
