# Conferência de sensores por QR Code

## Objetivo
A tela **Conferir sensores** compara os identificadores de uma planilha Excel/CSV com os códigos lidos nas etiquetas QR das caixas. Foi criada para a primeira conferência de 44 registros contra 45 sensores físicos, sem presumir previamente qual identificador está faltando.

## Como usar
1. Abra **Conferir sensores** no menu.
2. Importe a planilha `.xlsx`, `.xls` ou `.csv`.
3. Escolha a coluna que contém o identificador individual do sensor (MAC/endereço ROM).
4. Confirme a quantidade de identificadores únicos exibida.
5. Inicie a câmera e permita o acesso; a câmera exige HTTPS ou localhost e navegador compatível com `BarcodeDetector` ou conexão para carregar o leitor alternativo `jsQR` quando necessário.
6. Leia os QR Codes um por vez. Se necessário, digite o código manualmente.
7. Confira os resultados: registros da planilha não lidos, códigos lidos que não constam na planilha e leituras repetidas.
8. Exporte o relatório CSV para documentar a conferência.

## Regras
- A comparação remove espaços e separadores e ignora diferenças entre maiúsculas/minúsculas; os caracteres alfanuméricos restantes precisam ser iguais.
- Códigos repetidos na planilha e leituras repetidas são apontados.
- Um código presente na caixa e ausente na planilha aparece como **fora da planilha**.
- Um código presente na planilha e não lido aparece como **não lido**.
- A tela não cadastra automaticamente sensores nem altera o inventário oficial.
- Os dados da planilha e as leituras ficam apenas na memória da página durante a conferência. Não são enviados para a API nem persistidos no navegador.
- O leitor de Excel carrega a biblioteca SheetJS de um CDN quando necessário; a planilha em si é processada localmente no navegador. CSV não depende dessa biblioteca. O leitor QR usa a API nativa quando disponível e carrega `jsQR` como alternativa; os quadros da câmera são processados no próprio navegador.

## Segurança e API SMUP Web
O recurso de conferência é local e não se conecta à API institucional. A integração oficial permanece desativada até recebermos documentação dos endpoints, método de autenticação, escopos/permissões, ambiente de homologação e regras de tratamento dos identificadores. Não colocar tokens ou senhas no frontend, no repositório ou na planilha.
