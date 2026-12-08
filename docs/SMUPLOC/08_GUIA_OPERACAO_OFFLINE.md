# Guia de operação offline e sincronização

## 1. Instalação e primeiro carregamento

Abra o SMUPLOC por HTTPS e mantenha a página aberta até que o navegador termine o primeiro carregamento. O Service Worker guarda o shell local (HTML, CSS, JavaScript, manifesto e ícone). Depois disso, o aplicativo pode abrir sem rede nesse mesmo navegador/dispositivo.

Use **Instalar SMUPLOC** quando o navegador oferecer a opção. A instalação depende do suporte do navegador e do HTTPS. A primeira visita exige internet. Bibliotecas e mapas externos só ficam disponíveis offline se tiverem sido carregados e armazenados anteriormente; recursos de API nunca são servidos pelo cache offline.

## 2. Tarefas e evidências

Dentro de **Ambientes e compartilhamento → Operação de campo**:

1. Selecione o ambiente/pavimento correto.
2. Crie a tarefa e, se necessário, preencha a descrição e o checklist (um item por linha).
3. Anexe até quatro imagens por tarefa, com limite de 5 MB por arquivo.
4. Atualize checklist, status e ocorrências conforme o serviço.
5. Use **Exportar relatório local** para baixar o JSON de tarefas, eventos e metadados de evidências.

Tarefas, eventos e fotos são persistidos no IndexedDB do navegador. Fotos permanecem no dispositivo; o relatório JSON exporta metadados e não incorpora os binários. Use os botões de download de cada evidência para guardar as imagens separadamente.

## 3. Check-in e check-out por QR

Toque em **Check-in por QR** ou **Check-out por QR** e aponte a câmera para um QR de ambiente ou de referência espacial reconhecido pelo cadastro local. O check-out exige um check-in aberto no mesmo ambiente. Sem câmera, permissão ou QR conhecido, cancele a ação e use o registro manual da ocorrência na tarefa.

## 4. Estados de sincronização

- **Local/pendente:** existe apenas neste dispositivo e ainda não foi confirmado pelo servidor.
- **Sincronizada:** servidor respondeu e confirmou a versão.
- **Conflito:** o servidor possui uma versão diferente; o sistema preserva a cópia local e a cópia remota para escolha explícita.
- **Bloqueada:** a operação não foi aceita, por exemplo, porque o ambiente remoto não existe mais. Exporte os dados antes de qualquer descarte.

A sincronização usa IDs de operação idempotentes e controle de versão otimista. Repetir a mesma operação não cria uma segunda alteração. Quando o servidor informa conflito, escolha entre manter sua versão local (rebase sobre a versão remota atual) ou usar a versão do servidor.

## 5. Pré-requisitos e bloqueios de segurança

A sincronização remota permanece desativada por padrão. Para liberar, são necessárias as duas configurações no servidor:

- `ENABLE_OFFLINE_SYNC=true`
- `SMUPLOC_SYNC_AUTH_APPROVED=true`

E a configuração do frontend `SMUPLOC_CONFIG.offlineSyncEnabled=true`, além de API HTTPS e sessão autorizada de administrador/técnico.

**Não habilite essas flags antes de integrar e revisar o provedor oficial de identidade da SMUP.** Os endpoints verificam JWT, papel e organização no servidor, mas a autenticação atual do repositório ainda é a implementação própria antiga; estas rotas não substituem nem simulam a autenticação institucional oficial. O canal de entrada (aplicativo da SMUP ou bot oficial no Telegram) ainda não foi definido. A autenticação institucional precisa ser integrada e validada primeiro.

Os endpoints só sincronizam tarefas e eventos de campo. Fotos e arquivos binários ficam locais nesta entrega; não são enviados para a API. O cache do Service Worker nunca armazena respostas de `/api/`, tokens ou dados autenticados.

## 6. Isolamento, logout e limites

- O IndexedDB é separado por conta e organização neste navegador.
- Logout bloqueia o contexto em memória; os registros locais permanecem no dispositivo para não apagar trabalho não sincronizado. A proteção depende do bloqueio da sessão do aplicativo e do perfil do navegador/dispositivo; não é criptografia em repouso.
- Dados offline já baixados podem permanecer no dispositivo até limpeza do navegador ou política de retenção da organização. Não use dispositivos compartilhados sem controle de acesso.
- Não há sincronização em segundo plano garantida pelo navegador. A sincronização ocorre quando o usuário abre o painel e solicita a ação.
- Faça backup/exportação periódica dos dados pendentes.


## 7. Sessão offline limitada

Depois de uma autenticação online confirmada pela API, o aplicativo mantém no armazenamento de sessão somente o perfil mínimo e a validade do JWT, sem salvar senha. Se o aplicativo for reaberto sem rede e o navegador mantiver essa sessão, pode entrar em **Sessão offline limitada** até o vencimento original do token.

- Essa sessão permite consultar e registrar trabalho local no dispositivo.
- Nenhum token é renovado ou recriado offline.
- A sincronização remota fica bloqueada enquanto a sessão estiver offline.
- Quando a rede voltar, o aplicativo valida o token original novamente. Uma resposta 401 (expirado ou revogado) encerra a sessão e não mantém o fallback offline.
- A persistência do armazenamento de sessão entre encerramentos do aplicativo depende do navegador e não é garantida em todos os perfis/modos privados.

A sessão offline não autentica novamente a pessoa e não substitui o provedor oficial de identidade da SMUP. O prazo nunca ultrapassa a expiração já emitida pelo servidor.
