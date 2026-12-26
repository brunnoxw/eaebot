const textoBot = require("../../../utils/textos").registrar("Gerenciar cargos (groles)", {
	groles__gerenciamento_cargos: "## Gerenciamento de Cargos | {guild_name}",
	groles__ola_voce_esta_gerenciando: "**Olá, {executor}!**\n**Você está gerenciando os seus cargos**",
	groles__ola_voce_esta_gerenciando_2: "**Olá, {executor}!**\n**Você está gerenciando {target}**",
	groles__busca: "-# {emoji:view} Busca: **{filtro}** · {lista_length} {valor}",
	groles__cargos_voce_pode_mexer: "-# {lista_length} cargos · você pode mexer em **{liberados}** · {valor} **{possui}**",
	groles__nao_possuo_permissao_para: "> {emoji:erro} Não possuo permissão para {acao} este cargo.\n\n-# {emoji:info} O cargo <@&{role_id}> está acima do meu cargo mais alto ou não tenho \"Gerenciar Cargos\".",
	groles__nao_tenho_acesso_para: "> {emoji:erro} Não tenho acesso para gerenciar este cargo.\n\n-# {emoji:info} Verifique se meu cargo está acima de <@&{role_id}> na hierarquia do servidor.",
	groles__erro_cargo_detalhes: "> {emoji:erro} Erro ao {acao} o cargo.\n\n-# Detalhes: {message}",
	groles__antiban_dado_por: "Anti-Ban dado por {dono}, só essa pessoa remove",
	groles__antiban_so_cupula: "só pelo `/cupula`",
	groles__staff: "{emoji:staff} Staff",
	groles__membro: "{emoji:users} Membro",
	groles__cargo_adicionado: "{emoji:certo} Cargo adicionado",
	groles__cargo_removido: "{emoji:erro} Cargo removido",
	groles__apenas_quem_executou_comando: "> {emoji:erro} Apenas quem executou o comando pode usar este painel.",
	groles__ocorreu_erro_processar_sua: "> {emoji:erro} Ocorreu um erro ao processar sua interação.\n-# {message}",
	groles__ocorreu_erro_executar_comando: "> {emoji:erro} Ocorreu um erro ao executar o comando.\n-# {message}",
});

const {
  PermissionFlagsBits,
  MessageFlags,
  ContainerBuilder,
  SectionBuilder,
  ThumbnailBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require("discord.js");
const cacheManager = require("../../../utils/cache");
const { corLog } = require("../../../utils/coresLog");
require("../../../utils/functions");
const {
  panelaMembros,
  configPanela,
} = require("../../../database/models/panela");
const {
  obterConfig,
  calcularPermissoes,
  cargoAtribuivel,
} = require("../../../utils/gerenciarCargos");
const { containerLog, payloadV2, estiloDaCor } = require("../../../utils/componentesV2");

const POR_PAGINA = 5;
const corDefault = 0xffffff;
const convertHexToNumber = (hexString) =>
  hexString ? parseInt(hexString.replace("#", ""), 16) : corDefault;
const pegarCor = async () => convertHexToNumber(await cacheManager.getEmbedColor());

const sep = (divider = true) =>
  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(divider);

const caixa = (cor, texto) =>
  new ContainerBuilder()
    .setAccentColor(cor)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(texto));

const EFEMERO_V2 = [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral];
const SEM_MENCAO = { parse: [], roles: [], users: [] };

async function buscarAntiBan(guildID, membroID) {
  const cfgPanela = await configPanela.findOne({ guildID });
  const cargoID = cfgPanela?.anti_ban?.ativo && cfgPanela.anti_ban.cargo_principal;
  if (!cargoID) return null;
  const registro = await panelaMembros.findOne({ guildID, membroID, roleID: cargoID, tipo_panela: "anti_ban" });
  return { cargoID, donoID: registro?.executorID || null };
}

