# Preparar o VS Code para testar o login pessoal SMUP

Este procedimento prepara o Windows para um teste isolado do endpoint oficial de login. Ele **nao ativa a autenticacao no SMUPLOC** e nao grava senha ou token no projeto.

## 1. Programas necessarios

- Visual Studio Code.
- Git para Windows.
- Node.js 20 ou superior (necessario para executar o projeto SMUPLOC).
- Windows PowerShell 5.1 ou PowerShell 7 (ja disponivel no Windows).

No VS Code, abra **Terminal → Novo Terminal** e selecione PowerShell.

Confira as instalacoes:

```powershell
git --version
node --version
npm --version
```

O Node deve mostrar v20 ou superior. Se algum comando nao for reconhecido, instale o programa correspondente e reinicie o VS Code.

## 2. Atualizar a copia do projeto

No terminal do VS Code, entre na pasta onde o repositorio SMUPLOC ja esta clonado. Exemplo:

```powershell
cd "$HOME\Desktop\SMUPLOC-GITHUB"
```

Se sua pasta estiver em outro local, ajuste somente esse caminho.

Depois execute:

```powershell
git status
git fetch origin
git switch chore/vscode-personal-login-test-setup
git pull
npm install
```

Se o Git avisar que existem alteracoes locais, pare e nao use `reset`, `clean` ou descarte arquivos. Primeiro preserve as alteracoes.

## 3. Executar o teste isolado do login

Ainda no terminal PowerShell, execute:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-smup-personal-login.ps1
```

O script:
- solicita seu usuario institucional;
- solicita sua senha em campo oculto;
- envia HTTPS para `POST https://smupweb.com.br/smupweb/app/user/login`;
- verifica apenas o indicador de sucesso e a existencia de `data.TOKEN_SESSION`;
- nunca imprime nem grava o token;
- nao grava a senha em arquivo, .env, historico de comandos ou Git.

A senha existe temporariamente na memoria do processo para montar a requisicao. Feche o terminal ao terminar o teste. Nao habilite transcricao/log de sessao durante a execucao.

## 4. O que o resultado significa

- **LOGIN ACEITO:** a API aceitou as credenciais e retornou o formato esperado. Ainda precisamos confirmar com a SMUP se as consultas respeitam as permissoes individuais dessa conta.
- **REQUISICAO RECUSADA:** a API respondeu com erro HTTP. Isso nao prova sozinho que a senha esteja errada; pode haver bloqueio, politica de conta ou outro motivo.
- **NAO FOI POSSIVEL CONCLUIR:** pode ser rede, DNS, certificado HTTPS ou indisponibilidade.
- **LOGIN NAO CONFIRMADO:** a resposta nao correspondeu ao formato documentado; precisamos analisar o contrato com a equipe SMUP sem expor a resposta sensivel.

## 5. Limites de seguranca

- Nao cole sua senha ou TOKEN_SESSION no chat.
- Nao coloque credenciais pessoais no arquivo `.env` nem em `SMUP_API_USERNAME` / `SMUP_API_PASSWORD`; essas variaveis pertencem a uma eventual conta tecnica de integracao, nao ao login humano.
- Nao altere o middleware fail-closed nem tente chamar rotas protegidas com token manual.
- Este teste nao consulta objetos, nao altera dados e nao envia comandos a sensores.
- Mesmo com login aceito, a autenticacao do SMUPLOC continua bloqueada ate validarmos identidade, permissoes, sessao e revogacao.

## 6. Proximo passo apos o teste

Compartilhe apenas o texto do resultado (por exemplo, LOGIN ACEITO ou HTTP 401). Nunca compartilhe usuario, senha, token ou resposta integral da API.
