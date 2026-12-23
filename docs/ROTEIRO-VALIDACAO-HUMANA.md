# Roteiro humano de validação do SMUPLOC

Este roteiro reúne somente as atividades que dependem de uma pessoa, de acesso físico ou de confirmação da equipe SMUP. Não é necessário programar.

## Regras antes de começar

- Não usar dados fictícios como se fossem dados reais.
- Não compartilhar senhas, tokens, CPF, telefone ou dados pessoais em prints, mensagens ou chamados.
- Não inserir credenciais técnicas da API SMUP no navegador, no GitHub ou neste documento.
- Não testar em equipamentos críticos nem alterar a nuvem SMUP.
- A integração permanece bloqueada enquanto a autenticação institucional e as permissões individuais não forem confirmadas.
- Cada teste deve registrar data, dispositivo, resultado e evidência sem dados sensíveis.

## Etapa 1 — Validar a versão de desenvolvimento no computador

**Responsável:** pessoa que tem o projeto no Windows.

1. Abrir o PowerShell.
2. Entrar na pasta raiz do projeto SMUPLOC.
3. Confirmar que a branch testada é a versão indicada pelo responsável técnico.
4. Executar `npm install`.
5. Executar `npm run check:frontend`.
6. Executar `npm run check:backend`.
7. Se os dois comandos terminarem sem erros, executar `npm run dev`.
8. Abrir no navegador o endereço local informado pelo terminal (normalmente `http://localhost:8080`).
9. Confirmar que a página abre e que não aparecem equipamentos ou leituras fictícias.
10. Registrar o resultado. Se houver erro, copiar o texto completo do terminal; não tentar corrigir arquivos manualmente.

**Resultado esperado:** interface abre, estado inicial não apresenta dados inventados e os testes automatizados passam.

## Etapa 2 — Confirmar o contrato de login e permissões com a equipe SMUP

**Responsável:** gestor do projeto ou contato técnico autorizado da SMUP.

Solicitar à equipe SMUP respostas por escrito para estas perguntas:

1. Qual é o mecanismo oficial para uma pessoa entrar no SMUPLOC com a mesma conta usada na nuvem SMUP?
2. Existe SSO/OIDC/OAuth ou outro fluxo institucional aprovado? Solicitar documentação oficial e ambiente de homologação.
3. Como o backend valida a identidade e como recebe o identificador estável do usuário?
4. Como são obtidas as permissões efetivas, incluindo organização, unidade e escopo dos objetos?
5. A API de objetos aplica automaticamente as permissões do usuário humano ou a integração precisa aplicar filtros adicionais? Solicitar a regra oficial.
6. Como funcionam expiração, renovação, logout e revogação de sessões?
7. Existem contas de homologação com níveis de acesso diferentes e objetos de teste?
8. Quais operações são oficialmente permitidas? Confirmar que o SMUPLOC terá somente leitura sobre a nuvem e sensores.

**Não enviar senhas por e-mail ou chat.** A equipe deve fornecer documentação e instruções seguras para configurar segredos diretamente no ambiente privado do backend.

**Resultado esperado:** contrato técnico oficial, fluxo de homologação e responsáveis identificados. Sem isso, o acesso protegido continua bloqueado.

## Etapa 3 — Validar objetos e leituras reais em homologação

**Responsável:** equipe SMUP fornece acesso de teste; pessoa autorizada acompanha a validação.

1. Confirmar que o ambiente é de homologação e que os objetos não são críticos.
2. Entrar com uma conta de teste individual, nunca com uma conta compartilhada apresentada como identidade humana.
3. Selecionar um objeto que a conta tenha permissão explícita para consultar.
4. Comparar nome/identificador do objeto exibido no SMUPLOC com o cadastro oficial na nuvem.
5. Comparar algumas leituras atuais e seus horários com a tela oficial da nuvem.
6. Quando aplicável, comparar um intervalo curto de histórico.
7. Repetir com uma conta de menor permissão e confirmar que objetos não autorizados não aparecem nem podem ser consultados por URL direta.
8. Encerrar a sessão e confirmar que o acesso protegido deixa de funcionar.
9. Registrar somente identificadores de teste não sensíveis e resultados; ocultar tokens e dados pessoais.

**Resultado esperado:** dados coincidem com a nuvem e cada conta vê apenas o que está autorizada a ver.

## Etapa 4 — Validar o padrão dos QR Codes

**Responsável:** equipe SMUP confirma o significado do QR; pessoa de campo coleta amostras autorizadas.