async function permissoesDaSessao(executor, target, cfg, guild) {
  const perms = calcularPermissoes(executor, cfg, guild);
  const antiBan = await buscarAntiBan(guild.id, target.id);
  const ehAntiBan = (role) => role.id === antiBan?.cargoID;
  if (antiBan) {
    const cargo = guild.roles.cache.get(antiBan.cargoID);
    const meu = antiBan.donoID === executor.id && target.roles.cache.has(antiBan.cargoID) && cargoAtribuivel(cargo, guild);
    perms.podeDar.delete(antiBan.cargoID);
    perms.podeRemover.delete(antiBan.cargoID);
    perms.gerenciaveis = perms.gerenciaveis.filter((role) => !ehAntiBan(role));
    if (meu) {
      perms.podeRemover.add(antiBan.cargoID);
      perms.gerenciaveis.push(cargo);
    }
  }
  const proprio = executor.id === target.id;
  const podeRemoverProprio = (role) =>
    proprio &&
    !ehAntiBan(role) &&
    cfg?.permitir_remover_proprios !== false &&
    (cfg?.ativo || perms.ehAdmin) &&
    cargoAtribuivel(role, guild);
  return {
    ...perms,
    proprio,
    antiBan,
    podeAdicionar: (role) => perms.podeDar.has(role.id),
    podeTirar: (role) => perms.podeRemover.has(role.id) || podeRemoverProprio(role),
  };
}

