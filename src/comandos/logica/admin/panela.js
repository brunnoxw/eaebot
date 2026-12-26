const textoBot = require("../../../utils/textos").registrar("Cúpula (panela)", {
	panela__voce_tem_painel_aberto: "> {emoji:alerta} Você já tem um painel aberto! Termine o processo atual primeiro ou aguarde ele expirar.",
	panela__este_sistema_ainda_nao: "> {emoji:erro} Este sistema ainda não foi configurado. Configure pelo dashboard primeiro.",
	panela__voce_nao_possui_limite: "> {emoji:erro} Você não possui limite para nenhum cargo. Entre em contato com a administração.",
	panela__ola: "**Olá, {author}!**\n**{subtitulo}**",
	panela__membro_nao_encontrado_mencione: "-# {emoji:erro} Membro não encontrado! Mencione ou use um ID válido.",
	panela__nao_possivel_adicionar_bots: "-# {emoji:erro} Não é possível adicionar bots.",
	panela__cargo_principal_nao_configurado: "-# {emoji:erro} Cargo principal não configurado para {nome}.",
	panela__cargo_nao_encontrado_servidor: "-# {emoji:erro} Cargo de {nome} não encontrado no servidor.",
	panela__recebeu: "-# {emoji:erro} {target_member} já recebeu {nome} de <@{executor_id}>.",
	panela__nao_mais: "-# {emoji:certo} {target_member} não é mais {nome}.",
	panela__voce_atingiu_limite_para: "-# {emoji:erro} Você já atingiu o limite de {total} para {nome}.",
	panela__possui: "-# {emoji:erro} {target_member} já possui <@&{cargo_id}>.",
	panela__agora: "-# {emoji:certo} {target_member} agora é {nome}.",
	panela__apenas_quem_executou_comando: "> {emoji:erro} Apenas quem executou o comando pode usar este painel.",
	panela__voce_nao_tem_permissao: "> {emoji:erro} Você não tem permissão para gerenciar este cargo.",
	panela__termine_processo_atual_primeiro: "{emoji:alerta} Termine o processo atual primeiro.",
	panela__mencione_envie_membro_chat: "{emoji:info} Mencione ou envie o ID do membro no chat para adicionar ou remover de **{nome}**.\n-# Você tem 60 segundos.",
	panela__tempo_esgotado_para: "{emoji:relogio} Tempo esgotado para {nome}.",
	panela__ocorreu_erro_processar_sua: "> {emoji:erro} Ocorreu um erro ao processar sua solicitação.",
	panela__ocorreu_erro_executar_comando: "> {emoji:erro} Ocorreu um erro ao executar o comando.",
});

const {
	TextDisplayBuilder,
	ThumbnailBuilder,
	SectionBuilder,
	SeparatorBuilder,
	SeparatorSpacingSize,
	ButtonBuilder,
	ButtonStyle,
	ActionRowBuilder,
	ContainerBuilder,
	PermissionFlagsBits,
	MessageFlags,
} = require("discord.js");
const { estiloDaCor } = require("../../../utils/componentesV2");
const {
	configPanela,
	panelaMembros,
} = require("../../../database/models/panela");
require("../../../utils/functions");
const cacheManager = require("../../../utils/cache");
const { enviarLogPanela } = require("../../../utils/logsPanela");

const corDefault = 0xffffff;
const coletoresAtivos = new Map();
setInterval(
	() => {
		const agora = Date.now();
		const tempoExpiracao = 5 * 60 * 1000;
		for (const [userId, dados] of coletoresAtivos.entries()) {
			if (agora - dados.startTime > tempoExpiracao) {
				coletoresAtivos.delete(userId);
			}
		}
	},
	5 * 60 * 1000
);
const convertHexToNumber = (hexString) => {
	if (!hexString) return corDefault;
	const cleanHex = hexString.replace("#", "");
	return parseInt(cleanHex, 16);
};
const pegarCorEmbed = async (client) => {
	return await cacheManager.getEmbedColor();
};
const criarMensagemErro = async (client, mensagem) => {
	return new ContainerBuilder()
		.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
		.addTextDisplayComponents((textDisplay) =>
			textDisplay.setContent(mensagem)
		);
};
const criarMensagemSucesso = async (client, mensagem) => {
	return new ContainerBuilder()
		.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
		.addTextDisplayComponents((textDisplay) =>
			textDisplay.setContent(mensagem)
		);
};
const SEM_MENCAO = { parse: [], roles: [], users: [] };
const EFEMERO_V2 = [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral];
const POR_PAGINA_GERENCIAR = 6;

