const router = require("express").Router();
const client = require("../../index");
const Whitelist = require("../../database/models/whitelist");

router.get("/api/whitelist/config", forceAuth, async (req, res) => {
  try {
    const guildId = process.env.ID_SERVIDOR;
    if (!guildId) {
      return res.json({
        success: false,
        message: "ID do servidor não configurado",
      });
    }
    let whitelistConfig = await Whitelist.findOne({ guildID: guildId });
    if (!whitelistConfig) {
      whitelistConfig = new Whitelist({
        guildID: guildId,
        configuracoes: {
          ativo: false,
          canalVerificacao: "",
          canalAprovacao: "",
          canalLogs: "",
          somenteUsuarioMarcado: false,
          codigosAtivo: false,
          tipoPermissao: "allow-except",
        },
        cargos: {
          aprovadores: [],
          membros: [],
          permitidos: [],
          codigos: [],
        },
        mensagem: {
          titulo: "Sistema de Verificação",
          descricao:
            "Bem-vindo ao servidor! Para acessar todos os canais, clique no botão abaixo para iniciar sua verificação.",
          cor: "#FFFFFF",
          rodape: "Sistema de Verificação • Clique no botão abaixo",
          thumbnail: "",
          image: "",
          corBotaoVerificar: "primary",
          corBotaoCodigo: "secondary",
        },
      });
      await whitelistConfig.save();
    }
    res.json({
      success: true,
      data: {
        configuracoes: whitelistConfig.configuracoes.toObject(),
        mensagem: whitelistConfig.mensagem.toObject(),
        cargos: whitelistConfig.cargos.toObject(),
      },
    });
  } catch (error) {
    console.error("Erro ao buscar configurações do whitelist:", error);
    res.json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
});
router.post("/api/whitelist/config", forceAuth, async (req, res) => {
  try {
    const guildId = process.env.ID_SERVIDOR;
    const { configuracoes, mensagem, cargos } = req.body;
    if (!guildId) {
      return res.json({
        success: false,
        message: "ID do servidor não configurado",
      });
    }
    let whitelistConfig = await Whitelist.findOne({ guildID: guildId });
    if (!whitelistConfig) {
      whitelistConfig = new Whitelist({ guildID: guildId });
    }
    if (configuracoes) {
      whitelistConfig.configuracoes = {
        ...whitelistConfig.configuracoes.toObject(),
        ...configuracoes,
      };
    }
    if (mensagem) {
      whitelistConfig.mensagem = {
        ...whitelistConfig.mensagem.toObject(),
        ...mensagem,
      };
    }
    if (cargos) {
      whitelistConfig.cargos = {
        ...whitelistConfig.cargos.toObject(),
        ...cargos,
      };
    }
    await whitelistConfig.save();
    const guild = client.guilds.cache.get(guildId);
    const falhas = guild
      ? whitelistConfig.cargos.membros
          .map((id) => motivoFalha(guild, id))
          .filter(Boolean)
          .map((m) => m.replace(/<@&(\d+)>/g, (t, id) => guild.roles.cache.get(id)?.name || t).replace(/[*`]/g, ""))
      : [];
    res.json({
      success: true,
      message: falhas.length
        ? `Salvo, mas o bot não consegue dar o cargo: ${falhas.join("; ")}`
        : "Configurações salvas com sucesso",
      data: {
        configuracoes: whitelistConfig.configuracoes,
        mensagem: whitelistConfig.mensagem,
        cargos: whitelistConfig.cargos,
      },
    });
  } catch (error) {
    console.error("Erro ao salvar configurações do whitelist:", error);
    res.json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
});
const V2 = require("../../utils/mensagensV2");
const { DEFS: DEFS_MENSAGENS, validar: validarMensagem } = require("../../utils/mensagensVerificacao");
const { motivoFalha } = require("../../utils/cargosVerificacao");
const { T: _T, SEP: _SEP, ROW: _ROW, BTN: _BTN, CONTAINER: _CONTAINER, THUMB: _THUMB } = V2.montar;
const DEF_PAINEL_WL = {
  nome: "Painel de verificação",
  descricao: "Mensagem com o botão de verificação da whitelist.",
  acoes: { verificar: "Verificar", codigo: "Usar código (se os códigos estiverem ativos)" },
  selects: {},
  placeholders: V2.P_SERVIDOR,
  padrao: [
    _CONTAINER([
      _THUMB("## {emoji:verificado} Verificação · {servidor}\nBem-vindo(a)! Para acessar todos os canais, clique em **Verificar** e responda quem você conhece aqui.", "{servidor_icone}"),
      _SEP(),
      _ROW(_BTN(1, "Verificar", "{emoji:certo}", "verificar"), _BTN(2, "Usar código", "{emoji:lock}", "codigo")),
      _T("-# A staff aprova os pedidos manualmente."),
    ]),
  ],
};

router.get("/api/whitelist/mensagem-v2", forceAuth, async (req, res) => {
  try {
    const cfg = await Whitelist.findOne({ guildID: process.env.ID_SERVIDOR }).lean();
    const { infoPrevia } = require("../utilRotas");
    res.json({ sucesso: true, mensagem: cfg?.mensagemV2 ?? null, def: V2.definicaoParaApi("painel_whitelist", DEF_PAINEL_WL), previa: await infoPrevia() });
  } catch (error) {
    res.status(500).json({ sucesso: false, erro: error.message });
  }
});

router.put("/api/whitelist/mensagem-v2", forceAuth, async (req, res) => {
  try {
    const v = req.body?.mensagem ?? null;
    let limpo = null;
    if (v !== null) {
      try {
        limpo = V2.sanitizar(v, DEF_PAINEL_WL);
      } catch (e) {
        return res.status(400).json({ sucesso: false, erro: e.message });
      }
    }
    await Whitelist.updateOne({ guildID: process.env.ID_SERVIDOR }, { $set: { mensagemV2: limpo } }, { upsert: true });
    res.json({ sucesso: true, mensagem: limpo });
  } catch (error) {
    res.status(500).json({ sucesso: false, erro: error.message });
  }
});

router.get("/api/whitelist/mensagens", forceAuth, async (req, res) => {
  try {
    const cfg = await Whitelist.findOne({ guildID: process.env.ID_SERVIDOR }).lean();
    const { infoPrevia } = require("../utilRotas");
    const chaves = Object.keys(DEFS_MENSAGENS);
    res.json({
      sucesso: true,
      mensagens: Object.fromEntries(chaves.map((k) => [k, cfg?.mensagens?.[k] ?? null])),
      defs: Object.fromEntries(chaves.map((k) => [k, V2.definicaoParaApi(k, DEFS_MENSAGENS[k])])),
      previa: await infoPrevia(),
    });
  } catch (error) {
    res.status(500).json({ sucesso: false, erro: error.message });
  }
});

router.put("/api/whitelist/mensagens", forceAuth, async (req, res) => {
  try {
    const mensagens = {};
    try {
      for (const k of Object.keys(DEFS_MENSAGENS)) mensagens[k] = validarMensagem(k, req.body?.mensagens?.[k]);
    } catch (e) {
      return res.status(400).json({ sucesso: false, erro: e.message });
    }
    await Whitelist.updateOne({ guildID: process.env.ID_SERVIDOR }, { $set: { mensagens } }, { upsert: true });
    res.json({ sucesso: true, mensagens });
  } catch (error) {
    res.status(500).json({ sucesso: false, erro: error.message });
  }
});

router.post("/api/whitelist/send-message", forceAuth, async (req, res) => {
  try {
    const guildId = process.env.ID_SERVIDOR;
    const { canalId, tipoMensagem, mensagem: mensagemCustom } = req.body;
    if (!guildId) {
      return res.json({
        success: false,
        message: "ID do servidor não configurado",
      });
    }
    if (!canalId) {
      return res.json({
        success: false,
        message: "Canal não especificado",
      });
    }
    const whitelistConfig = await Whitelist.findOne({ guildID: guildId });
    if (!whitelistConfig) {
      return res.json({
        success: false,
        message: "Configurações da verificação não encontradas",
      });
    }
    const mensagemFinal = mensagemCustom || whitelistConfig.mensagem;
    const guild = await client.guilds.fetch(guildId);
    const channel = await guild.channels.fetch(canalId);
    if (!channel || channel.type !== 0) {
      return res.json({
        success: false,
        message: "Canal não encontrado ou não é um canal de texto",
      });
    }
    if (whitelistConfig.mensagemV2 || !mensagemCustom) {
      const tpl = V2.escolher(whitelistConfig.mensagemV2, DEF_PAINEL_WL.padrao, DEF_PAINEL_WL);
      const acoes = { verificar: { customId: "wl_verificar" } };
      if (whitelistConfig.configuracoes.codigosAtivo) acoes.codigo = { customId: "wl_codigo" };
      await channel.send(V2.payload(tpl, V2.varsServidor(guild, await require("../../utils/cache").getEmbedColor()), { acoes }));
      return res.json({ success: true, message: "Mensagem de verificação enviada com sucesso" });
    }
    const {
      ButtonBuilder,
      ButtonStyle,
      ActionRowBuilder,
      MessageFlags,
      ContainerBuilder,
      SectionBuilder,
      TextDisplayBuilder,
      SeparatorBuilder,
      SeparatorSpacingSize,
      ThumbnailBuilder,
      MediaGalleryBuilder,
      MediaGalleryItemBuilder,
    } = require("discord.js");

    const convertHexToNumber = (hex) => {
      return parseInt(hex.replace("#", ""), 16);
    };

    const discordButtonStyles = {
      primary: ButtonStyle.Primary,
      secondary: ButtonStyle.Secondary,
      success: ButtonStyle.Success,
      danger: ButtonStyle.Danger,
    };

    const processPlaceholders = (text) => {
      if (!text) return text;
      return text
        .replace(/\{\{server\.name\}\}/g, guild.name)
        .replace(
          /\{\{server\.icon\}\}/g,
          guild.iconURL({ dynamic: true, size: 256 })
        );
    };

    let thumbnailUrl = mensagemFinal.thumbnail;
    let imageUrl = mensagemFinal.image;

    if (thumbnailUrl === "{{server.icon}}") {
      thumbnailUrl = guild.iconURL({ dynamic: true, size: 256 });
    }

    if (imageUrl === "{{server.icon}}") {
      imageUrl = guild.iconURL({ dynamic: true, size: 1024 });
    }

    const titulo = processPlaceholders(
      mensagemFinal.titulo || "Sistema de Verificação"
    );
    const descricao = processPlaceholders(
      mensagemFinal.descricao ||
        "Bem-vindo ao servidor! Para acessar todos os canais, clique no botão abaixo para iniciar sua verificação."
    );
    const rodape = processPlaceholders(mensagemFinal.rodape);

    const container = new ContainerBuilder().setAccentColor(
      convertHexToNumber(mensagemFinal.cor || "#FFFFFF")
    );

    if (thumbnailUrl) {
      const section = new SectionBuilder()
        .setThumbnailAccessory(
          new ThumbnailBuilder()
            .setURL(thumbnailUrl)
        )
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`## ${titulo}\n\n${descricao}`)
        );

      container.addSectionComponents(section);
    } else {
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`## ${titulo}\n\n${descricao}`)
      );
    }

    if (imageUrl) {
      container.addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems(
          new MediaGalleryItemBuilder()
            .setURL(imageUrl)
        )
      );
    }

    container.addSeparatorComponents(
      new SeparatorBuilder()
        .setSpacing(SeparatorSpacingSize.Large)
        .setDivider(true)
    );

    const buttons = [];

    buttons.push(
      new ButtonBuilder()
        .setCustomId("wl_verificar")
        .setLabel("Verificar")
        .setStyle(
          discordButtonStyles[mensagemFinal.corBotaoVerificar] ||
            ButtonStyle.Primary
        )
    );

    if (whitelistConfig.configuracoes.codigosAtivo) {
      buttons.push(
        new ButtonBuilder()
          .setCustomId("wl_codigo")
          .setLabel("Usar Código")
          .setStyle(
            discordButtonStyles[mensagemFinal.corBotaoCodigo] ||
              ButtonStyle.Secondary
          )
      );
    }

    if (buttons.length > 0) {
      container.addActionRowComponents(
        new ActionRowBuilder().addComponents(...buttons)
      );
    }

    if (rodape) {
      container.addSeparatorComponents(
        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small)
      );
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`*${rodape}*`)
      );
    }

    await channel.send({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
    });
    res.json({
      success: true,
      message: "Mensagem de verificação enviada com sucesso",
    });
  } catch (error) {
    console.error("Erro ao enviar mensagem de verificação:", error);
    res.json({
      success: false,
      message: "Erro ao enviar mensagem",
    });
  }
});
router.get("/api/whitelist/mensagem", forceAuth, async (req, res) => {
  try {
    const guildId = process.env.ID_SERVIDOR;
    if (!guildId) {
      return res.json({
        success: false,
        message: "ID do servidor não configurado",
      });
    }
    const whitelistConfig = await Whitelist.findOne({ guildID: guildId });
    if (!whitelistConfig) {
      return res.json({
        success: true,
        data: {
          titulo: "Sistema de Verificação",
          descricao:
            "Clique no botão abaixo para solicitar verificação no servidor.",
          cor: "#FFFFFF",
          rodape: "Sistema de Verificação",
        },
      });
    }
    res.json({
      success: true,
      data: whitelistConfig.mensagem.toObject(),
    });
  } catch (error) {
    console.error("Erro ao buscar mensagem do whitelist:", error);
    res.json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
});
router.get("/api/whitelist/pedidos", forceAuth, async (req, res) => {
  try {
    const guildId = process.env.ID_SERVIDOR;
    if (!guildId) {
      return res.json({
        success: false,
        message: "ID do servidor não configurado",
      });
    }
    const whitelistConfig = await Whitelist.findOne({ guildID: guildId });
    if (!whitelistConfig) {
      return res.json({
        success: true,
        data: [],
      });
    }
    const pedidosPendentes = whitelistConfig.getPedidosPendentes();
    const inicioHoje = new Date();
    inicioHoje.setHours(0, 0, 0, 0);
    const finalizados = whitelistConfig.pedidos.filter((p) => p.status !== "pendente");
    const aprovados = finalizados.filter((p) => p.status === "aprovado");
    res.json({
      success: true,
      data: pedidosPendentes,
      estatisticas: {
        verificadosHoje: aprovados.filter((p) => p.dataFim && p.dataFim >= inicioHoje).length,
        taxaAprovacao: finalizados.length ? Math.round((aprovados.length / finalizados.length) * 100) : null,
        totalAprovados: aprovados.length,
      },
    });
  } catch (error) {
    console.error("Erro ao buscar pedidos:", error);
    res.json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
});
router.post("/api/whitelist/aprovar", forceAuth, async (req, res) => {
  try {
    const guildId = process.env.ID_SERVIDOR;
    const { userID } = req.body;
    const aprovadoPor = req.user?.id || req.session?.user?.id;
    if (!guildId || !userID) {
      return res.json({
        success: false,
        message: "Dados incompletos",
      });
    }
    const whitelistConfig = await Whitelist.findOne({ guildID: guildId });
    if (!whitelistConfig) {
      return res.json({
        success: false,
        message: "Configurações não encontradas",
      });
    }
    await whitelistConfig.aprovarPedido(userID, aprovadoPor);
    res.json({
      success: true,
      message: "Pedido aprovado com sucesso",
    });
  } catch (error) {
    console.error("Erro ao aprovar pedido:", error);
    res.json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
});
router.post("/api/whitelist/negar", forceAuth, async (req, res) => {
  try {
    const guildId = process.env.ID_SERVIDOR;
    const { userID } = req.body;
    const aprovadoPor = req.user?.id || req.session?.user?.id;
    if (!guildId || !userID) {
      return res.json({
        success: false,
        message: "Dados incompletos",
      });
    }
    const whitelistConfig = await Whitelist.findOne({ guildID: guildId });
    if (!whitelistConfig) {
      return res.json({
        success: false,
        message: "Configurações não encontradas",
      });
    }
    await whitelistConfig.negarPedido(userID, aprovadoPor);
    res.json({
      success: true,
      message: "Pedido negado com sucesso",
    });
  } catch (error) {
    console.error("Erro ao negar pedido:", error);
    res.json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
});
module.exports = router;