const ESTILIZADAS = { ᴀ: "a", ʙ: "b", ᴄ: "c", ᴅ: "d", ᴇ: "e", ꜰ: "f", ɢ: "g", ʜ: "h", ɪ: "i", ᴊ: "j", ᴋ: "k", ʟ: "l", ᴍ: "m", ɴ: "n", ᴏ: "o", ᴘ: "p", ʀ: "r", ꜱ: "s", ᴛ: "t", ᴜ: "u", ᴠ: "v", ᴡ: "w", ʏ: "y", ᴢ: "z" };
const normalizarBusca = (texto) =>
  String(texto || "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘʀꜱᴛᴜᴠᴡʏᴢ]/g, (c) => ESTILIZADAS[c])
    .replace(/[^a-z0-9]/g, "");

const cargosVisiveis = (guild) =>
  [...guild.roles.cache.values()].filter((r) => r.id !== guild.id && !r.managed);

function cargosDaAba(aba, target, perms, guild, filtro, fixados = new Set()) {
  if (filtro) {
    const termo = normalizarBusca(filtro);
    return cargosVisiveis(guild)
      .filter((r) => r.id === filtro.trim() || (termo && normalizarBusca(r.name).includes(termo)))
      .sort((a, b) => b.position - a.position);
  }
  const todosGerenciaveis = new Map(perms.gerenciaveis.map((r) => [r.id, r]));
  for (const role of target.roles.cache.values()) {
    if (perms.podeTirar(role)) todosGerenciaveis.set(role.id, role);
  }
  let lista = aba === "todos" ? cargosVisiveis(guild) : [...todosGerenciaveis.values()];
  const fica = (r) => fixados.has(r.id);
  if (aba === "disponiveis") {
    lista = lista.filter((r) => fica(r) || (!target.roles.cache.has(r.id) && perms.podeAdicionar(r)));
  } else if (aba === "removiveis") {
    lista = lista.filter((r) => fica(r) || (target.roles.cache.has(r.id) && perms.podeTirar(r)));
  }
  return lista.sort((a, b) => b.position - a.position);
}

function avisoAntiBan(role, tem, antiBan) {
  if (role.id !== antiBan?.cargoID) return "";
  return ` · ${tem && antiBan.donoID ? textoBot("groles__antiban_dado_por", { dono: `<@${antiBan.donoID}>` }) : textoBot("groles__antiban_so_cupula")}`;
}

function botaoCargo(role, target, perms) {
  const tem = target.roles.cache.has(role.id);
  const pode = tem ? perms.podeTirar(role) : perms.podeAdicionar(role);
  const botao = new ButtonBuilder().setCustomId(`groles_${tem ? "remove" : "add"}_${role.id}`);
  if (pode) {
    return botao
      .setStyle(tem ? ButtonStyle.Danger : ButtonStyle.Secondary)
      .setLabel(tem ? "Remover" : "Adicionar");
  }
  return botao.setStyle(ButtonStyle.Secondary).setEmoji(emoji("lock")).setDisabled(true);
}

function montarPainel({ cor, guild, executor, target, perms, estado }) {
  const destaque = estiloDaCor(cor);
  const lista = cargosDaAba(estado.aba, target, perms, guild, estado.filtro, estado.fixados);
  const totalPaginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  estado.pagina = Math.min(Math.max(0, estado.pagina), totalPaginas - 1);
  const pagina = lista.slice(estado.pagina * POR_PAGINA, (estado.pagina + 1) * POR_PAGINA);

  const container = new ContainerBuilder()
    .setAccentColor(cor)
    .addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(textoBot("groles__gerenciamento_cargos", { guild_name: guild.name })),
          new TextDisplayBuilder().setContent(
            perms.proprio
              ? textoBot("groles__ola_voce_esta_gerenciando", { executor })
              : textoBot("groles__ola_voce_esta_gerenciando_2", { executor, target })
          )
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder()
            .setURL(target.displayAvatarURL({ size: 256 }))
            .setDescription(target.user.username)
        )
    )
    .addSeparatorComponents(sep());

  if (estado.filtro) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        textoBot("groles__busca", { filtro: estado.filtro.replace(/[*_`~|]/g, ""), lista_length: lista.length, valor: lista.length === 1 ? "cargo encontrado" : "cargos encontrados" })
      )
    );
  } else if (estado.aba === "todos" && lista.length > 0) {
    const liberados = lista.filter((r) =>
      target.roles.cache.has(r.id) ? perms.podeTirar(r) : perms.podeAdicionar(r)
    ).length;
    const possui = lista.filter((r) => target.roles.cache.has(r.id)).length;
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        textoBot("groles__cargos_voce_pode_mexer", { lista_length: lista.length, liberados, valor: perms.proprio ? "você tem" : "o membro tem", possui })
      )
    );
  }

  if (pagina.length === 0) {
    const vazio = estado.filtro
      ? `Nenhum cargo encontrado para \`${estado.filtro}\`.`
      : estado.aba === "disponiveis"
        ? "Nenhum cargo disponível para adicionar."
        : estado.aba === "removiveis"
          ? "Nenhum cargo que você possa remover."
          : "Nenhum cargo gerenciável.";
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${vazio}`));
  } else {
    for (const role of pagina) {
      const n = role.members.size;
      const tem = target.roles.cache.has(role.id);
      const travado = tem ? !perms.podeTirar(role) : !perms.podeAdicionar(role);
      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `<@&${role.id}>\n-# ${emoji("user2")} ${n} ${n === 1 ? "usuário" : "usuários"}${
                travado && tem ? ` · ${perms.proprio ? "você tem" : "possui"}` : ""
              }${travado ? avisoAntiBan(role, tem, perms.antiBan) : ""}`
            )
          )
          .setButtonAccessory(botaoCargo(role, target, perms))
      );
    }
  }

  if (estado.ultimaAcao) {
    container
      .addSeparatorComponents(sep(false))
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(estado.ultimaAcao));
  }

  const aba = (id, label) =>
    new ButtonBuilder()
      .setCustomId(`groles_aba_${id}`)
      .setLabel(label)
      .setStyle(!estado.filtro && estado.aba === id ? destaque : ButtonStyle.Secondary);

  const linhaAbas = new ActionRowBuilder().addComponents(
    aba("disponiveis", "Disponíveis"),
    aba("removiveis", "Removíveis"),
    aba("todos", "Todos"),
    new ButtonBuilder()
      .setCustomId("groles_buscar")
      .setEmoji("🔍")
      .setStyle(estado.filtro ? destaque : ButtonStyle.Secondary)
  );
  if (estado.filtro) {
    linhaAbas.addComponents(
      new ButtonBuilder().setCustomId("groles_limpar").setEmoji("✖️").setStyle(ButtonStyle.Secondary)
    );
  }

  container
    .addSeparatorComponents(sep())
    .addActionRowComponents(linhaAbas)
    .addSeparatorComponents(sep())
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("groles_prev")
          .setLabel("<")
          .setStyle(destaque)
          .setDisabled(estado.pagina === 0),
        new ButtonBuilder()
          .setCustomId("groles_page")
          .setLabel(`${estado.pagina + 1}/${totalPaginas}`)
          .setStyle(destaque)
          .setDisabled(true),
        new ButtonBuilder()
          .setCustomId("groles_next")
          .setLabel(">")
          .setStyle(destaque)
          .setDisabled(estado.pagina >= totalPaginas - 1)
      )
    );
  return container;
}

function mensagemErroDiscord(err, role, acao) {
  if (err.code === 50013 || err.message?.includes("Missing Permissions")) {
    return textoBot("groles__nao_possuo_permissao_para", { acao, role_id: role.id });
  }
  if (err.message?.includes("Missing Access") || err.code === 50001) {
    return textoBot("groles__nao_tenho_acesso_para", { role_id: role.id });
  }
  return textoBot("groles__erro_cargo_detalhes", { acao, message: err.message });
}

async function limparPanela(guildID, membroID, roleId) {
  const cfgPanela = await configPanela.findOne({ guildID });
  if (!cfgPanela) return false;
  let removeu = false;
  for (const tipo of ["admin", "primeira_dama", "pd_posse", "anti_ban"]) {
    const tipoPanela = cfgPanela[tipo];
    if (!tipoPanela?.ativo) continue;
    const ehCargoDaPanela =
      tipoPanela.cargo_principal === roleId ||
      tipoPanela.permissoes?.some((p) => p.roleID === roleId);
    if (!ehCargoDaPanela) continue;
    const r = await panelaMembros.deleteMany({
      guildID,
      membroID,
      roleID: roleId,
      tipo_panela: tipo,
    });
    if (r.deletedCount > 0) removeu = true;
  }
  return removeu;
}

async function enviarLog(guild, cfg, cor, { executor, target, role, acao }) {
  if (!cfg?.canal_logs) return;
  const canal = guild.channels.cache.get(cfg.canal_logs);
  if (!canal?.isTextBased()) return;
  await canal
    .send(
      payloadV2(
        containerLog({
          cor: corLog(acao === "add" ? "adicionou" : "removeu"),
          titulo: `${guild.name} - Gerenciar Cargos`,
          campos: [
            { nome: textoBot("groles__staff"), valor: `${executor}\n\`${executor.user.username}\`` },
            { nome: textoBot("groles__membro"), valor: `${target}\n\`${target.user.username}\`` },
            {
              nome: acao === "add" ? textoBot("groles__cargo_adicionado") : textoBot("groles__cargo_removido"),
              valor: `<@&${role.id}>\n\`${role.name}\``,
            },
          ],
          thumbnail: target.displayAvatarURL({ size: 256 }),
          rodape: `${guild.name} ©`,
          timestamp: true,
        })
      )
    )
    .catch(() => {});
}

