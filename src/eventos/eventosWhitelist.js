const textoBot = require("../utils/textos").registrar("Verificação", {
	eventoswhitelist__sistema_whitelist_nao_esta: "{emoji:erro} O sistema de verificação não está ativo neste servidor.",
	eventoswhitelist__voce_esta_verificado_servidor: "{emoji:certo} Você já está verificado no servidor!",
	eventoswhitelist__voce_nao_tem_permissao: "{emoji:erro} Você não tem permissão para solicitar verificação.",
	eventoswhitelist__voce_possui_pedido_verificacao: "{emoji:warn} Você já possui um pedido de verificação pendente!",
	eventoswhitelist__sua_ultima_solicitacao_foi: "{emoji:erro} Sua última solicitação foi negada. Você poderá tentar novamente em **{horas_restantes} hora(s)**.",
	eventoswhitelist__este_modal_nao_para: "{emoji:erro} Este modal não é para você!",
	eventoswhitelist__usuario_vazio: "{emoji:erro} Selecione um usuário ou coloque o ID dele.",
	eventoswhitelist__usuario_invalido: "{emoji:erro} Não achei esse usuário no servidor. Confira o ID e tente de novo.",
	eventoswhitelist__usuario_proprio: "{emoji:erro} Você não pode escolher você mesmo.",
	eventoswhitelist__seu_pedido_verificacao_foi: "{emoji:certo} Seu pedido de verificação foi enviado com sucesso! Aguarde a aprovação.",
	eventoswhitelist__este_pedido_nao_existe: "{emoji:erro} Este pedido não existe ou já foi processado.",
	eventoswhitelist__apenas_usuario_marcado_pode: "{emoji:erro} Apenas o usuário marcado pode aprovar esta solicitação.",
	eventoswhitelist__voce_nao_tem_permissao_2: "{emoji:erro} Você não tem permissão para aprovar verificações.",
	eventoswhitelist__verificacao_aprovada: "## {emoji:certo} Verificação Aprovada!",
	eventoswhitelist__apenas_usuario_marcado_pode_2: "{emoji:erro} Apenas o usuário marcado pode negar esta solicitação.",
	eventoswhitelist__voce_nao_tem_permissao_3: "{emoji:erro} Você não tem permissão para negar verificações.",
	eventoswhitelist__verificacao_negada: "## {emoji:erro} Verificação Negada",
	eventoswhitelist__cargo_nao_dado: "{emoji:erro} Não consegui dar o cargo de verificado, então o pedido continua pendente.\n{motivos}",
	eventoswhitelist__cargo_parcial: "{emoji:warn} Pedido aprovado, mas alguns cargos não foram dados.\n{motivos}",
	eventoswhitelist__membro_saiu: "{emoji:erro} Essa pessoa não está mais no servidor.",
	eventoswhitelist__codigos_desativados: "{emoji:erro} Os códigos de verificação estão desativados.",
	eventoswhitelist__codigo_criado: "{emoji:certo} Código criado: `{codigo}`\nVale para **uma pessoa** e expira {expira}.",
	eventoswhitelist__codigo_invalido: "{emoji:erro} Código inválido, já usado ou expirado.",
	eventoswhitelist__codigo_aceito: "{emoji:certo} Código aceito! Você foi verificado no servidor.",
	eventoswhitelist__codigo_erro_cargos: "{emoji:erro} Não consegui te dar os cargos. Avise a staff.",
});

