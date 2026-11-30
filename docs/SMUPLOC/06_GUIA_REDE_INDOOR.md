# Guia de configuração da rede de navegação indoor

Este guia descreve como preparar a rota por grafo da Etapa 2. A rede é cadastrada manualmente por quem conhece a planta. O sistema considera caminháveis somente os trechos conectados e validados.

## 1. Preparar os pavimentos

Crie/importa os mapas dos pavimentos do mesmo edifício usando os mesmos nomes de instituição/cliente e unidade/edifício. O seletor de ambientes agrupa esses mapas. O identificador oficial de organização da SMUP ainda não está disponível nesta integração local.

Calibre a escala de cada planta usando uma distância conhecida. As coordenadas do grafo usam o sistema local X/Z em metros de cada pavimento; uma coordenada do térreo não é reutilizada como posição de outro andar.

## 2. Cadastrar os pontos caminháveis

No painel **Rede de caminhos e conexões entre pavimentos**:

1. Escolha o tipo do ponto e informe um nome identificável.
2. Toque em **Marcar ponto no mapa**.
3. Toque exatamente no mapa onde existe um cruzamento, entrada, porta, passagem ou conector.
4. Repita nos demais pontos do percurso.

Pontos de passagem devem representar mudanças de direção e cruzamentos. Para um corredor longo e reto, use pontos nas extremidades e acrescente pontos intermediários onde houver curvas.

## 3. Conectar os pontos

Selecione os pontos inicial e final e escolha o tipo da conexão:

- **Caminho / corredor:** trecho caminhável no mesmo pavimento.
- **Passagem por porta:** conexão no mesmo pavimento que passa por uma porta.
- **Elevador, escada ou rampa:** ligação vertical entre dois pavimentos.

Para conectar pavimentos, cadastre um ponto do mesmo conector em cada andar. Exemplo: um ponto do elevador no térreo e outro ponto do mesmo elevador no 1º andar. Selecione os dois e escolha **Elevador**. Os dois pontos precisam ter o tipo correspondente ao conector escolhido.

Cada conexão é um segmento reto entre dois pontos. Em corredores com curvas, crie pontos intermediários para representar a trajetória real. Conexões que cruzam uma parede/obstáculo cadastrado ou uma área marcada como **Área restrita** no pavimento são recusadas. Uma porta precisa estar representada por uma abertura real na parede desenhada; não atravesse uma parede contínua nem uma área restrita com uma conexão.

A largura livre é registrada na conexão. Trechos estreitos com menos de 0,9 m e escadas não são classificados como acessíveis para cadeira de rodas. A opção **Somente rota acessível** remove esses trechos da busca.

## 4. Bloquear um trecho

A lista de conexões mostra cada ligação cadastrada. Use **Bloquear** para impedir temporariamente que novas rotas usem um trecho. Use **Liberar** quando a passagem voltar a estar disponível. A alteração fica salva no cadastro local do edifício.

## 5. Calcular uma rota

1. Marque sua posição no mapa ou leia uma referência QR válida.
2. Selecione um equipamento na busca ou escolha um ponto/equipamento no campo **Rota pela rede cadastrada**.
3. Ative **Somente rota acessível** quando necessário.
4. Confira o percurso desenhado e as instruções abaixo do mapa.

Para iniciar e finalizar em um grafo, o sistema procura um ponto da rede a até 12 m da posição informada. O segmento de aproximação também é conferido contra os obstáculos do pavimento. Sem ponto próximo, sem conexão entre os trechos ou sem conector vertical, o sistema informa que não encontrou rota; não desenha um salto direto entre os pavimentos.

O valor em metros informa os trechos horizontais cadastrados. A altura/percursos verticais não é convertida em distância métrica nesta versão; elevador, escada e rampa aparecem como instruções separadas.

## 6. Otimizar várias visitas

Marque os pontos/equipamentos que precisam ser visitados e toque em **Otimizar ordem das visitas**. O sistema sugere uma sequência pela heurística de menor próximo percurso, respeitando os bloqueios e a acessibilidade selecionada. Destinos sem conexão são informados separadamente.

Essa heurística é uma sugestão prática, não uma prova do menor percurso global para todas as combinações. O mapa abre a rota para a primeira parada sugerida; depois de concluir uma visita, selecione a próxima parada para recalcular a orientação.

## 7. Persistência e compartilhamento

A rede é salva localmente no navegador, por edifício. Ao exportar um pavimento em JSON, o arquivo também inclui o grafo do edifício. Importe os arquivos de cada pavimento que precisar utilizar no outro dispositivo; o grafo compartilhado é mesclado pelos identificadores.

Ainda não existe sincronização multiusuário/API nesta etapa. Alterações feitas em um dispositivo não aparecem automaticamente nos demais.

## Limitações importantes

- A rede não é extraída automaticamente da imagem da planta; cada ponto e conexão deve ser conferido por uma pessoa que conheça o local.
- A rota é tão confiável quanto a planta, a escala, os pontos e as conexões cadastradas.
- A posição do técnico ainda depende de marcação manual, QR ou da estimativa experimental por passos já existente. O grafo não cria rastreamento automático.
- Não usa GPS, BLE, UWB ou Wi-Fi RTT para localização indoor.
- Dados e permissões oficiais da SMUP não são alterados. Nenhum comando é enviado a sensores ou centrais.
