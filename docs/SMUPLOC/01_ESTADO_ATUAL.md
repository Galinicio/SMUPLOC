# SMUPLOC — Estado atual auditado

> **Atualização de status — 2026-12-08:** o inventário abaixo descreve a implementação anterior à reconstrução e não representa a interface ativa. O reboot frontend-first substituiu a página inicial: cadastro/edição local de equipamentos, ordens, indicadores e backup funcionam com dados fictícios; mapa, rotas, QR, AR, check-in/out e sincronização não estão conectados ou permanecem demonstrativos. Consulte o [roadmap vigente](../../ROADMAP.md) para o estado e a sequência de reconstrução.

> Auditoria documental inicial da branch `main`. Não equivale a teste visual em celular nem a uma validação de produção.

## O que já existe no frontend

### Mapa e cadastro espacial
- Renderização de minimapa e planta em elementos `canvas` pelo módulo `js/minimap.js`.
- Importação/uso de imagem de planta e posicionamento manual de equipamentos.
- Calibração manual da escala em pixels por metro e ferramentas de mapeamento de contorno.
- Cadastro de ambientes e equipamentos no estado local.
- Desenho manual de obstáculos/segmentos para apoiar o roteamento.
- Referências espaciais cadastradas a partir de equipamentos fixos.

### QR e câmera
- Biblioteca `jsQR` carregada no HTML para leitura de QR.
- Biblioteca de geração de QR carregada no HTML.
- Módulo `js/qr-scanner.js` para leitura de códigos.
- QR de ambiente contém identificador e referência/âncora espacial.
- QR de referência pode reposicionar o usuário no ponto cadastrado, se o identificador corresponder a uma âncora conhecida.
- A câmera precisa de contexto seguro (HTTPS ou localhost) e permissão do usuário.

### Navegação e localização
- `js/indoor-routing.js` implementa busca A* em uma grade 2D com obstáculos cadastrados.
- Quando não há obstáculos, a implementação atual pode retornar uma linha direta entre origem e destino. Portanto, isso ainda não equivale a uma rede real de corredores, portas e áreas caminháveis.
- `js/indoor-tracker.js` tenta estimar deslocamento por passos e orientação do dispositivo depois de uma posição inicial.
- O próprio código descreve o rastreamento como experimental e sujeito a deriva.
- `js/spatial-anchors.js` corrige a posição ao reconhecer uma referência QR cadastrada.
- `js/ar-capabilities.js` verifica câmera, sensores, WebGL 2 e suporte a WebXR; diagnóstico não significa que AR esteja funcionando em todos os aparelhos.

### Análise visual e AR
- `js/plan-analysis.js` destaca bordas/contrastes da imagem da planta. Não reconhece automaticamente paredes, portas ou cômodos.
- O HTML carrega A-Frame e MindAR e possui cena AR de demonstração com alvo visual.
- Há recursos de busca/ficha de equipamentos e guia interativo.

### Persistência
- `js/state.js` persiste dados no `localStorage`.
- Exportação/importação JSON permite transportar cadastros entre dispositivos.
- Não há sincronização multiusuário comprovada nessa implementação.
- Para grandes plantas, imagens e anexos, avaliar IndexedDB em vez de ampliar indefinidamente o localStorage.
- Não foi validado neste levantamento um fluxo completo de PWA/offline com manifesto, service worker e reconciliação de dados.

## Backend e autenticação — situação que exige atenção

- O repositório possui backend Express e schema PostgreSQL.
- A implementação atual da `main` contém modelo local de usuários, senhas e papéis próprios, além de endpoints de login/cadastro legados.
- Isso não representa a decisão final de autenticação do produto.
- O cliente `js/api-client.js` ainda contém chamadas legadas de e-mail/senha.
- A interface da `main` consultada ainda exibe login e configuração inicial de administrador.
- O PR #33 (`feat/smup-telegram-auth-adapter`) está aberto e não mesclado nesta auditoria. Ele prepara uma adaptação baseada em Telegram, mas o canal oficial de entrada (aplicativo da SMUP ou bot) ainda não foi definido; a integração real não existe e não deve ser tratada como autenticação pronta para produção.
- Antes de qualquer deploy de autenticação, confirmar o contrato oficial de integração com a equipe SMUP, mover sessão para cookie seguro gerenciado pelo backend, validar código temporário contra SMUP e revisar autorização/isolamento por organização.