const {
  EmbedBuilder,
  PermissionsBitField,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  LabelBuilder,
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
const Whitelist = require("../database/models/whitelist");
const cacheManager = require("../utils/cache");
const { criarCodigo, usarCodigo, TAMANHO } = require("../utils/codigosWhitelist");
const { camposUsuario, lerUsuario } = require("../utils/usuarioModal");
const { montarMensagem } = require("../utils/mensagensVerificacao");
const { aplicarCargosVerificado } = require("../utils/cargosVerificacao");
const V2 = require("../utils/mensagensV2");
const { corLog } = require("../utils/coresLog");
require("../utils/functions");
const convertHexToNumber = (hex) => {
  if (!hex) return 0xffffff;
  return parseInt(hex.replace("#", ""), 16);
};
const pegarCorEmbed = async () => {
  return await cacheManager.getEmbedColor();
};
const HORAS_ESPERA = 12;
const listarMotivos = (falhas) => falhas.map((f) => `> ${f}`).join("\n");
const enviarDm = async (whitelistConfig, chave, membro, staff) => {
  const ligada = chave === "dm_aprovado" ? "dmAprovado" : "dmNegado";
  if (!membro || whitelistConfig.configuracoes[ligada] === false) return;
  try {
    await membro.send(
      await montarMensagem(whitelistConfig, chave, membro.guild, {
        ...V2.varsUsuario(membro.user, membro),
        ...V2.varsUsuario(staff.user, staff, "staff"),
        horas: String(HORAS_ESPERA),
      })
    );
  } catch (error) {
    console.log("[VERIFICAÇÃO] Não foi possível enviar a DM:", error.message);
  }
};
const criarMensagemContainer = async (mensagem) => {
  return new ContainerBuilder()
    .setAccentColor(convertHexToNumber(await pegarCorEmbed()))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(mensagem))
    .toJSON();
};
module.exports = {
  name: "interactionCreate",
  async execute(client, interaction) {
    if (
      !interaction.isButton() &&
      !interaction.isStringSelectMenu() &&
      !interaction.isModalSubmit()
    )
      return;
    if (!interaction.customId?.startsWith("wl_")) return;
    const guildId = interaction.guild.id;
    const whitelistConfig = await Whitelist.findOne({ guildID: guildId });
    if (!whitelistConfig || !whitelistConfig.configuracoes.ativo) {
      return interaction.reply({
        content: textoBot("eventoswhitelist__sistema_whitelist_nao_esta"),
        ephemeral: true,
      });
    }
    if (interaction.customId === "wl_verificar") {
      await handleVerificar(client, interaction, whitelistConfig);
    }
    if (interaction.customId.startsWith("wl_modal_")) {
      await handleModalVerificacao(client, interaction, whitelistConfig);
    }
    if (interaction.customId === "wl_codigo") {
      await handleCodigo(client, interaction, whitelistConfig);
    }
    if (interaction.customId.startsWith("wl_aprovar_")) {
      await handleAprovar(client, interaction, whitelistConfig);
    }
    if (interaction.customId === "wl_usarcodigo") {
      await handleUsarCodigo(client, interaction, whitelistConfig);
    }
    if (interaction.customId.startsWith("wl_negar_")) {
      await handleNegar(client, interaction, whitelistConfig);
    }
  },
};
async function handleVerificar(client, interaction, whitelistConfig) {
  const userId = interaction.user.id;
  const member = interaction.member;
  const cargosMembros = whitelistConfig.cargos.membros || [];
  const jaVerificado = cargosMembros.some((cargoId) =>
    member.roles.cache.has(cargoId)
  );
  if (jaVerificado) {
    const container = await criarMensagemContainer(
      textoBot("eventoswhitelist__voce_esta_verificado_servidor")
    );
    return interaction.reply({
      components: [container],
      flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
    });
  }
  const tipoPermissao = whitelistConfig.configuracoes.tipoPermissao;
  const cargosPermitidos = whitelistConfig.cargos.permitidos || [];
  const membroCargos = member.roles.cache.map((r) => r.id);
  let podeVerificar = false;
  if (tipoPermissao === "allow-except") {
    podeVerificar = !membroCargos.some((cargoId) =>
      cargosPermitidos.includes(cargoId)
    );
  } else if (tipoPermissao === "allow-only" || tipoPermissao === "deny-except") {
    if (cargosPermitidos.length === 0) {
      podeVerificar = true;
    } else {
      podeVerificar = membroCargos.some((cargoId) =>
        cargosPermitidos.includes(cargoId)
      );
    }
  } else {
    podeVerificar = true;
  }
  if (!podeVerificar) {
    const container = await criarMensagemContainer(
      textoBot("eventoswhitelist__voce_nao_tem_permissao")
    );
    return interaction.reply({
      components: [container],
      flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
    });
  }
  const pedidoExistente = whitelistConfig.pedidos.find(
    (p) => p.userID === userId && p.status === "pendente"
  );
  if (pedidoExistente) {
    if (pedidoExistente.messageId && pedidoExistente.channelId) {
      try {
        const channel = await interaction.guild.channels.fetch(
          pedidoExistente.channelId
        );
        if (channel) {
          const message = await channel.messages.fetch(
            pedidoExistente.messageId
          );
          if (message) {
            const container = await criarMensagemContainer(
              textoBot("eventoswhitelist__voce_possui_pedido_verificacao")
            );
            return interaction.reply({
              components: [container],
              flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
            });
          }
        }
      } catch (error) {
        console.log(
          "[WHITELIST] Mensagem da ficha não encontrada, permitindo nova solicitação"
        );
      }
    }
    const index = whitelistConfig.pedidos.findIndex(
      (p) => p.userID === userId && p.status === "pendente"
    );
    if (index > -1) {
      whitelistConfig.pedidos.splice(index, 1);
      await whitelistConfig.save();
    }
  }
  const pedidoNegado = whitelistConfig.pedidos.find(
    (p) => p.userID === userId && p.status === "negado"
  );
  if (pedidoNegado && pedidoNegado.dataFim) {
    const horasDesdeNegacao =
      (Date.now() - new Date(pedidoNegado.dataFim).getTime()) /
      (1000 * 60 * 60);
    if (horasDesdeNegacao < HORAS_ESPERA) {
      const horasRestantes = Math.ceil(HORAS_ESPERA - horasDesdeNegacao);
      const container = await criarMensagemContainer(
        textoBot("eventoswhitelist__sua_ultima_solicitacao_foi", { horas_restantes: horasRestantes })
      );
      return interaction.reply({
        components: [container],
        flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
      });
    }
  }
  const campos = camposUsuario(
    "quem_conhece",
    "Quem você conhece no servidor?",
    "Selecione na lista ou coloque o ID no campo abaixo."
  );
  if (whitelistConfig.configuracoes.somenteUsuarioMarcado) {
    campos.push(
      ...camposUsuario(
        "quem_aprova",
        "Quem deve aprovar sua verificação?",
        "Só essa pessoa vai poder aprovar ou negar seu pedido."
      )
    );
  }
  await interaction.showModal(
    new ModalBuilder()
      .setTitle("Verificação")
      .setCustomId(`wl_modal_${userId}`)
      .addLabelComponents(...campos)
  );
}
async function handleModalVerificacao(client, interaction, whitelistConfig) {
  await interaction.deferReply({ ephemeral: true });
  const userId = interaction.customId.split("_")[2];
  if (interaction.user.id !== userId) {
    const container = await criarMensagemContainer(
      textoBot("eventoswhitelist__este_modal_nao_para")
    );
    return interaction.editReply({
      components: [container],
      flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
    });
  }
  const recusar = async (erro) =>
    interaction.editReply({
      components: [
        await criarMensagemContainer(textoBot(`eventoswhitelist__usuario_${erro}`)),
      ],
      flags: MessageFlags.IsComponentsV2,
    });
  const conhecido = await lerUsuario(interaction, "quem_conhece");
  if (conhecido.erro) return recusar(conhecido.erro);
  let usuarioMarcado = null;
  if (whitelistConfig.configuracoes.somenteUsuarioMarcado) {
    const aprovador = await lerUsuario(interaction, "quem_aprova");
    if (aprovador.erro) return recusar(aprovador.erro);
    usuarioMarcado = aprovador.usuario.id;
  }
  const { id, username } = conhecido.usuario;
  await criarPedidoVerificacao(
    client,
    interaction,
    whitelistConfig,
    userId,
    usuarioMarcado,
    `${username} (<@${id}>) | ${id}`
  );
}
async function criarPedidoVerificacao(
  client,
  interaction,
  whitelistConfig,
  userId,
  usuarioMarcado,
  quemConhece = "Não informado"
) {
  const guild = interaction.guild;
  const user = await client.users.fetch(userId);
  const novoPedido = {
    userID: userId,
    username: user.username,
    avatar: user.displayAvatarURL({ dynamic: true }),
    status: "pendente",
    dataInicio: new Date(),
    usuarioMarcado: usuarioMarcado || null,
    quemConhece: quemConhece,
  };
  await whitelistConfig.adicionarPedido(novoPedido);
  const canalAprovacaoId = whitelistConfig.configuracoes.canalAprovacao;
  if (canalAprovacaoId && canalAprovacaoId !== "disabled") {
    const canalAprovacao = await guild.channels.fetch(canalAprovacaoId);
    if (canalAprovacao) {
      const mensagemFicha = await canalAprovacao.send(
        await montarMensagem(
          whitelistConfig,
          "ficha",
          guild,
          {
            ...V2.varsUsuario(user, interaction.member),
            conhece: quemConhece,
            aprovador: usuarioMarcado ? `<@${usuarioMarcado}>` : "Staff",
            pedido_em: `<t:${Math.floor(Date.now() / 1000)}:F>`,
          },
          {
            aprovar: { customId: `wl_aprovar_${userId}` },
            negar: { customId: `wl_negar_${userId}` },
          }
        )
      );
      const pedido = whitelistConfig.pedidos.find(
        (p) => p.userID === userId && p.status === "pendente"
      );
      if (pedido) {
        pedido.messageId = mensagemFicha.id;
        pedido.channelId = canalAprovacao.id;
        await whitelistConfig.save();
      }
    }
  }
  const container = await criarMensagemContainer(
    textoBot("eventoswhitelist__seu_pedido_verificacao_foi")
  );
  await interaction.editReply({
    components: [container],
    flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
  });
}
async function handleAprovar(client, interaction, whitelistConfig) {
  const userId = interaction.customId.split("_")[2];
  const aprovadorId = interaction.user.id;
  const member = interaction.guild.members.cache.get(aprovadorId);
  const cargosAprovadores = whitelistConfig.cargos.aprovadores || [];
  const somenteUsuarioMarcado =
    whitelistConfig.configuracoes.somenteUsuarioMarcado;
  const pedido = whitelistConfig.pedidos.find(
    (p) => p.userID === userId && p.status === "pendente"
  );
  if (!pedido) {
    const container = await criarMensagemContainer(
      textoBot("eventoswhitelist__este_pedido_nao_existe")
    );
    return interaction.reply({
      components: [container],
      flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
    });
  }
  let temPermissao = false;
  if (somenteUsuarioMarcado) {
    temPermissao = pedido.usuarioMarcado === aprovadorId;
  } else if (cargosAprovadores.length > 0) {
    temPermissao = member.roles.cache.some((role) =>
      cargosAprovadores.includes(role.id)
    );
  } else {
    temPermissao = true;
  }
  if (!temPermissao) {
    const mensagemErro = somenteUsuarioMarcado
      ? textoBot("eventoswhitelist__apenas_usuario_marcado_pode")
      : textoBot("eventoswhitelist__voce_nao_tem_permissao_2");
    const container = await criarMensagemContainer(mensagemErro);
    return interaction.reply({
      components: [container],
      flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
    });
  }
  await interaction.deferUpdate();
  const avisar = async (texto) =>
    interaction.followUp({
      components: [await criarMensagemContainer(texto)],
      flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
    });
  const targetMember = await interaction.guild.members.fetch(userId).catch(() => null);
  if (!targetMember) return avisar(textoBot("eventoswhitelist__membro_saiu"));
  const { dados, falhas } = await aplicarCargosVerificado(targetMember, whitelistConfig.cargos);
  if (!dados) {
    return avisar(textoBot("eventoswhitelist__cargo_nao_dado", { motivos: listarMotivos(falhas) }));
  }
  await whitelistConfig.aprovarPedido(userId, aprovadorId);
  if (falhas.length) {
    await avisar(textoBot("eventoswhitelist__cargo_parcial", { motivos: listarMotivos(falhas) }));
  }
  await enviarDm(whitelistConfig, "dm_aprovado", targetMember, interaction.member);
  try {
    const targetUser = await client.users.fetch(userId);
    const containerAprovado = new ContainerBuilder()
      .setAccentColor(convertHexToNumber("#FFFFFF"))
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          textoBot("eventoswhitelist__verificacao_aprovada")
        )
      )
      .addSeparatorComponents(
        new SeparatorBuilder()
          .setSpacing(SeparatorSpacingSize.Small)
          .setDivider(true)
      )
      .addSectionComponents(
        new SectionBuilder()
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(targetUser.displayAvatarURL({ dynamic: true, size: 256 }))
              .setDescription(`Avatar de ${targetUser.username}`)
          )
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `**${emoji("users")} Membro:** <@${userId}> (\`${
                targetUser.username
              }\`)\n` +
                `**${emoji("staff")} Aprovado por:** <@${aprovadorId}>\n` +
                `**${emoji("data")} Data:** <t:${Math.floor(
                  Date.now() / 1000
                )}:F>\n\n` +
                `> ${emoji("heart")} Bem-vindo(a) ao servidor!`
            )
          )
      );
    await interaction.message.edit({
      content: null,
      components: [containerAprovado.toJSON()],
      flags: MessageFlags.IsComponentsV2,
    });
    setTimeout(async () => {
      try {
        await interaction.message.delete();
      } catch (error) {
        console.log("Não foi possível deletar a mensagem");
      }
    }, 15000);
  } catch (error) {
    console.error("Erro ao editar mensagem de aprovação:", error);
    setTimeout(async () => {
      try {
        await interaction.message.delete();
      } catch (err) {
        console.log("Não foi possível deletar a mensagem");
      }
    }, 10000);
  }
  await enviarLog(
    client,
    interaction.guild,
    whitelistConfig,
    userId,
    aprovadorId,
    "aprovado"
  );
}
async function handleNegar(client, interaction, whitelistConfig) {
  const userId = interaction.customId.split("_")[2];
  const aprovadorId = interaction.user.id;
  const member = interaction.guild.members.cache.get(aprovadorId);
  const cargosAprovadores = whitelistConfig.cargos.aprovadores || [];
  const somenteUsuarioMarcado =
    whitelistConfig.configuracoes.somenteUsuarioMarcado;
  const pedido = whitelistConfig.pedidos.find(
    (p) => p.userID === userId && p.status === "pendente"
  );
  if (!pedido) {
    const container = await criarMensagemContainer(
      textoBot("eventoswhitelist__este_pedido_nao_existe")
    );
    return interaction.reply({
      components: [container],
      flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
    });
  }
  let temPermissao = false;
  if (somenteUsuarioMarcado) {
    temPermissao = pedido.usuarioMarcado === aprovadorId;
  } else if (cargosAprovadores.length > 0) {
    temPermissao = member.roles.cache.some((role) =>
      cargosAprovadores.includes(role.id)
    );
  } else {
    temPermissao = true;
  }
  if (!temPermissao) {
    const mensagemErro = somenteUsuarioMarcado
      ? textoBot("eventoswhitelist__apenas_usuario_marcado_pode_2")
      : textoBot("eventoswhitelist__voce_nao_tem_permissao_3");
    const container = await criarMensagemContainer(mensagemErro);
    return interaction.reply({
      components: [container],
      flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
    });
  }
  await interaction.deferUpdate();
  await whitelistConfig.negarPedido(userId, aprovadorId);
  const targetMember = await interaction.guild.members.fetch(userId).catch(() => null);
  await enviarDm(whitelistConfig, "dm_negado", targetMember, interaction.member);
  try {
    const targetUser = await client.users.fetch(userId);
    const containerNegado = new ContainerBuilder()
      .setAccentColor(convertHexToNumber("#FF7A7A"))
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          textoBot("eventoswhitelist__verificacao_negada")
        )
      )
      .addSeparatorComponents(
        new SeparatorBuilder()
          .setSpacing(SeparatorSpacingSize.Small)
          .setDivider(true)
      )
      .addSectionComponents(
        new SectionBuilder()
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(targetUser.displayAvatarURL({ dynamic: true, size: 256 }))
              .setDescription(`Avatar de ${targetUser.username}`)
          )
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `**${emoji("users")} Usuário:** <@${userId}> (\`${
                targetUser.username
              }\`)\n` +
                `**${emoji("ban")} Negado por:** <@${aprovadorId}>\n` +
                `**${emoji("data")} Data:** <t:${Math.floor(
                  Date.now() / 1000
                )}:F>\n\n` +
                `> ${emoji(
                  "relogio"
                )} O usuário poderá tentar novamente em 12 horas.`
            )
          )
      );
    await interaction.message.edit({
      content: null,
      components: [containerNegado.toJSON()],
      flags: MessageFlags.IsComponentsV2,
    });
    setTimeout(async () => {
      try {
        await interaction.message.delete();
      } catch (error) {
        console.log("Não foi possível deletar a mensagem");
      }
    }, 15000);
  } catch (error) {
    console.error("Erro ao editar mensagem de negação:", error);
    setTimeout(async () => {
      try {
        await interaction.message.delete();
      } catch (err) {
        console.log("Não foi possível deletar a mensagem");
      }
    }, 10000);
  }
  await enviarLog(
    client,
    interaction.guild,
    whitelistConfig,
    userId,
    aprovadorId,
    "negado"
  );
}
async function enviarLog(
  client,
  guild,
  whitelistConfig,
  userId,
  aprovadorId,
  acao
) {
  const canalLogsId = whitelistConfig.configuracoes.canalLogs;
  if (!canalLogsId || canalLogsId === "disabled") return;
  try {
    const canalLogs = await guild.channels.fetch(canalLogsId);
    if (!canalLogs) return;
    const user = await client.users.fetch(userId);
    const aprovador = await client.users.fetch(aprovadorId);
    const cor = corLog(acao === "aprovado" ? "aprovou" : "negou");
    const emojiAcao = acao === "aprovado" ? emoji("certo") : emoji("erro");
    const titulo =
      acao === "aprovado" ? "Verificação Aprovada" : "Verificação Negada";
    const container = new ContainerBuilder()
      .setAccentColor(cor)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`## ${emojiAcao} ${titulo}`)
      )
      .addSeparatorComponents(
        new SeparatorBuilder()
          .setSpacing(SeparatorSpacingSize.Small)
          .setDivider(true)
      )
      .addSectionComponents(
        new SectionBuilder()
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(user.displayAvatarURL({ dynamic: true, size: 256 }))
              .setDescription(`Avatar de ${user.username}`)
          )
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `**${emoji("users")} Usuário:** <@${userId}> (\`${
                user.username
              }\`)\n` +
                `**${emoji("staff")} ${
                  acao === "aprovado" ? "Aprovado" : "Negado"
                } por:** <@${aprovadorId}> (\`${aprovador.username}\`)\n` +
                `**${emoji("data")} Data:** <t:${Math.floor(
                  Date.now() / 1000
                )}:F>\n` +
                `**${emoji("config")} ID do Usuário:** \`${userId}\``
            )
          )
      );
    await canalLogs.send({
      components: [container.toJSON()],
      flags: MessageFlags.IsComponentsV2,
    });
  } catch (error) {
    console.error("Erro ao enviar log:", error);
  }
}
async function handleCodigo(client, interaction, whitelistConfig) {
  const responder = async (texto) =>
    interaction.reply({
      components: [await criarMensagemContainer(texto)],
      flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
    });
  if (!whitelistConfig.configuracoes.codigosAtivo) {
    return responder(textoBot("eventoswhitelist__codigos_desativados"));
  }
  const roles = interaction.member.roles.cache;
  if ((whitelistConfig.cargos.codigos || []).some((id) => roles.has(id))) {
    const { codigo, expira } = await criarCodigo(interaction.guild.id, interaction.user.id);
    return responder(
      textoBot("eventoswhitelist__codigo_criado", {
        codigo,
        expira: `<t:${Math.floor(expira.getTime() / 1000)}:R>`,
      })
    );
  }
  if ((whitelistConfig.cargos.membros || []).some((id) => roles.has(id))) {
    return responder(textoBot("eventoswhitelist__voce_esta_verificado_servidor"));
  }
  await interaction.showModal(
    new ModalBuilder()
      .setTitle("Usar código")
      .setCustomId("wl_usarcodigo")
      .addLabelComponents(
        new LabelBuilder()
          .setLabel("Código de verificação")
          .setTextInputComponent(
            new TextInputBuilder()
              .setCustomId("codigo")
              .setStyle(TextInputStyle.Short)
              .setMinLength(TAMANHO)
              .setMaxLength(TAMANHO + 4)
          )
      )
  );
}
async function handleUsarCodigo(client, interaction, whitelistConfig) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const responder = async (texto) =>
    interaction.editReply({
      components: [await criarMensagemContainer(texto)],
      flags: MessageFlags.IsComponentsV2,
    });
  if (!whitelistConfig.configuracoes.codigosAtivo) {
    return responder(textoBot("eventoswhitelist__codigos_desativados"));
  }
  const criadoPor = await usarCodigo(interaction.guild.id, interaction.fields.getTextInputValue("codigo"));
  if (!criadoPor) return responder(textoBot("eventoswhitelist__codigo_invalido"));
  const { dados } = await aplicarCargosVerificado(interaction.member, whitelistConfig.cargos);
  if (!dados) return responder(textoBot("eventoswhitelist__codigo_erro_cargos"));
  await responder(textoBot("eventoswhitelist__codigo_aceito"));
  await enviarLog(client, interaction.guild, whitelistConfig, interaction.user.id, criadoPor, "aprovado");
}
