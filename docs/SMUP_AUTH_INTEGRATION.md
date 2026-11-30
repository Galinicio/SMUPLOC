# Integração de autenticação SMUP → SMUPLOC

## Responsabilidades

- O SMUP continua sendo a fonte oficial de identidade, cargos, hierarquia e permissões.
- O bot/fluxo oficial do SMUP no Telegram continua responsável pela autenticação da pessoa, incluindo o desafio por SMS já utilizado pelo SMUP.
- O SMUPLOC não cadastra usuários, não cria administradores e não permite escolher ou alterar o próprio perfil.

## Configuração do frontend

Editar `js/config.js` somente com URLs públicas:

- `smupLoginUrl`: URL HTTPS de início do fluxo de autenticação do SMUP/Telegram.
- `smupApiBaseUrl`: URL HTTPS do backend que valida o código de retorno e emite a sessão do SMUPLOC.

Não colocar tokens, chaves privadas, senhas ou segredos no frontend.

## Contrato necessário com o backend SMUP

1. O SMUPLOC redireciona para `smupLoginUrl` com `client=smuploc`, `redirect_uri` e `state`.
2. O SMUP autentica a pessoa pelo fluxo oficial e redireciona para o `redirect_uri` com um código temporário de uso único (`smup_code`) e o mesmo `state`.
3. O frontend confere o `state` e envia o código para `POST /api/auth/smup/exchange`.
4. O backend valida o código diretamente com o serviço SMUP, valida o redirect URI, impede reutilização/expiração do código e devolve uma sessão opaca/token de curta duração.
5. Resposta esperada:

```json
{
  "token": "token-de-sessao",
  "user": {
    "id": "id-estavel-no-smup",
    "name": "Nome exibido",
    "role": "technician",
    "profileId": "perfil-id",
    "hierarchy": { "level": "..." },
    "permissions": ["map.read", "device.navigate"]
  }
}
```

6. `GET /api/me` deve devolver o usuário e as permissões atuais da sessão. A autorização real deve ser validada no servidor em cada operação protegida, não apenas escondendo botões no navegador.

## Segurança e limites atuais

- O frontend usa `state` para vincular o retorno à sessão de navegação.
- O código de retorno deve ser de uso único e ter validade curta.
- Somente HTTPS em produção.
- A sessão é mantida em `sessionStorage`, não em `localStorage`.
- A integração está preparada, mas não funciona até que as URLs e o contrato backend acima sejam fornecidos/implementados pelo SMUP.
- O protótipo reconhece administrador, gestor, técnico e cliente. O perfil gestor recebe uma interface-base sem privilégios administrativos locais; os recursos específicos devem ser liberados por permissões explícitas do SMUP. Perfis desconhecidos são bloqueados e nunca convertidos automaticamente em administrador.
- O modo demonstração local permanece separado da autenticação oficial e não representa um usuário real.