## Dependências externas atualmente carregadas no HTML

- A-Frame
- MindAR
- jsQR
- qrcodejs
- PDF.js
- Leaflet
- fontes via Google Fonts

Qualquer nova dependência deve ser justificada por benefício, tamanho, manutenção, licença e alternativa nativa. Não adicionar outra biblioteca para fazer algo já coberto pelo projeto sem necessidade.

## Principais lacunas identificadas

1. Modelo espacial normalizado para edifício, pavimento, espaço, corredor, porta e conector vertical.
2. Rede caminhável de navegação, em vez de depender apenas de linhas/obstáculos desenhados.
3. Roteamento real entre pavimentos, incluindo escadas e elevadores.
4. Mecanismo consistente para QR de salas e QR de equipamentos, com IDs estáveis e validação.
5. Localização contínua confiável: ainda não existe sem infraestrutura adicional; PDR é apenas estimativa.
6. Gestão de permissões oficial baseada nos dados fornecidos pela SMUP.
7. Sincronização segura entre dispositivos e tratamento de conflitos.
8. Validação de isolamento dos dados por organização no backend.
9. Estratégia completa de PWA/offline e testes em aparelhos reais.
10. Integração de leitura dos dados de monitoramento da SMUP, conforme contrato oficial ainda a ser fornecido.

## Regra para interpretar este documento

“Existe no código” não significa “está pronto para uso operacional”. Toda função deve ser classificada como:
- implementada e testada;
- implementada, mas não validada em aparelhos reais;
- protótipo/experimental;
- preparada para integração;
- pendente.

---

## Atualização de implementação — Etapa 1 (PR #34)

A branch `docs/indoor-roadmap-context` agora contém a primeira entrega executável da Etapa 1:

- `js/spatial-model.js`: modelo normalizado local para edifício, pavimento, coordenadas X/Z, calibração e geometrias.
- `js/spatial-editor.js`: editor de polígonos para salas/corredores/áreas e marcadores para portas/elevadores/escadas/rampas.
- `js/state.js` e `js/environments.js`: compatibilidade com registros locais existentes e agrupamento por edifício/pavimento.
- `js/minimap.js`, `js/app.js` e `js/mapear.js`: desenho, captura dos pontos e registro da calibração.
- `index.html` e `css/styles.css`: interface do editor espacial.
- `server/tests/spatial-model.test.js`: testes do modelo, migração e renderização.

**Validação automatizada:** GitHub Actions executou `npm run check` com 29 testes aprovados e nenhuma falha no commit desta revisão.

**Ainda não validado:** comportamento visual e de toque em aparelhos Android/iOS reais; organização por identificadores oficiais da SMUP; integração multiusuário/API; conversão automática de planta em geometrias. Os dados desta etapa continuam locais ao dispositivo.

**Estado naquele marco histórico:** Etapas 2, 3 e 4 ainda estavam pendentes. As implementações das Etapas 2 e 3 estão registradas abaixo. A navegação A* antiga continua disponível como fallback e não deve ser confundida com roteamento por grafo.

---

## Atualização de implementação — Etapa 2 (PR #34)

A branch também contém a primeira versão operacional do grafo de navegação:

- `js/indoor-graph.js`: grafo por edifício, pontos por pavimento, conexões e cálculo Dijkstra.
- Conexões no mesmo pavimento podem ser caminhos ou portas; conexões entre pavimentos exigem elevador, escada ou rampa correspondentes nas duas pontas.
- O cálculo ignora ligações bloqueadas, respeita a opção de acessibilidade e recusa trechos que cruzem obstáculos ou polígonos cadastrados como área restrita.
- Destinos podem ser pontos do grafo ou equipamentos posicionados; a origem e o destino precisam estar próximos de pontos cadastrados (encaixe máximo de 12 m).
- A rota apresenta instruções por trecho e conectores verticais. Não desenha uma linha reta entre pavimentos.
- Há uma heurística de ordem de visitas para várias paradas; ela sugere o próximo menor percurso alcançável, não garante ótimo global.
- O grafo é salvo em `localStorage` por edifício e é incluído na exportação/importação JSON dos pavimentos.

