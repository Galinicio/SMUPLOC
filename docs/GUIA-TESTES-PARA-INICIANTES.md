# SMUPLOC — roteiro de testes para iniciantes

Este guia acompanha o botão **▶ Roteiro de testes** dentro de **Configurações**. Ele foi pensado como um tutorial: cada etapa mostra o que fazer, destaca o controle quando ele existe e só permite avançar depois de reconhecer a ação e você confirmar que o resultado visual está correto, ou de você confirmar uma verificação manual.

## Antes de começar

1. Abra o SMUPLOC publicado em HTTPS.
2. Entre pela demonstração sem login enquanto a integração oficial estiver indisponível. Ela não é autenticação real; use apenas dados fictícios.
3. Toque no minimapa no canto inferior para abrir o painel do ambiente.
4. Abra **Configurações** e escolha **Roteiro de testes**.
5. Use dados fictícios com o prefixo TESTE. Não cadastre pacientes, credenciais, sensores reais ou informações confidenciais.

## Como o roteiro funciona

- **Concluído:** o roteiro reconheceu o clique, a digitação ou o envio do formulário; em etapas manuais, você confirmou que executou o teste.
- **Não consigo testar:** registra a etapa como não testada. Isso não é aprovação.
- **Próxima:** só libera depois de uma das duas marcações.
- **Relatório:** no final, baixe o arquivo JSON e guarde junto com as evidências.

O roteiro registra a confirmação do usuário; não é um robô de testes e não prova sozinho que o recurso funcionou corretamente. Confira o resultado visual depois de cada ação.

## Etapas manuais que exigem você

1. **Instalação PWA:** no Chrome do Redmi 15C, menu ⋮ → Instalar app / Adicionar à tela inicial, se a opção estiver disponível.
2. **Modo offline:** desligue Wi-Fi e dados móveis ou ative modo avião. Confirme se a interface abre e se a tarefa local continua visível. Depois, reative a conexão.
3. **Câmera e QR:** permita a câmera e leia um QR de teste. Não use QR como autenticação do usuário.
4. **Toque e rolagem:** teste os botões, painéis, rolagem e planta em retrato no Redmi 15C.

## O que não é validado por este tutorial

- Login real pela autenticação oficial da SMUP (canal de entrada ainda a definir) e acesso à API.
- Sincronização entre diferentes técnicos/dispositivos.
- Persistência compartilhada no servidor e banco de dados.
- Telemetria real, histórico oficial e comandos para sensores/centrais.
- Precisão física da localização indoor ou funcionamento da bússola em ambiente real.
- Segurança de produção completa.

Esses pontos dependem de API, backend, banco, credenciais autorizadas ou testes físicos específicos.

## Glossário rápido

| Arquivo | Para que serve |
|---|---|
| \`index.html\` | Estrutura das telas e controles do aplicativo. |
| \`js/app.js\` | Controlador principal de eventos do mapa. |
| \`js/state.js\` | Estado e dados locais compartilhados entre módulos. |
| \`js/ui-shell.js\` | Monta o menu, os painéis e a disposição da interface. |
| \`js/user-guide.js\` | Central de ajuda com explicações dos recursos. |
| \`js/tutorial-testes-guiados.js\` | Tutorial interativo das etapas de teste. |
| \`js/spatial-model.js\` | Modelo de prédios, pavimentos e espaços. |
| \`js/indoor-graph.js\` | Rede de pontos e conexões usada para calcular rotas. |
| \`js/indoor-routing.js\` | Controles e instruções de navegação interna. |
| \`js/indoor-positioning.js\` | Recursos de posicionamento assistido. |
| \`js/offline-core.js\` | Base local para tarefas e dados offline. |
| \`js/offline-ops.js\` | Tarefas, checklists, evidências e eventos de campo. |
| \`js/pwa.js\` | Instalação PWA, estado de conexão e preparação offline. |
| \`service-worker.js\` | Cache dos arquivos do aplicativo e tela de contingência offline. |
| \`server/index.js\` | API Express e regras de autenticação/autorização do backend. |
| \`server/schema.sql\` | Estrutura das tabelas do banco PostgreSQL. |

### Sobre renomear arquivos

Os nomes acima são mantidos nesta entrega para não quebrar referências de carregamento, testes e cache offline. Alguns nomes antigos podem ficar mais didáticos em uma futura refatoração controlada — por exemplo, \`js/app.js\` para \`js/controlador-principal.js\` e \`js/state.js\` para \`js/estado-compartilhado.js\`. Essa troca deve atualizar todas as referências de uma vez e passar pela suíte de testes antes de entrar na versão publicada.