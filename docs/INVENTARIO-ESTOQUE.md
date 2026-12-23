# Conferência de estoque por QR Code

## Objetivo
A área **Estoque** é uma ferramenta independente da conferência específica de sensores. Ela permite carregar uma planilha de itens, ler QR Codes de etiquetas e comparar os identificadores encontrados com os registros do arquivo.

## Como usar
1. Abra **Estoque** no menu principal.
2. Selecione um arquivo Excel (.xlsx/.xls) ou CSV.
3. Escolha a coluna que identifica cada item (código, patrimônio, serial, etiqueta etc.).
4. Inicie o leitor e permita o acesso à câmera. O navegador precisa estar em HTTPS ou localhost.
5. Leia os QR Codes. O sistema mostra o identificador extraído e mantém disponível o conteúdo original completo para conferência.
6. Se a câmera não estiver disponível, cole manualmente o conteúdo do QR Code.
7. Revise os itens não lidos, os códigos fora da planilha e as duplicidades.
8. Exporte o relatório CSV.

## Como a identificação funciona
O leitor tenta reconhecer identificadores comuns em conteúdos JSON (por exemplo, código, patrimônio, serial, MAC, ROM, UUID ou ID) e parâmetros comuns de URLs. Se não encontrar um campo conhecido, utiliza o conteúdo integral do QR como identificador. Por isso, selecione na planilha a coluna correspondente ao identificador realmente impresso no QR. O conteúdo original continua disponível no histórico.

## Privacidade e limites atuais
- O Excel/CSV e os quadros da câmera são processados no navegador. Os dados da conferência não são enviados à API nem gravados no banco.
- A leitura de QR utiliza BarcodeDetector quando disponível e jsQR como alternativa. As bibliotecas Excel/QR alternativas são carregadas de CDNs quando necessário.
- A conferência não altera o estoque oficial e não cria/corrige cadastros.
- O backend já inclui uma ponte autenticada e somente de leitura para os endpoints documentados de login, listagem de objetos, resumo atual e histórico da API smuP. Ela só funcionará após configurar SMUP_API_USERNAME e SMUP_API_PASSWORD como segredos do servidor e garantir a sessão autenticada do SMUPLOC. O guia não apresenta uma busca por QR/serial/MAC; a relação entre o QR e ID_OBJ precisa ser confirmada com a SMUP. Veja docs/INTEGRACAO-API-SMUP.md.
- A API local do SMUPLOC não deve ser confundida com a API oficial da SMUP Web. O status de saúde local não comprova integração institucional.