module.exports = {
  permissoesDaSessao,
  montarPainel,
  name: "groles",
  aliases: ["gcargos", "grole"],
  description: "Gerencie os seus cargos ou de outros membros do servidor",
  userPermissions: [PermissionFlagsBits.SendMessages],
  botPermissions: PermissionFlagsBits.Administrator,
  category: "Admin",
  cooldown: 10,
  dev: false,
  run: async (client, message, args, prefix, devs) => {
    const guild = message.guild;
    const cor = await pegarCor();
    try {
      const cfg = await obterConfig(guild.id);
      const executor = message.member;

      let target = message.mentions.members.first() || executor;
      if (args[0] && !message.mentions.members.first()) {
        target = (await guild.members.fetch(args[0]).catch(() => null)) || executor;
      }

      const perms = await permissoesDaSessao(executor, target, cfg, guild);
      const negar = (texto) =>
        message.reply({
          components: [caixa(cor, `> ${emoji("erro")} ${texto}`)],
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: SEM_MENCAO,
        });

      if (!cfg.ativo && !perms.ehAdmin) {
        return negar(
          "O gerenciamento de cargos está `desativado`. Ative no painel em **Servidor → Gerenciar Cargos**."
        );
      }
      const podeAlgo =
        perms.gerenciaveis.length > 0 ||
        (perms.proprio && target.roles.cache.some((r) => perms.podeTirar(r)));
      if (!perms.temAcesso && !podeAlgo) {
        return negar("Você não tem nenhum cargo configurado para gerenciar cargos.");
      }
      if (!perms.proprio && perms.gerenciaveis.length === 0) {
        return negar("Você não tem permissão para gerenciar cargos de outros membros.");
      }

      const estado = {
        aba: perms.proprio && perms.podeDar.size === 0 ? "removiveis" : "disponiveis",
        pagina: 0,
        filtro: null,
        fixados: new Set(),
        ultimaAcao: null,
      };
      const limparVisao = () => {
        estado.pagina = 0;
        estado.fixados.clear();
        estado.ultimaAcao = null;
      };
      const estadoPerms = { atual: perms };
      const painel = () =>
        montarPainel({ cor, guild, executor: message.author, target, perms: estadoPerms.atual, estado });

      const reply = await message.reply({
        components: [painel()],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: SEM_MENCAO,
      });

      const collector = reply.createMessageComponentCollector({ time: 10 * 60 * 1000 });

      collector.on("collect", async (i) => {
        try {
          if (i.user.id !== message.author.id) {
            return i.reply({
              components: [caixa(cor, textoBot("groles__apenas_quem_executou_comando"))],
              flags: EFEMERO_V2,
            });
          }
          const atualizar = (interacao = i) =>
            interacao.update({ components: [painel()], flags: MessageFlags.IsComponentsV2, allowedMentions: SEM_MENCAO });

          if (i.customId.startsWith("groles_aba_")) {
            estado.aba = i.customId.replace("groles_aba_", "");
            estado.filtro = null;
            limparVisao();
            return atualizar();
          }
          if (i.customId === "groles_limpar") {
            estado.filtro = null;
            limparVisao();
            return atualizar();
          }
          if (i.customId === "groles_prev" || i.customId === "groles_next") {
            estado.pagina += i.customId === "groles_next" ? 1 : -1;
            return atualizar();
          }
          if (i.customId === "groles_buscar") {
            const modalId = `groles_busca_${reply.id}_${Date.now()}`;
            const campo = new TextInputBuilder()
              .setCustomId("termo")
              .setLabel("Nome (ou ID) do cargo")
              .setPlaceholder("Ex.: virginia — busca em todos os cargos")
              .setStyle(TextInputStyle.Short)
              .setRequired(false)
              .setMaxLength(100);
            if (estado.filtro) campo.setValue(estado.filtro);
            await i.showModal(
              new ModalBuilder()
                .setCustomId(modalId)
                .setTitle("Buscar cargo")
                .addComponents(new ActionRowBuilder().addComponents(campo))
            );
            const envio = await i
              .awaitModalSubmit({
                filter: (m) => m.customId === modalId && m.user.id === i.user.id,
                time: 2 * 60 * 1000,
              })
              .catch(() => null);
            if (!envio) return;
            estado.filtro = envio.fields.getTextInputValue("termo").trim() || null;
            limparVisao();
            return atualizar(envio);
          }

          const adicionar = i.customId.startsWith("groles_add_");
          const remover = i.customId.startsWith("groles_remove_");
          if (!adicionar && !remover) return;

          const roleId = i.customId.replace(adicionar ? "groles_add_" : "groles_remove_", "");
          const role = guild.roles.cache.get(roleId);
          await i.deferUpdate();
          const redesenhar = () =>
            i.editReply({ components: [painel()], flags: MessageFlags.IsComponentsV2, allowedMentions: SEM_MENCAO });

          if (!role) {
            estado.ultimaAcao = `-# ${emoji("erro")} Esse cargo não existe mais.`;
            return redesenhar();
          }
          const executorAtual = await guild.members.fetch({ user: executor.id, force: true });
          target = await guild.members.fetch({ user: target.id, force: true });
          estadoPerms.atual = await permissoesDaSessao(executorAtual, target, cfg, guild);
          const p = estadoPerms.atual;

          const jaTem = target.roles.cache.has(role.id);
          if ((adicionar && jaTem) || (remover && !jaTem)) {
            estado.fixados.add(role.id);
            estado.ultimaAcao = `-# ${emoji("info")} ${target} ${jaTem ? "já tinha" : "não tem mais"} <@&${role.id}>.`;
            return redesenhar();
          }

          const permitido = adicionar ? p.podeAdicionar(role) : p.podeTirar(role);
          if (!permitido) {
            estado.ultimaAcao = `-# ${emoji("erro")} Você não tem permissão para ${adicionar ? "adicionar" : "remover"} <@&${role.id}>.`;
            return redesenhar();
          }

          try {
            const motivo = `${adicionar ? "Adicionado" : "Removido"} por ${i.user.tag} via groles`;
            target = adicionar
              ? await target.roles.add(role.id, motivo)
              : await target.roles.remove(role.id, motivo);
          } catch (err) {
            console.error("[GROLES] Erro ao alterar cargo:", err);
            estado.ultimaAcao = mensagemErroDiscord(err, role, adicionar ? "adicionar" : "remover");
            return redesenhar();
          }

          const limpouPanela = remover ? await limparPanela(guild.id, target.id, role.id).catch(() => false) : false;
          estado.fixados.add(role.id);
          estado.ultimaAcao = `-# ${emoji("certo")} <@&${role.id}> ${adicionar ? "adicionado a" : "removido de"} ${target}${
            limpouPanela ? " · registro removido" : ""
          }`;
          await redesenhar();
          await enviarLog(guild, cfg, cor, {
            executor: executorAtual,
            target,
            role,
            acao: adicionar ? "add" : "remove",
          });
        } catch (err) {
          console.error("[GROLES] Erro ao processar interação:", err);
          const payload = {
            components: [caixa(cor, textoBot("groles__ocorreu_erro_processar_sua", { message: err.message }))],
            flags: EFEMERO_V2,
          };
          if (i.replied || i.deferred) await i.followUp(payload).catch(() => {});
          else await i.reply(payload).catch(() => {});
        }
      });

      collector.on("end", () => {
        const expirado = painel();
        expirado.addTextDisplayComponents(
          new TextDisplayBuilder().setContent("-# Sessão expirada — use o comando novamente.")
        );
        const json = expirado.toJSON();
        const desativar = (c) => {
          if (c.type === 2) c.disabled = true;
          for (const filho of c.components || []) desativar(filho);
          if (c.accessory) desativar(c.accessory);
        };
        desativar(json);
        reply
          .edit({ components: [json], flags: MessageFlags.IsComponentsV2, allowedMentions: SEM_MENCAO })
          .catch(() => {});
      });
    } catch (error) {
      console.error("[GROLES] Erro ao executar comando:", error);
      return message.reply({
        components: [caixa(cor, textoBot("groles__ocorreu_erro_executar_comando", { message: error.message }))],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: SEM_MENCAO,
      });
    }
  },
};