**Validação automatizada:** GitHub Actions executou `npm run check` com **41 testes aprovados e nenhuma falha** no commit `49434ec9b9ea79ebbf3cac5af6d8727458f42c80`.

**Validação ainda necessária:** teste visual e de toque em desktop e aparelhos Android/iOS reais. O grafo permanece local; ainda não existe sincronização multiusuário. A distância reportada cobre trechos horizontais; não estima distância vertical. A topologia deve ser cadastrada manualmente e conferida por quem conhece o prédio.

Guia operacional: `docs/SMUPLOC/06_GUIA_REDE_INDOOR.md`.


---

## Atualização de implementação — Etapa 3 (PR #34)

A branch adiciona a primeira versão integrada da localização assistida:

- `js/indoor-positioning.js`: núcleo testável para origem manual/QR, projeção de passos, orientação, suavização angular, margem de incerteza heurística e correção por âncora.
- `js/indoor-tracker.js`: integra o núcleo aos sensores; a cada passo atualiza posição, distância acumulada e incerteza; nova referência QR reinicia a deriva.
- `js/spatial-anchors.js`: resolve marcadores contra equipamentos fixos marcados como referência no ambiente atual. QR estruturado inclui versão, ambiente e ID estável da âncora; coordenadas vêm do cadastro local.
- `js/equipments.js` e `index.html`: ação administrativa para gerar QR de referência e painel com origem/qualidade estimada da posição.
- `js/scanner.js`: marcação manual reinicia a estimativa para não herdar deriva anterior.
- Calibração por distância medida calcula o passo médio pela contagem e pelo percurso realmente medido.

**Segurança e limites:** QR desconhecido, versão não suportada ou ambiente divergente não corrige a posição. QR legado continua compatível quando aponta para equipamento já cadastrado como referência no ambiente ativo. Os QR não possuem assinatura criptográfica e podem ser copiados; não servem como autenticação. A margem é heurística, PDR pode derivar e o rastreamento permanece local. Não houve validação visual/tátil em aparelho real nesta execução.

Guia: `docs/SMUPLOC/07_GUIA_POSICIONAMENTO_ASSISTIDO.md`.


---

## Atualização de implementação — Etapa 4 (PR #34)

A branch adiciona a primeira versão de operação offline-first:

- PWA com manifesto, ícone, Service Worker, shell versionado e tela de fallback offline.
- Cache de arquivos locais e recursos estáticos; o Service Worker ignora integralmente `/api/` para não armazenar respostas autenticadas.
- Botão opcional para guardar bibliotecas de câmera/QR de CDNs depois do carregamento inicial.
- IndexedDB para tarefas de campo, checklist, ocorrências, check-ins/check-outs e evidências fotográficas.
- Eventos de check-in/out vinculados a QR reconhecido no cadastro local. Check-out exige check-in aberto no mesmo ambiente.
- Relatório JSON exporta tarefas, eventos e metadados de evidências; as imagens são baixadas à parte e não são embutidas no relatório.
- Endpoints `/api/offline/records` e `/api/offline/sync` com autenticação JWT, papel, isolamento por organização, idempotência, versionamento otimista, bloqueio de concorrência e auditoria.
- Feature gate exige simultaneamente `ENABLE_OFFLINE_SYNC=true` e `SMUPLOC_SYNC_AUTH_APPROVED=true`; por padrão, a sincronização remota fica desabilitada. O frontend também exige `SMUPLOC_CONFIG.offlineSyncEnabled=true`.

**Limites:** fotos/evidências binárias permanecem locais e não são enviadas ao servidor nesta entrega. O Service Worker não armazena respostas de API. O navegador não garante sincronização em segundo plano; o envio é manual quando a rede volta. O logout bloqueia o contexto local da aplicação mas preserva trabalho pendente; IndexedDB não é criptografado em repouso. A sincronização só deve ser habilitada depois da integração/revisão da autenticação oficial da SMUP; a autenticação JWT de e-mail/senha antiga da API própria não equivale ao provedor oficial.

Guia: `docs/SMUPLOC/08_GUIA_OPERACAO_OFFLINE.md`.

**Validação pendente:** CI desta etapa e teste visual/tátil real em desktop e Android/iOS. A implementação não foi publicada no Render.
