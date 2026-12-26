<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/marca/eae-logo-branco.svg">
  <img src="src/assets/marca/eae-logo-preto.svg" alt="eae" width="140">
</picture>

# eaebot

**Plataforma de gestão para servidores de Discord: bot, API e painel web em um só projeto.**

Proteção anti-nuke, moderação, tickets, sistemas sociais, VIP, staff e um editor visual de mensagens, tudo configurado pelo painel.

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-0a0a0a?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![discord.js](https://img.shields.io/badge/discord.js-14-0a0a0a?style=flat-square&logo=discord&logoColor=white)](https://discord.js.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15-0a0a0a?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%208-0a0a0a?style=flat-square&logo=mongodb&logoColor=white)](https://mongoosejs.com/)
[![Licença](https://img.shields.io/badge/licença-ISC-0a0a0a?style=flat-square)](LICENSE)

</div>

---

## Sumário

1. [Visão geral](#visão-geral)
2. [Arquitetura](#arquitetura)
3. [Sistemas](#sistemas)
4. [Editor de mensagens e cards](#editor-de-mensagens-e-cards)
5. [Comandos](#comandos)
6. [Começando](#começando)
7. [Configuração](#configuração)
8. [Permissões do painel](#permissões-do-painel)
9. [Deploy](#deploy)
10. [Atualizar](#atualizar)
11. [Desenvolvimento](#desenvolvimento)
12. [Segurança](#segurança)
13. [Solução de problemas](#solução-de-problemas)
14. [Autor](#autor)
15. [Licença](#licença)

---

## Visão geral

O eaebot administra **um servidor de Discord por instalação** (definido em `ID_SERVIDOR`). São três partes no mesmo repositório:

| Parte | Tecnologia | Responsabilidade |
| --- | --- | --- |
| **Bot** | Node.js, discord.js 14 | Comandos de barra, de prefixo e de contexto; eventos de proteção, moderação, voz e social |
| **API** | Express 5, Mongoose 8 | Login com Discord (OAuth2 e JWT), controle de acesso, validação e os dados do painel |
| **Painel** | Next.js 15, React 18, Tailwind CSS 3 | Configuração, prévias ao vivo, gráficos e operação do dia a dia |

O bot e a API rodam no mesmo processo. O painel pode ser servido por ele ou hospedado à parte.

**Princípios do projeto**

- **Nada fixo no código.** As respostas do bot são editáveis: texto, botões, emojis, cores e imagens.
- **Imagem é opcional.** Todo card pode ser desligado ou redesenhado no painel.
- **Negar por padrão.** Uma rota da API sem regra de acesso só responde a donos.
- **Resistente a reinício.** Botões e menus são identificados por `custom_id`, então continuam funcionando depois que o bot reinicia.

---

## Arquitetura

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagramas/resumo-escuro.svg">
  <img src="docs/diagramas/resumo-claro.svg" alt="Como o eaebot funciona: comandos chegam pelo Discord ao bot, e ajustes chegam pelo painel à API. Os dois usam os mesmos sistemas de proteção, moderação, tickets, VIP, social e auditoria, e os dados ficam no MongoDB." width="100%">
</picture>

- **Bot e API são um programa só.** O que você muda no painel vale sem reiniciar.
- **O painel pede, a API confere.** Cada pessoa entra com o Discord, e a API só aceita o que foi liberado para ela.
- **O painel pode ficar em outro lugar.** Em produção, o recomendado é hospedar à parte. Veja `FRONTEND_SEPARADO` em [Configuração](#configuração).

<details>
<summary>Ver o diagrama completo do projeto</summary>
<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagramas/projeto-escuro.svg">
  <img src="docs/diagramas/projeto-claro.svg" alt="Arquitetura do eaebot: pessoas usam o Discord ou o painel, que chegam ao bot e à API no mesmo processo Node.js, com regras compartilhadas, MongoDB e serviços externos." width="100%">
</picture>

</details>

### Banco de dados

<details>
<summary>Ver o diagrama do banco de dados</summary>
<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagramas/banco-escuro.svg">
  <img src="docs/diagramas/banco-claro.svg" alt="Diagrama do banco de dados do eaebot, com 78 coleções agrupadas por área e ligadas ao servidor pelo guildID." width="100%">
</picture>

</details>

O diagrama mostra os campos principais das coleções mais importantes. As outras aparecem pelo nome, na área de cada uma. Os modelos completos ficam em `src/database/models`.

- **As ligações são por ID.** O MongoDB não tem chave estrangeira, então quem cuida delas é o código.
- **IDs de membros, cargos e canais** são os do próprio Discord.
- **Limpeza automática:** os registros de auditoria, o histórico do servidor e os períodos de tempo em call têm prazo para expirar.

### Estrutura

```text
eaebot/
├── src/
│   ├── index.js               Liga o banco, a API e o bot, e inicia as tarefas periódicas
│   ├── handlers/              Carregam os comandos e os eventos
│   ├── comandos/
│   │   ├── slash/             Comandos de barra, por categoria
│   │   ├── message/           Comandos de prefixo
│   │   ├── context/           Comandos do menu de contexto
│   │   └── logica/            Regras compartilhadas entre barra e prefixo
│   ├── eventos/               Reações ao Discord: proteção, logs, voz, tickets e social
│   ├── utils/                 Regras dos sistemas, mensagens, cards e transcripts
│   ├── database/
│   │   ├── index.js           Conexão com o MongoDB
│   │   └── models/            Modelos do Mongoose
│   ├── assets/                Emojis do bot, logo e fonte
│   └── dashboard/
│       ├── app.js             API Express
│       ├── sistemas.js        Lista de sistemas que ligam e desligam no Início
│       ├── middlewares/       Validação do JWT
│       ├── rbac/              Catálogo de permissões e verificação de acesso
│       ├── rotas/             Endpoints
│       └── frontend/          Painel Next.js
│           ├── app/           Página inicial, comandos, login e painel
│           ├── components/
│           │   ├── ui/        Peças básicas
│           │   ├── v2/        Editor de mensagens
│           │   ├── site/      Seções da página inicial
│           │   └── marca/     Logo e peças da identidade
│           ├── hooks/         Login, configurações e atualização
│           └── lib/           Chamadas à API
└── docs/diagramas/            Diagramas deste README
```

Comandos, eventos, modelos e rotas são **carregados automaticamente** das suas pastas. Para criar um sistema novo, o caminho é:

1. modelo em `src/database/models`;
2. eventos em `src/eventos`;
3. endpoints em `src/dashboard/rotas`;
4. regra de acesso em `src/dashboard/rbac/catalogo.js`;
5. chave de ligar e desligar em `src/dashboard/sistemas.js`;
6. página em `src/dashboard/frontend/app/dashboard`, com o link em `components/Sidebar.tsx`.

---

## Sistemas

### Proteção

| Sistema | O que faz |
| --- | --- |
| **Whitelist Global** | Uma lista única de usuários e cargos liberados nos sistemas de proteção que você marcar. Soma com a whitelist de cada sistema. |
| **Anti-Nuke** | Bloqueia criação, edição e remoção de cargos, canais e figurinhas por quem não está liberado, com punição por tipo de ação. |
| **Recriação** | Recria canais e cargos apagados indevidamente e mantém backups da estrutura, com restauração pelo painel. |
| **Ações em Massa** | Detecta sequências de bans, kicks e castigos, pune quem executou e desfaz o que for possível. |
| **Proteção do Servidor** | Barra bots, contas falsas, spam, excesso de menções e webhooks, com lista de isentos. |
| **Proteção de Cargos** | Impede que cargos protegidos sejam dados manualmente, com avisos e punição. |
| **Proteção de Voz** | Pune quem desconecta, move, silencia ou ensurdece membros sem permissão. |
| **Bans e Blacklists** | Blacklist de membros e de cargos, limite de bans por cargo, ranking e relatórios. |

### Servidor

| Sistema | O que faz |
| --- | --- |
| **Boas-vindas e Adeus** | Mensagens de entrada, saída e DM, com card opcional. Espera as proteções agirem antes de receber alguém. |
| **Moderação automática** | Flood, links, convites, caixa alta, zalgo, palavras e expressões regulares, com avisos e castigo. |
| **Logs** | Mensagens, membros, cargos, canais, voz e moderação, em um canal por tipo ou agrupados. |
| **Verificação** | Pedido de acesso com aprovação da equipe e suporte a códigos. |
| **Cargos** | Autorole, cargos por botão, regras de quem dá qual cargo e hierarquia com limites (Panela). |
| **Voz** | Call Control, com dono dinâmico e privacidade, calls criadas sob demanda e Unmute por botão ou call, com tempo de espera. |
| **Contadores** | Canais que mostram números no nome, com formato livre e dentro do limite de renomeações do Discord. |
| **Mensagens Automáticas** | Envio por intervalo ou em dias e horários fixos (horário de Brasília). |

### Suporte

| Sistema | O que faz |
| --- | --- |
| **Tickets** | Threads privadas com categorias, departamentos, transferência, prioridade, formulário de até 5 perguntas e horário de atendimento. |
| **Encerramento** | Transcript em HTML, avaliação de 1 a 5 estrelas, log e fechamento por inatividade. |
| **Ranking da equipe** | Atendidos, fechados, primeira resposta, nota e mensagens, por período e departamento, no painel e no Discord. |
| **Migração e Recrutamento** | Migrações por ticket com convite rastreado e progresso ao vivo. Links pessoais, metas por cargo e ranking de recrutadores. |

### Social

| Sistema | O que faz |
| --- | --- |
| **Primeira Dama** | Adicionar e remover pelo comando ou pelo painel publicado no canal, com limite por cargo, anúncio, bloqueados e logs. |
| **Tellonym** | Mensagens anônimas ou identificadas, como card ou texto, com aprovação, curtidas, comentários e filtros opcionais. |
| **Famílias** | Criação, cargos e calls próprias, com ranking por tempo em call. |
| **Instagram e Influencers** | Feed interno com posts, curtidas e comentários. A foto fica anexada na própria mensagem, sem CDN externa. |

### Staff e VIP

| Sistema | O que faz |
| --- | --- |
| **Tempo em Call** | Total, semana e mês, ranking que se atualiza sozinho, metas que dão cargos e card opcional em três variantes. |
| **Movimentação de Chat** | Conta mensagens válidas, com proteção contra flood, metas por cargo e ranking mensal e geral. |
| **VIP** | Tipos com duração, cargos e call próprios, renovação, aviso antes de vencer e expiração automática. |

### Painel

- **Início** com pendências, números do servidor, gráficos, ações rápidas e a chave de cada sistema.
- **Mensagens do Bot**, onde ficam os textos, as respostas e os botões editáveis dos comandos.
- **Emojis**, com envio de vários arquivos ou de uma pasta inteira.
- **Permissões**, para liberar páginas e comandos por cargo ou usuário.
- Tema escuro e claro, com layout para celular.

---

## Editor de mensagens e cards

Toda mensagem configurável usa o mesmo editor de **Components V2**: containers, textos, seções, galerias, separadores e botões, com arrastar e soltar ou edição em JSON.

- **Prévia fiel ao Discord**, com os dados reais do servidor.
- **Placeholders** por contexto, como `{usuario}`, `{servidor}` e `{membros}`.
- **Emojis da aplicação** com `{emoji:nome}`.
- **Ações do sistema** escolhidas em lista. O bot troca pelo identificador real no envio.
- **Desfazer, refazer e restaurar padrão.**
- **Validação no servidor.** Se um modelo salvo ficar inválido, o bot usa o padrão.

Os **cards em imagem** (boas-vindas, Tellonym e tempo em call) têm editor próprio, com prévia ao vivo, modelos prontos, cores, fonte, fundo, textura, cantos, moldura, partes visíveis e textos. O padrão segue a identidade da eae.

---

## Comandos

| Área | Comandos |
| --- | --- |
| **Moderação** | `/ban` `/unban` `/kick` `/castigar` `/removercastigo` `/historico` `/lock` `/unlock` `/clear` `/nuke` `/blacklist` `/blcargo` `/auditoria` |
| **Cargos** | `/groles` `/cupula` |
| **Suporte** | `/ticket` `/recrutamento` |
| **Social** | `/primeiradama` `/tell` `/familia` `/setfamily` `/rankfamilia` `/addinfluencer` `/instaconfig` |
| **Staff** | `/chat` `/tempocall` `/rankcall` `/ranktempocall` |
| **VIP** | `/vip` `/setvip` |
| **Utilidades** | `/avatar` `/addemoji` `/ping` `/eval` |

Os principais também funcionam com prefixo (`!` por padrão), e alguns aparecem no menu de contexto do usuário. Em **Permissões**, cada comando pode ser liberado, restrito ou desativado. O `/eval` só funciona para quem está em `DEVS`.

---

## Começando

### Requisitos

- [Node.js](https://nodejs.org/) 20 ou mais recente
- MongoDB 6 ou mais recente, local ou hospedado
- Uma aplicação no [Discord Developer Portal](https://discord.com/developers/applications)

### 1. Instale

```bash
git clone https://github.com/brunnoxw/eaebot.git
cd eaebot
npm run install:all
```

### 2. Prepare a aplicação no Discord

1. Copie o **token** do bot e o **Client Secret**.
2. Em **Bot**, ative as intents **Server Members** e **Message Content** e desmarque **Public Bot**.
3. Em **OAuth2**, cadastre a URL de retorno (em desenvolvimento, `http://localhost/callback`).
4. Convide o bot com os escopos `bot` e `applications.commands`. **Administrador** é o caminho mais simples. Sem ele, o bot precisa ao menos gerenciar servidor, cargos, canais, mensagens e tópicos privados.
5. Deixe o cargo do bot **acima** dos cargos que ele vai dar ou proteger.

### 3. Configure e inicie

```bash
cp .env.example .env.local
cp src/dashboard/frontend/.env.example src/dashboard/frontend/.env.local
npm run dev:all
```

A API sobe em `http://localhost:80` e o painel em `http://localhost:3000`. Entre com uma conta listada em `DEVS`.

### 4. Primeiros passos no painel

1. **Permissões**: libere o acesso da equipe.
2. **Whitelist Global**: cadastre quem passa livre pelas proteções.
3. **Início**: ligue os sistemas que vai usar e configure cada um.

---

## Configuração

O bot lê `.env.local` quando o arquivo existe. Caso contrário, usa `.env`.

### Bot e API

| Variável | Obrigatória | Descrição |
| --- | :---: | --- |
| `TOKEN` | sim | Token do bot |
| `ID_BOT` | sim | ID da aplicação |
| `ID_SERVIDOR` | sim | Servidor administrado pela instalação |
| `DATABASE` | sim | String de conexão do MongoDB |
| `DEVS` | sim | IDs dos donos, separados por vírgula |
| `CLIENT_SECRET`, `SCOPES`, `REDIRECT_URI` | sim | Login com Discord |
| `JWT_SECRET` e `SESSION_SECRET` | sim | Segredos aleatórios, diferentes entre si |
| `API_KEY_EAE` | não | Chave do serviço que consulta redes sociais |
| `PORT` | não | Porta da API, `80` por padrão |
| `PREFIX` | não | Prefixo dos comandos de mensagem |
| `COR_EMBED` | não | Cor padrão das mensagens, sempre entre aspas |
| `ENVIAR_EMOJIS_APP` | não | Com `true`, sincroniza `src/assets/emojis` com a aplicação |
| `FRONTEND_SEPARADO` | não | Com `true`, o painel roda fora do processo do bot. Para servir tudo junto, deixe vazia |
| `FRONTEND_URL` e `API_URL` | não | Endereços públicos do painel e da API |

Para gerar um segredo:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Painel

| Variável | Descrição |
| --- | --- |
| `NEXT_PUBLIC_BACKEND_URL` e `NEXT_PUBLIC_API_URL` | Endereço da API |
| `NEXT_PUBLIC_GUILD_ID` | ID do servidor |

### MongoDB com certificado

Se o banco exigir TLS com certificado de cliente, coloque o `.pem` em `src/database/certificados/`. A pasta fica fora do Git.

---

## Permissões do painel

O acesso é controlado no servidor, rota por rota, a partir do catálogo em `src/dashboard/rbac/catalogo.js`.

- As permissões são dadas a **cargos** ou **usuários**.
- Quem gerencia permissões só concede as que já tem.
- Permissões sensíveis, como Anti-Nuke e Whitelist Global, aparecem destacadas.
- Quem está em `DEVS` tem acesso total.

---

## Deploy

### Square Cloud

O repositório inclui `squarecloud.config` e `squarecloud.ignore` para o bot, e um `squarecloud.config` próprio para o painel. Em produção, hospede o painel à parte e aponte `NEXT_PUBLIC_BACKEND_URL` para a API.

### VPS com PM2

```bash
npm run install:all
npm run build:frontend
pm2 start src/index.js --name eaebot
pm2 start "npm run start:frontend" --name eaebot-painel
```

Use HTTPS na frente da API e do painel e ajuste `REDIRECT_URI`, `FRONTEND_URL` e `API_URL` para os endereços públicos.

---

## Atualizar

O bot consulta o GitHub a cada 6 horas. Quando sai uma versão nova, os donos em `DEVS` são avisados uma vez por dia por DM, no painel e no terminal. O aviso por DM pode ser desligado em **Configurações**.

Para atualizar, pare o bot e rode na pasta do projeto:

```bash
git pull
npm run install:all
npm run build:frontend
```

O último comando só é necessário em produção. Depois, ligue o bot de novo.

- As configurações ficam no banco e no `.env`, que o `git pull` não altera.
- Confira se o `.env.example` ganhou alguma variável nova.
- Se você mudou o código, guarde suas alterações antes com `git stash` e recupere depois com `git stash pop`.
- Se baixou o projeto em ZIP, baixe o novo em uma pasta separada e copie para ela seu `.env.local` (ou `.env`), o do painel e, se usar, a pasta `src/database/certificados`.

### Publicar uma versão

1. Aumente `version` no `package.json`, faça o commit e envie.
2. No GitHub, abra **Releases → Draft a new release**, crie a tag com o mesmo número (`v1.1.0`) e descreva o que mudou.

O aviso só sai para releases publicados. Rascunhos e pré-lançamentos são ignorados.

---

## Desenvolvimento

| Comando | O que faz |
| --- | --- |
| `npm run dev:all` | Bot, API e painel com recarga automática |
| `npm run dev` | Só bot e API |
| `npm run dev:frontend` | Só o painel |
| `npm start` | Bot e API em produção |
| `npm run build:frontend` | Build do painel |
| `npm run check:ci` | Lint e formatação com Biome |

O GitHub Actions executa as verificações a cada envio e pull request, conforme `.github/workflows/ci.yml`.

### Identidade visual

A interface segue a identidade **eae**: preto e branco, cantos retos, linhas de 1px, Inter nos textos e JetBrains Mono em números, rótulos e comandos. As cores ficam em `app/globals.css`, os componentes da marca em `components/marca` e o padrão dos cards em `src/utils/visualCard.js`.

---

## Segurança

- Não envie `.env`, certificados ou chaves para o repositório. O `.gitignore` já cobre esses arquivos.
- Troque imediatamente qualquer credencial que tenha vazado, mesmo que o commit já tenha sido apagado.
- Limite `DEVS` a quem precisa de acesso total.
- Ao encontrar uma falha, abra uma [issue](https://github.com/brunnoxw/eaebot/issues) sem detalhes sensíveis e peça um contato privado.

---

## Solução de problemas

<details>
<summary><strong>"Acesso negado" depois do login</strong></summary>

A tela mostra o ID da conta e o motivo. Confira se o ID está em `DEVS` no arquivo da **API** (e não no do painel), se o bot foi reiniciado depois da mudança e se `NEXT_PUBLIC_BACKEND_URL` aponta para a API certa.

</details>

<details>
<summary><strong>O bot encerra logo ao iniciar</strong></summary>

O terminal informa a causa. As mais comuns: `ID_BOT` diferente da aplicação do token, aplicação marcada como pública, URL de retorno do OAuth2 não cadastrada ou bot fora do servidor de `ID_SERVIDOR`.

</details>

<details>
<summary><strong>A cor ou o segredo do .env é ignorado</strong></summary>

Valores com `#` precisam de aspas, como em `COR_EMBED="#FFFFFF"`. Sem elas, o restante da linha vira comentário.

</details>

<details>
<summary><strong>Os emojis não aparecem nas mensagens</strong></summary>

Inicie com `ENVIAR_EMOJIS_APP=true` ou envie os arquivos pela página **Emojis** do painel.

</details>

---

## Autor

<div align="center">

<a href="https://discord.com/users/687022032726392839">
  <picture>
    <source media="(max-width: 640px) and (prefers-color-scheme: light)" srcset="https://api.eae.bio/api/discord-card/687022032726392839?tema=eae-fita&amp;layout=compacto">
    <source media="(max-width: 640px)" srcset="https://api.eae.bio/api/discord-card/687022032726392839?tema=eae-tira&amp;layout=compacto">
    <source media="(prefers-color-scheme: light)" srcset="https://api.eae.bio/api/discord-card/687022032726392839?tema=eae-fita">
    <img alt="eaebb no Discord" src="https://api.eae.bio/api/discord-card/687022032726392839?tema=eae-tira" width="820">
  </picture>
</a>

</div>

---

## Licença

Distribuído sob a licença ISC. Veja [LICENSE](LICENSE).
