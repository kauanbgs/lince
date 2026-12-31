# Conta oficial, selo e suspensão

Tudo é feito em `admin.lincee.site`, com uma conta listada em `ADMIN_EMAILS`.

## Conta Lince

- A conta Lince não é uma linha de `users`: ninguém entra nela, então não há
  e-mail nem senha para proteger. A identidade fica em
  `party-server/cloudflare/social/lince.mjs`.
- Os avisos ficam na tabela `notices`, uma vez só, e o servidor os entrega como
  uma conversa (`social/notices.mjs`). Por isso editar ou apagar vale para todos.
- Cada pessoa vê os avisos publicados depois que criou a conta. Até onde ela leu
  fica em `users.notices_read`.
- Para avisar uma pessoa só, abra a página dela em Usuários. O aviso fica com o
  `notices.user_id` dela, só ela o vê, e ele sai junto se a conta for apagada.
- Um aviso tem até 400 caracteres e 12 linhas, o limite que os apps aceitam.
- Avisos agendados saem na hora marcada; um cron por minuto acorda os apps
  abertos.
- Mensagens, pedidos de amizade e bloqueios para a conta Lince são recusados.
  Nomes como "Lince" e "Lince Oficial" são reservados.

## Selo e suspensão

- Na página de um usuário, em "Selo e acesso". Ficam em `users.verified`,
  `users.suspended_at` e `users.suspended_reason`.
- Suspender encerra as sessões, esconde o perfil e recusa novas entradas com o
  motivo. Amigos e jogos ficam guardados. Contas de administrador não podem ser
  suspensas.
- As ações entram na página Atividade.

## Publicar

No GitHub, em Actions, rode **Publish Lince server** na `main`. Ele testa,
aplica as migrações pendentes e publica o Worker. Precisa do segredo
`CLOUDFLARE_API_TOKEN` no repositório: um token da Cloudflare com o modelo
"Edit Cloudflare Workers" e a permissão D1 Edit.

Pelo computador, dentro de `party-server`, a migração vem antes do Worker, que
lê as colunas novas:

```bash
npx wrangler d1 migrations apply openretro-social --remote --config cloudflare/wrangler.jsonc
npm run deploy
```

Versões do app até a 1.8.1 recebem os avisos, mas não mostram o selo, e o rodapé
da conversa com a Lince diz "Vocês não são mais amigos".
