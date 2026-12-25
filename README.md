# Painel 2027

Painel de trabalho do planejamento, com área de administração. É um site estático, sem servidor e sem etapa de build, feito para o GitHub Pages.

## Como funciona

- **Ver:** a pessoa abre o endereço e digita a senha da equipe.
- **Alterar:** em *Administração*, o administrador entra com um token do GitHub, edita e clica em *Publicar para a equipe*. O painel grava a mudança neste repositório, e a página é atualizada em cerca de um minuto.
- **Preencher:** quem tem a senha muda a situação e as observações das tarefas e dos posts. Isso fica em outro repositório, privado (`planejamento-2027-equipe`), e é liberado em *Administração → Acesso da equipe*.
- **Histórico:** cada publicação vira um commit, então dá para voltar a uma versão anterior.

## Segurança

Os dados ficam em `data/plano.enc.json`, cifrados com AES-256-GCM. A chave sai da senha da equipe (PBKDF2, 600 mil iterações). Sem a senha, o arquivo não pode ser lido.

- Nunca guarde a senha, o token ou a cópia sem senha dos dados neste repositório.
- Trocar a senha protege as versões novas. As antigas continuam no histórico e abrem com a senha antiga.
- O token da equipe fica dentro do plano cifrado e só deve alcançar o repositório `planejamento-2027-equipe`. Ao trocar a senha por segurança, troque também esse token.
- O token do administrador deve valer só para este repositório, com a permissão *Contents: Read and write*.

## Publicar

Em *Settings → Pages*, escolha *Deploy from a branch*, ramo `main`, pasta `/ (root)`. No plano gratuito do GitHub, o Pages só funciona em repositório público.

Se o repositório mudar de nome ou de dono, ajuste `assets/config.js`.

## Testar no computador

```
python3 -m http.server 8000
```

Depois, abra `http://localhost:8000`.