const TIPOS = [
	{ key: "admin", label: "Admin", nome: "Admin", emoji: "star" },
	{ key: "primeira_dama", label: "PD", nome: "Primeira Dama", emoji: "anelbranco" },
	{ key: "pd_posse", label: "PD Posse", nome: "PD Posse", emoji: "anelamarelo" },
	{ key: "anti_ban", label: "Anti-Ban", nome: "Anti-Ban", emoji: "block" },
];

const sep = (divider = true) =>
	new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(divider);

const listaCurta = (membros, limite = 4) => {
	if (membros.length === 0) return "Nenhum membro";
	const nomes = membros.slice(0, limite).map((m) => `<@${m.membroID}>`).join(", ");
	return membros.length > limite ? `${nomes} +${membros.length - limite}` : nomes;
};

module.exports = {
	name: "cupula",
	description: "Dê ou tire seus cargos especiais dos membros",
	aliases: ["cup"],
	userPermissions: [],
	botPermissions: [PermissionFlagsBits.ManageRoles],
	usage: "cupula",
	run: async (client, message, args, prefix, devs) => {
		try {
			const cor = convertHexToNumber(await pegarCorEmbed(client));
			const destaque = estiloDaCor(cor);
			const caixa = (texto) =>
				new ContainerBuilder()
					.setAccentColor(cor)
					.addTextDisplayComponents(new TextDisplayBuilder().setContent(texto));

			const avisar = (interacao, texto) => {
				const payloadAviso = {
					components: [caixa(`> ${String(texto).replace(/^-# /, "")}`)],
					flags: EFEMERO_V2,
					allowedMentions: SEM_MENCAO,
				};
				return (interacao.replied || interacao.deferred
					? interacao.followUp(payloadAviso)
					: interacao.reply(payloadAviso)
				).catch(() => {});
			};

			if (coletoresAtivos.has(message.author.id)) {
				return message.reply({
					components: [
						caixa(
							textoBot("panela__voce_tem_painel_aberto")
						),
					],
					flags: MessageFlags.IsComponentsV2,
					allowedMentions: { repliedUser: false },
				});
			}
			const guildID = message.guild.id;
			const config = await configPanela.findOne({ guildID });
			if (!config) {
				return message.reply({
					components: [
						caixa(textoBot("panela__este_sistema_ainda_nao")),
					],
					flags: MessageFlags.IsComponentsV2,
					allowedMentions: { repliedUser: false },
				});
			}

			const temPermissao = (tipoPanela) =>
				!!tipoPanela?.ativo &&
				(tipoPanela.permissoes || []).some((p) => message.member.roles.cache.has(p.roleID));
			const obterLimiteUsuario = (tipoPanela) => {
				const minhas = (tipoPanela?.permissoes || []).filter((p) =>
					message.member.roles.cache.has(p.roleID)
				);
				return minhas.length ? Math.max(...minhas.map((p) => p.max)) : 0;
			};

			const tipos = TIPOS.map((t) => ({
				...t,
				config: config[t.key],
				temPerm: temPermissao(config[t.key]),
				total: obterLimiteUsuario(config[t.key]),
			}));
			if (!tipos.some((t) => t.temPerm && t.total > 0)) {
				return message.reply({
					components: [
						caixa(textoBot("panela__voce_nao_possui_limite")),
					],
					flags: MessageFlags.IsComponentsV2,
					allowedMentions: { repliedUser: false },
				});
			}

			const membrosDe = (key) =>
				panelaMembros.find({ guildID, tipo_panela: key, executorID: message.author.id }).sort({ data: 1 });
			const contar = (key) =>
				panelaMembros.countDocuments({ guildID, tipo_panela: key, executorID: message.author.id });

			const estado = {
				tela: "inicio",
				aguardando: null,
				pagina: 0,
			};

			const cabecalho = (container, subtitulo) =>
				container
					.addSectionComponents(
						new SectionBuilder()
							.addTextDisplayComponents(
								new TextDisplayBuilder().setContent(`## ${message.guild.name}`),
								new TextDisplayBuilder().setContent(textoBot("panela__ola", { author: message.author, subtitulo }))
							)
							.setThumbnailAccessory(
								new ThumbnailBuilder()
									.setURL(message.author.displayAvatarURL({ size: 256 }))
									.setDescription(message.author.username)
							)
					)
					.addSeparatorComponents(sep());


			const telaInicio = async (expirado) => {
				const container = cabecalho(new ContainerBuilder().setAccentColor(cor), "Você está gerenciando seus cargos especiais");
				for (const t of tipos) {
					const membros = await membrosDe(t.key);
					const liberado = t.temPerm && t.total > 0;
					const esperando = estado.aguardando === t.key;
					const botao = new ButtonBuilder().setCustomId(`panela_add_${t.key}`);
					if (!liberado) {
						botao.setEmoji(emoji("lock")).setStyle(ButtonStyle.Secondary).setDisabled(true);
					} else if (esperando) {
						botao.setLabel("Aguardando...").setStyle(destaque).setDisabled(true);
					} else {
						botao
							.setLabel("Adicionar")
							.setStyle(ButtonStyle.Secondary)
							.setDisabled(expirado || !!estado.aguardando);
					}
					container.addSectionComponents(
						new SectionBuilder()
							.addTextDisplayComponents(
								new TextDisplayBuilder().setContent(
									`${emoji(t.emoji)} **${t.nome}** · ${membros.length}/${t.total}\n-# ${listaCurta(membros)}`
								)
							)
							.setButtonAccessory(botao)
					);
				}
				const temMembros = (await Promise.all(tipos.map((t) => contar(t.key)))).some((n) => n > 0);
				container.addSeparatorComponents(sep()).addActionRowComponents(
					new ActionRowBuilder().addComponents(
						new ButtonBuilder()
							.setCustomId("panela_gerenciar")
							.setEmoji(emoji("config"))
							.setLabel("Remover membros")
							.setStyle(ButtonStyle.Secondary)
							.setDisabled(expirado || !!estado.aguardando || !temMembros)
					)
				);
				return container;
			};

			const telaGerenciar = async (expirado) => {
				const container = cabecalho(new ContainerBuilder().setAccentColor(cor), "Remova membros que você adicionou");
				const todos = [];
				for (const t of tipos) for (const m of await membrosDe(t.key)) todos.push({ t, m });
				const totalPaginas = Math.max(1, Math.ceil(todos.length / POR_PAGINA_GERENCIAR));
				estado.pagina = Math.min(Math.max(0, estado.pagina), totalPaginas - 1);
				const pagina = todos.slice(
					estado.pagina * POR_PAGINA_GERENCIAR,
					(estado.pagina + 1) * POR_PAGINA_GERENCIAR
				);
				if (pagina.length === 0) {
					container.addTextDisplayComponents(new TextDisplayBuilder().setContent("-# Você ainda não adicionou ninguém."));
				}
				for (const { t, m } of pagina) {
					const quando = m.data || m.createdAt;
					container.addSectionComponents(
						new SectionBuilder()
							.addTextDisplayComponents(
								new TextDisplayBuilder().setContent(
									`<@${m.membroID}>\n-# ${emoji(t.emoji)} ${t.nome}${
										quando ? ` · <t:${Math.floor(new Date(quando).getTime() / 1000)}:R>` : ""
									}`
								)
							)
							.setButtonAccessory(
								new ButtonBuilder()
									.setCustomId(`panela_remove_${m._id}`)
									.setLabel("Remover")
									.setStyle(ButtonStyle.Danger)
									.setDisabled(expirado || !t.temPerm)
							)
					);
				}
				const linha = new ActionRowBuilder().addComponents(
					new ButtonBuilder()
						.setCustomId("panela_voltar")
						.setEmoji(emoji("setacurtae"))
						.setLabel("Voltar")
						.setStyle(ButtonStyle.Secondary)
						.setDisabled(expirado)
				);
				if (totalPaginas > 1) {
					linha.addComponents(
						new ButtonBuilder().setCustomId("panela_prev").setLabel("<").setStyle(destaque).setDisabled(expirado || estado.pagina === 0),
						new ButtonBuilder().setCustomId("panela_page").setLabel(`${estado.pagina + 1}/${totalPaginas}`).setStyle(destaque).setDisabled(true),
						new ButtonBuilder().setCustomId("panela_next").setLabel(">").setStyle(destaque).setDisabled(expirado || estado.pagina >= totalPaginas - 1)
					);
				}
				container.addSeparatorComponents(sep()).addActionRowComponents(linha);
				return container;
			};

			const montarPainel = async (expirado = false) => {
				const container = estado.tela === "gerenciar" ? await telaGerenciar(expirado) : await telaInicio(expirado);
				if (expirado) {
					container.addTextDisplayComponents(
						new TextDisplayBuilder().setContent("-# Painel expirado — use o comando novamente.")
					);
				}
				return container;
			};
			const payload = async () => ({
				components: [await montarPainel()],
				flags: MessageFlags.IsComponentsV2,
				allowedMentions: SEM_MENCAO,
			});

			const msg = await message.reply({
				...(await payload()),
				allowedMentions: { ...SEM_MENCAO, repliedUser: false },
			});
			coletoresAtivos.set(message.author.id, { startTime: Date.now(), guildId: guildID });
			const redesenhar = async () => msg.edit(await payload()).catch(() => {});

			const alternarMembro = async (executorUser, tipo, targetMember) => {
				if (!targetMember) return textoBot("panela__membro_nao_encontrado_mencione");
				if (targetMember.user.bot) return textoBot("panela__nao_possivel_adicionar_bots");
				const cargoId = tipo.config?.cargo_principal;
				if (!cargoId) return textoBot("panela__cargo_principal_nao_configurado", { nome: tipo.nome });
				if (!message.guild.roles.cache.get(cargoId)) return textoBot("panela__cargo_nao_encontrado_servidor", { nome: tipo.nome });

				const deOutraPessoa = await panelaMembros.findOne({
					guildID,
					membroID: targetMember.id,
					roleID: cargoId,
					tipo_panela: tipo.key,
					executorID: { $ne: message.author.id },
				});
				if (deOutraPessoa) {
					return textoBot("panela__recebeu", { target_member: targetMember, nome: tipo.nome, executor_id: deOutraPessoa.executorID });
				}
				const registro = await panelaMembros.findOne({
					guildID,
					membroID: targetMember.id,
					roleID: cargoId,
					tipo_panela: tipo.key,
					executorID: message.author.id,
				});
				if (registro) {
					await targetMember.roles.remove(cargoId, `[${tipo.label}] Removido por ${executorUser.tag}`);
					await panelaMembros.deleteOne({ _id: registro._id });
					await enviarLogPanela(message.guild, {
						tipo: "cargo_removido",
						executor: executorUser,
						membro: targetMember.user,
						roleID: cargoId,
						tipoPanela: tipo.key,
					});
					return textoBot("panela__nao_mais", { target_member: targetMember, nome: tipo.nome });
				}
				const usados = await contar(tipo.key);
				if (usados >= tipo.total) {
					return textoBot("panela__voce_atingiu_limite_para", { total: tipo.total, nome: tipo.nome });
				}
				if (targetMember.roles.cache.has(cargoId)) {
					return textoBot("panela__possui", { target_member: targetMember, cargo_id: cargoId });
				}
				await targetMember.roles.add(cargoId, `[${tipo.label}] Adicionado por ${executorUser.tag}`);
				await panelaMembros.create({
					guildID,
					membroID: targetMember.id,
					executorID: message.author.id,
					roleID: cargoId,
					tipo_panela: tipo.key,
					data: new Date(),
				});
				await enviarLogPanela(message.guild, {
					tipo: "cargo_adicionado",
					executor: executorUser,
					membro: targetMember.user,
					roleID: cargoId,
					tipoPanela: tipo.key,
				});
				return textoBot("panela__agora", { target_member: targetMember, nome: tipo.nome });
			};

			const collector = msg.createMessageComponentCollector({ time: 300000 });

			collector.on("collect", async (interaction) => {
				try {
					if (interaction.user.id !== message.author.id) {
						return interaction.reply({
							components: [caixa(textoBot("panela__apenas_quem_executou_comando"))],
							flags: EFEMERO_V2,
						});
					}
					const id = interaction.customId;

					if (id === "panela_gerenciar" || id === "panela_voltar") {
						estado.tela = id === "panela_gerenciar" ? "gerenciar" : "inicio";
						estado.pagina = 0;
						return interaction.update(await payload());
					}
					if (id === "panela_prev" || id === "panela_next") {
						estado.pagina += id === "panela_next" ? 1 : -1;
						return interaction.update(await payload());
					}

					if (id.startsWith("panela_add_")) {
						const tipo = tipos.find((t) => t.key === id.replace("panela_add_", ""));
						if (!tipo?.temPerm || !tipo.total) {
							return interaction.reply({
								components: [caixa(textoBot("panela__voce_nao_tem_permissao"))],
								flags: EFEMERO_V2,
							});
						}
						if (estado.aguardando) {
							return avisar(interaction, textoBot("panela__termine_processo_atual_primeiro"));
						}
						estado.aguardando = tipo.key;
						await avisar(
							interaction,
							textoBot("panela__mencione_envie_membro_chat", { nome: tipo.nome })
						);
						await redesenhar();

						const collected = await message.channel
							.awaitMessages({ filter: (m) => m.author.id === message.author.id, max: 1, time: 60000 })
							.catch(() => null);
						const resposta = collected?.first();
						estado.aguardando = null;
						if (!resposta) {
							await redesenhar();
							return avisar(interaction, textoBot("panela__tempo_esgotado_para", { nome: tipo.nome }));
						}
						resposta.delete().catch(() => {});
						const alvo =
							resposta.mentions.members.first() ||
							(await message.guild.members.fetch(resposta.content.trim().replace(/[<@!>]/g, "")).catch(() => null));
						let resultado;
						try {
							resultado = await alternarMembro(interaction.user, tipo, alvo);
						} catch (error) {
							console.error("[Panela] Erro ao alterar cargo:", error);
							resultado = `${emoji("erro")} Não consegui alterar o cargo. Verifique minhas permissões.`;
						}
						await redesenhar();
						return avisar(interaction, resultado);
					}

					if (id.startsWith("panela_remove_")) {
						await interaction.deferUpdate();
						const registro = await panelaMembros.findById(id.replace("panela_remove_", "")).catch(() => null);
						let resultado;
						if (!registro) {
							resultado = `${emoji("erro")} Esse registro não existe mais.`;
						} else if (registro.executorID !== message.author.id) {
							resultado = `${emoji("erro")} Você não pode remover membros de outra pessoa.`;
						} else {
							const tipo = tipos.find((t) => t.key === registro.tipo_panela);
							if (!tipo?.temPerm) {
								resultado = `${emoji("erro")} Você não tem permissão para gerenciar este cargo.`;
							} else {
								const alvo = await message.guild.members.fetch(registro.membroID).catch(() => null);
								try {
									if (alvo) {
										await alvo.roles.remove(registro.roleID, `[${tipo.label}] Removido por ${interaction.user.tag}`);
									}
									await panelaMembros.deleteOne({ _id: registro._id });
									await enviarLogPanela(message.guild, {
										tipo: "cargo_removido",
										executor: interaction.user,
										membro: alvo ? alvo.user : { id: registro.membroID },
										roleID: registro.roleID,
										tipoPanela: tipo.key,
									});
									resultado = `${emoji("certo")} <@${registro.membroID}> não é mais ${tipo.nome}.`;
								} catch (error) {
									console.error("[Panela] Erro ao remover cargo:", error);
									resultado = `${emoji("erro")} Erro ao remover o cargo. Verifique minhas permissões.`;
								}
							}
						}
						await interaction.editReply(await payload());
						return avisar(interaction, resultado);
					}
				} catch (error) {
					console.error("[Panela] Erro no collector:", error);
					estado.aguardando = null;
					const erro = {
						components: [caixa(textoBot("panela__ocorreu_erro_processar_sua"))],
						flags: EFEMERO_V2,
					};
					if (interaction.replied || interaction.deferred) await interaction.followUp(erro).catch(() => {});
					else await interaction.reply(erro).catch(() => {});
				}
			});

			collector.on("end", async () => {
				coletoresAtivos.delete(message.author.id);
				msg
					.edit({
						components: [await montarPainel(true)],
						flags: MessageFlags.IsComponentsV2,
						allowedMentions: SEM_MENCAO,
					})
					.catch(() => {});
			});
		} catch (error) {
			console.error("[Panela] Erro ao executar comando:", error);
			const containerErro = await criarMensagemErro(
				client,
				textoBot("panela__ocorreu_erro_executar_comando")
			);
			message
				.reply({
					components: [containerErro],
					flags: MessageFlags.IsComponentsV2,
					allowedMentions: { repliedUser: false },
				})
				.catch(() => {});
		}
	},
};