1. Solicitar à SMUP a especificação oficial do QR: formato, campo identificador, versão e exemplos.
2. Confirmar se o QR identifica um objeto (`ID_OBJ`), um sensor ou outro cadastro.
3. Solicitar a regra oficial que relaciona o conteúdo do QR ao identificador usado na API.
4. Separar pelo menos três QR Codes reais de equipamentos de teste, com autorização do responsável pelo local.
5. Registrar o conteúdo decodificado de cada QR sem divulgar dados pessoais ou credenciais.
6. Para cada QR, pedir à equipe SMUP a confirmação do objeto/sensor correspondente na nuvem.
7. Testar também um QR inválido, um QR desconhecido e um QR duplicado.
8. Confirmar que um QR desconhecido não abre um objeto por aproximação, busca parcial ou coincidência numérica.
9. Se houver mais de uma correspondência, confirmar que o sistema pede escolha explícita em vez de selecionar sozinho.

**Resultado esperado:** regra determinística e documentada. Sem associação confirmada, o leitor pode apenas mostrar o conteúdo lido e informar que ainda não foi possível localizar o objeto.

## Etapa 5 — Testar câmera e interface em celular

**Responsável:** pessoa com celular Android e, se disponível, outro modelo de aparelho.

1. Abrir o endereço de homologação em HTTPS.
2. Entrar com uma conta de teste autorizada, depois que a autenticação institucional estiver pronta.
3. Verificar se a tela se ajusta à largura do aparelho e se textos e botões são legíveis.
4. Autorizar a câmera somente quando o navegador solicitar para a leitura de QR.
5. Ler um QR de teste conhecido e conferir o resultado com o cadastro oficial.
6. Testar QR inválido e desconhecido.
7. Fechar e reabrir a página e verificar se a sessão se comporta conforme a política oficial.
8. Repetir em conexão Wi-Fi e rede móvel.
9. Se houver modo offline aprovado, desligar a conexão e confirmar claramente o que pode e o que não pode ser consultado. Não presumir que dados offline estejam atualizados.
10. Registrar modelo do celular, navegador, resultado e captura de tela sem dados sensíveis.

**Resultado esperado:** uso compreensível no celular, câmera funcional em HTTPS e mensagens claras para erros e ausência de conexão.

## Etapa 6 — Conferir planta baixa e posicionamento no local

**Responsável:** pessoa que conhece o local e tem autorização para usar a planta.

1. Obter uma planta baixa autorizada e atualizada do ambiente de teste.
2. Confirmar prédio, andar, setor, orientação e escala com o responsável local.
3. Conferir se a planta carregada no SMUPLOC corresponde ao local físico.
4. Escolher um pequeno conjunto de sensores/objetos de teste cuja identidade já tenha sido confirmada.
5. Posicionar visualmente cada item no mapa com acompanhamento de alguém que conheça o local.
6. Conferir cada posição caminhando até o ponto físico, sem tocar, desligar ou reconfigurar o sensor.
7. Corrigir somente a posição visual no SMUPLOC quando necessário.
8. Confirmar que salvar uma planta ou posição não altera qualquer dado na nuvem SMUP nem envia comandos ao equipamento.

**Resultado esperado:** planta e posições coerentes com o espaço físico, com alterações restritas aos recursos próprios do SMUPLOC.

## Etapa 7 — Autorizar publicação e piloto

**Responsável:** gestor/dono do serviço e responsáveis técnicos da SMUP.

Antes de autorizar, conferir:

1. Autenticação individual institucional implementada e homologada.
2. Permissões testadas com contas de diferentes níveis.
3. Consultas à nuvem comprovadamente somente leitura.
4. Credenciais técnicas guardadas apenas nos segredos do backend.
5. CORS restrito ao domínio correto e HTTPS ativo.
6. Testes automatizados aprovados e testes mobile concluídos.
7. Política de logs sem tokens, senhas ou dados pessoais desnecessários.
8. Banco do SMUPLOC separado da nuvem SMUP e sem cadastro paralelo de usuários.
9. Backup e procedimento de recuperação dos mapas e plantas próprios.
10. Plano de reversão caso o piloto apresente falha.

A autorização deve indicar por escrito: ambiente, domínio, unidades/pessoas participantes, período do piloto, responsável técnico e procedimento para interromper o acesso.

**Resultado esperado:** aprovação explícita antes de publicar ou liberar o piloto. Se qualquer requisito de identidade, permissão ou segurança falhar, não liberar acesso real.

## Como enviar os resultados

Para cada etapa, enviar:
- etapa e número do teste;
- resultado: passou, falhou ou bloqueado;
- dispositivo/navegador, quando aplicável;
- mensagem completa do erro, se houver;
- captura de tela sem senhas, tokens, CPF ou telefone.

Não é necessário resolver erros de programação. Basta registrar o que aconteceu e encaminhar a evidência.
