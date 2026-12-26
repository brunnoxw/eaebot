const fs = require("fs");
const path = require("path");
const envLocalPath = path.join(__dirname, "..", ".env.local");
if (fs.existsSync(envLocalPath)) {
  console.log("🔧 Carregando configurações de desenvolvimento (.env.local)");
  require("dotenv").config({ path: envLocalPath });
} else {
  console.log("🚀 Carregando configurações de produção (.env)");
  require("dotenv").config();
  process.env.NODE_ENV ??= "production";
  process.env.FRONTEND_SEPARADO ??= "true";
}
require("./utils/functions");
process.on("uncaughtException", (error) => {
  console.error(`${erro} [UNCAUGHT EXCEPTION] Erro não tratado:`, error);
  console.error(error.stack);
});
process.on("unhandledRejection", (reason, promise) => {
  console.error(
    `${erro} [UNHANDLED REJECTION] Promise rejeitada não tratada:`,
    reason
  );
  console.error("Promise:", promise);
});
process.on("warning", (warning) => {
  if (modo_verbose) {
    console.warn(`${carregando} [WARNING]:`, warning.name, warning.message);
  }
});
console.log(`${carregando} Verificando variáveis de ambiente...`);
const varsCriticas = [
  "TOKEN",
  "DATABASE",
  "ID_SERVIDOR",
  "ID_BOT",
];
const varsEncontradas = varsCriticas.filter((v) => process.env[v]);
const varsFaltando = varsCriticas.filter((v) => !process.env[v]);
if (varsEncontradas.length > 0) {
  console.log(`${ok} Variáveis encontradas: ${varsEncontradas.join(", ")}`);
}
if (varsFaltando.length > 0) {
  console.log(`${erro} Variáveis faltando: ${varsFaltando.join(", ")}`);
}
process.title = "eaebot";
const {
  Client,
  Collection,
  GatewayIntentBits,
  Options,
  REST,
  Routes,
  Events,
} = require("discord.js");
const carregarDatabase = require("./database");
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildExpressions,
    GatewayIntentBits.GuildWebhooks,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
  ],
  allowedMentions: { parse: ["users"], repliedUser: true },
  makeCache: Options.cacheWithLimits({
    ...Options.DefaultMakeCacheSettings,
    MessageManager: 50,
    PresenceManager: 0,
    ReactionManager: 0,
    GuildBanManager: 0,
    GuildInviteManager: 0,
    ThreadMemberManager: 0,
    GuildScheduledEventManager: 0,
    StageInstanceManager: 0,
    AutoModerationRuleManager: 0,
  }),
  sweepers: {
    ...Options.DefaultSweeperSettings,
    messages: { interval: 600, lifetime: 900 },
    users: {
      interval: 3600,
      filter: () => (user) => user.id !== client.user?.id,
    },
    guildMembers: {
      interval: 3600,
      filter: () => (member) =>
        member.id !== client.user?.id && !member.voice?.channelId,
    },
  },
});
client.setMaxListeners(0);
require("./utils/autoria").instalar(client);
client.commands = new Collection();
client.mcommands = new Collection();
client.aliases = new Collection();
client.events = new Collection();
client.cooldowns = new Collection();
client.mcategories = fs.readdirSync(
  path.join(process.cwd(), "src", "comandos", "message")
);
client.scategories = fs.readdirSync(
  path.join(process.cwd(), "src", "comandos", "slash")
);
const contextPath = path.join(process.cwd(), "src", "comandos", "context");
if (fs.existsSync(contextPath)) {
  client.ccategories = fs.readdirSync(contextPath);
} else {
  client.ccategories = [];
}
client.once(Events.ClientReady, async () => {
  console.log(
    `${ok} Bot iniciado como ${client.user.username} - ${client.user.id}.`
  );
  if (typeof setEmojiClient === "function") {
    setEmojiClient(client);
  }
  if (process.env.ID_BOT !== client.user.id) {
    console.log(
      `${erro} O ID_BOT da ENV não corresponde ao ID do Bot da token atual. Corrija e tente novamente.`
    );
    process.exit();
  }
  const app = await fetch("https://discord.com/api/applications/@me", {
    headers: {
      Authorization: `Bot ${process.env.TOKEN}`,
    },
  }).then((_) => _.json());
  if (app.bot_public) {
    console.log(
      `${erro} O bot está público, vá até ${destaque(
        `https://discord.com/developers/applications/${client.user.id}/bot`
      )} e desmarque o "PUBLIC BOT". mantenha o bot apenas no servidor indicado na ENV.`
    );
    process.exit();
  }
  if (typeof app.redirect_uris?.[0] !== "string") {
    console.log(
      `${erro} Você ainda não configurou o OAuth2 do Bot, volte e leia o tutorial do README em ${destaque(
        "https://github.com/brunnoxw/eaebot/blob/main/README.md"
      )}`
    );
    process.exit();
  }
  if (process.env.ENVIAR_EMOJIS_APP === "true") {
    await client.application.fetch();
    const { sincronizarEmojisApp, religarPaineis } = require("./utils/emojisApp");
    await sincronizarEmojisApp(client, { aoTrocar: buildEmojiCache }).catch((e) =>
      console.log(`${erro} Erro ao sincronizar os emojis: ${e.message}`)
    );
    await religarPaineis(client).catch((e) =>
      console.log(`${erro} Erro ao atualizar os emojis dos painéis: ${e.message}`)
    );
    if (typeof buildEmojiCache === "function") {
      buildEmojiCache();
    }
    console.log(client.emoji);
  }
  if (!process.env.ID_SERVIDOR) {
    console.log(`${erro} ID do servidor não encontrado no ENV, saindo...`);
    process.exit();
  }
  const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
  if (!guild) {
    console.log(
      `${erro} Não estou no servidor definido na ENV, me convide pra lá com este link primeiro: ${destaque(
        `https://discord.com/oauth2/authorize?client_id=${client.user.id}&scope=bot&permissions=8`
      )}`
    );
    process.exit();
  }
  let servidor = await client.database.servidor.findOne({
    guildID: process.env.ID_SERVIDOR,
  });
  if (!servidor) {
    servidor = new client.database.servidor({
      guildID: process.env.ID_SERVIDOR,
    });
    await servidor.save();
  }
  const { verificarMutesExpirados } = require("./utils/antispam");
  const verificarMutesPersistentes = () =>
    verificarMutesExpirados(client, guild).catch((e) =>
      console.log(`${erro} Erro ao verificar mutes do Anti-Spam: ${e.message}`)
    );
  verificarMutesPersistentes();
  setInterval(verificarMutesPersistentes, 60 * 1000);
  const semSobreposicao = (nome, fn) => {
    let rodando = false;
    return async () => {
      if (rodando) return;
      rodando = true;
      try {
        await fn();
      } catch (e) {
        console.error(`[${nome}] Erro:`, e?.message || e);
      } finally {
        rodando = false;
      }
    };
  };
  async function buscarMembrosPresentes(guild, ids) {
    const unicos = [...new Set(ids.filter(Boolean))];
    const encontrados = new Map();
    for (let i = 0; i < unicos.length; i += 100) {
      const lote = unicos.slice(i, i + 100);
      const membros = await guild.members
        .fetch({ user: lote })
        .catch(() => null);
      if (membros) for (const [id, m] of membros) encontrados.set(id, m);
    }
    return encontrados;
  }
  const verificarCargosBloqueados = semSobreposicao("MONITOR_CARGOS", async () => {
    const membrosNaBlacklist = await client.database.blcargo
      .find({}, { guildID: 1, membroID: 1 })
      .lean();
    if (membrosNaBlacklist.length === 0) return;
    const porGuild = new Map();
    for (const bl of membrosNaBlacklist) {
      if (!porGuild.has(bl.guildID)) porGuild.set(bl.guildID, []);
      porGuild.get(bl.guildID).push(bl.membroID);
    }
    for (const [guildID, ids] of porGuild) {
      const guild = client.guilds.cache.get(guildID);
      if (!guild) continue;
      const config = await client.database.blcargoconfig
        .findOne({ guildID, ativo: true }, { cargos_bloqueados: 1 })
        .lean();
      if (!config || !config.cargos_bloqueados?.length) continue;
      const membros = await buscarMembrosPresentes(guild, ids);
      for (const member of membros.values()) {
        const cargosParaRemover = member.roles.cache.filter((role) =>
          config.cargos_bloqueados.includes(role.id)
        );
        if (cargosParaRemover.size > 0) {
          await member.roles
            .remove(cargosParaRemover, "[BL-CARGO] Cargos bloqueados detectados.")
            .catch(() => {});
        }
      }
    }
  });
  verificarCargosBloqueados();
  setInterval(verificarCargosBloqueados, 30 * 1000);
  const configBot = require("./utils/configBot");
  await client.database.bot
    .obterConfig(client.user.id)
    .then((config) => configBot.aplicarConfig(client, config))
    .catch((e) => console.error("[CONFIG] Erro ao aplicar as configurações do bot:", e.message));
  require("./utils/atualizacao").iniciar(client);
  const { verificarReset } = require("./utils/resetTempocall");
  const verificarResetTempocall = semSobreposicao("TEMPOCALL_RESET", () =>
    verificarReset(client, configBot.fuso())
  );
  verificarResetTempocall();
  setInterval(verificarResetTempocall, 60 * 1000);
  const { iniciarVerificacaoVips } = require("./eventos/eventosVip");
  iniciarVerificacaoVips(client);
  const { conferirDonos } = require("./utils/familiaDono");
  conferirDonos(client.guilds.cache.get(process.env.ID_SERVIDOR)).catch((e) =>
    console.error("[FAMILIA] Erro ao conferir os donos:", e.message)
  );
  console.log(`${ok} Sistema de verificação VIP iniciado com sucesso.`);
  console.log(
    `${ok} Sistema de ranking de famílias carregado (evento ClientReady).`
  );
  console.log(
    `${ok} Sistema de reset automático de Tempo Call iniciado com sucesso.`
  );
  const verificarBlacklist = semSobreposicao("BLACKLIST", async () => {
    const blacklist = await client.database.blacklist
      .find({}, { guildID: 1, membroID: 1, autorID: 1, motivo: 1 })
      .lean();
    if (blacklist.length === 0) return;
    const porGuild = new Map();
    for (const bl of blacklist) {
      if (!porGuild.has(bl.guildID)) porGuild.set(bl.guildID, []);
      porGuild.get(bl.guildID).push(bl);
    }
    for (const [guildID, entradas] of porGuild) {
      const guild = client.guilds.cache.get(guildID);
      if (!guild) continue;
      const membros = await buscarMembrosPresentes(
        guild,
        entradas.map((bl) => bl.membroID)
      );
      for (const bl of entradas) {
        const member = membros.get(bl.membroID);
        if (!member) continue;
        const executor = await client.users.fetch(bl.autorID).catch(() => null);
        await member
          .ban({
            reason: `[Verificação] Adicionado à blacklist por ${executor?.username || bl.autorID} | Motivo: ${bl.motivo}`,
            deleteMessageDays: 7,
          })
          .catch(() => {});
      }
    }
  });
  verificarBlacklist();
  setInterval(verificarBlacklist, 30 * 1000);
  const { descartarInvalidos, finalizarExpirados } = require("./utils/castigo");
  await descartarInvalidos(client.database.castigo).catch((e) => console.error("[CASTIGO] Erro ao descartar castigos inválidos:", e?.message || e));
  const verificarCastigosExpirados = semSobreposicao("CASTIGO", () => finalizarExpirados(client));
  verificarCastigosExpirados();
  setInterval(verificarCastigosExpirados, 10 * 1000);
  for (const g of client.guilds.cache.values()) {
    if (g.id !== process.env.ID_SERVIDOR) {
      await g.leave().catch(() => {});
    }
  }
});
module.exports = client;
(async () => {
  if (!process.env.TOKEN) {
    console.log(`${erro} Token do Bot não encontrada no ENV, saindo...`);
    process.exit();
  }
  await carregarDatabase(client).then(async () => {
    require("./dashboard/app")(client);
    require("./handlers/commandHandler")(client);
    require("./handlers/eventHandler")(client);
    await client.login(process.env.TOKEN).catch((e) => {
      const motivos = {
        TokenInvalid: "Token inválida",
        ECONNREFUSED: "Falta de internet",
        ENOTFOUND: "Falta de internet",
      };
      console.log(
        `${erro} Erro ao conectar com a Token do Bot, motivo: ${destaque(
          motivos[e.code] || e.message
        )}.`
      );
      process.exit();
    });
  });
})();
