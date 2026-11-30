# Guia de localização indoor assistida

## 1. Preparar o pavimento

A localização é vinculada ao ambiente/pavimento ativo. Confirme que a planta correta está selecionada, a escala foi calibrada e os equipamentos usados como referências estão posicionados nos locais físicos correspondentes.

## 2. QR do ambiente (marco zero)

1. Entre em **Ambientes e compartilhamento** e selecione o pavimento.
2. Em **Mais opções**, use **Definir marco zero** e toque no ponto exato da planta onde o QR será fixado.
3. Gere o **QR do ambiente** e fixe a impressão exatamente nesse local.
4. Ao ler esse código em outro dispositivo que já tenha o cadastro importado, o ambiente é ativado e a origem fica no marco zero.

O cadastro do ambiente precisa existir no aparelho; o código não baixa uma planta automaticamente.

## 3. QR de referência espacial

1. Cadastre e posicione um equipamento fixo na planta.
2. No painel **Equipamentos**, use **Usar como referência** e confirme que o equipamento não muda de lugar.
3. Use **Gerar QR da referência** e fixe o código no próprio equipamento ou em um ponto físico estável junto dele.
4. Repita em pontos úteis do pavimento, principalmente cruzamentos e áreas onde a estimativa por passos pode acumular erro.

O QR SMUPLOC armazena o ID da referência e o ID do ambiente, não coordenadas. Ao ler o código, o sistema consulta a posição cadastrada localmente. Códigos desconhecidos, versões não suportadas ou referências de outro ambiente não corrigem a posição. QR legados de equipamento continuam compatíveis quando correspondem a uma referência conhecida.

## 4. Posição manual e estimativa por passos

- **Marcar onde estou** continua disponível como alternativa.
- **Começar a orientação** solicita sensores de movimento e orientação somente após o usuário tocar no botão e conceder permissão.
- Entre leituras de referência, a posição é estimada por passos e orientação do celular.
- A leitura de novo QR reposiciona a estimativa e zera a contagem de passos desde a última correção.
- A bússola varia conforme aparelho, interferência magnética e posição do celular. Segure o aparelho de forma consistente e calibre a direção da planta.
- A calibração por distância usa a contagem de passos e a distância realmente percorrida. Evite usar distância em linha reta quando o trajeto teve curvas.

O indicador de incerteza é heurístico, não uma medição estatística nem promessa de precisão. A posição por passos pode derivar; leia outro QR ou marque a posição manualmente para corrigir.

## 5. Limites e segurança

- A localização funciona localmente e não envia dados de rastreamento ao servidor nesta etapa.
- Os QR dependem do cadastro local e de IDs estáveis; não são credenciais, assinatura criptográfica nem prova de identidade.
- QR pode ser copiado. Não use marcador para autenticar pessoas, liberar portas ou conceder acesso.
- Não há triangulação BLE/UWB/Wi-Fi RTT, rastreamento centimétrico ou localização confiável em segundo plano.
- AprilTag/ArUco e WebXR não foram incluídos sem avaliação de benefício, compatibilidade e validação específica.
- O fallback manual permanece disponível quando câmera ou sensores não são suportados.

## 6. Checklist

- [ ] Ambiente/pavimento correto selecionado.
- [ ] Escala e posição dos equipamentos conferidas.
- [ ] Equipamento fixo marcado como referência.
- [ ] QR gerado e fixado no local correto.
- [ ] Leitura QR reposiciona no ponto esperado.
- [ ] Orientação e detecção de passos avaliadas no aparelho real.
- [ ] Nova leitura QR reduz incerteza e corrige deriva.
- [ ] Posição manual testada como fallback.
