const textoBot = require("../../../utils/textos").registrar("Família", {
	family__voce_nao_possui_uma: "> {emoji:erro} Você não possui uma família registrada. Peça para um administrador usar `{prefix}familia set @{author_username}` primeiro.",
	family__voce_precisa_criar_cargo: "> {emoji:erro} Você precisa criar um cargo da família primeiro! Use `{prefix}f` para criar.",
	family__cargo_familia_nao_foi: "> {emoji:erro} O cargo da família não foi encontrado. Recrie-o usando `{prefix}f`.",
	family__apenas_dono_sub_donos: "> {emoji:erro} Apenas o dono ou sub-donos da família podem adicionar/remover membros.",
	family__mencione_usuario_forneca_uso: "> {emoji:erro} Mencione um usuário ou forneça o ID.\n\n**Uso:** `{prefix}f {subcomando} @usuário` ou `{prefix}f {subcomando} ID`",
	family__mencione_usuario_valido_forneca: "> {emoji:erro} Mencione um usuário válido ou forneça um ID válido.",
	family__membro_nao_encontrado_servidor: "> {emoji:erro} Membro não encontrado no servidor.",
	family__voce_nao_pode_adicionar: "> {emoji:erro} Você não pode adicionar bots à família.",
	family__possui_cargo: "> {emoji:warn} {target_member} já possui o cargo {cargo}.",
	family__foi_adicionado_familia: "> {emoji:certo} {target_member} foi adicionado à família!",
	family__erro_adicionar_cargo_verifique: "> {emoji:erro} Erro ao adicionar o cargo, verifique se o bot tem permissão para adicionar cargos.",
	family__nao_possui_cargo: "> {emoji:warn} {target_member} não possui o cargo {cargo}.",
	family__voce_nao_pode_remover: "> {emoji:erro} Você não pode remover o cargo do dono da família.",
	family__foi_removido_familia: "> {emoji:certo} {target_member} foi removido da família!",
	family__erro_remover_cargo_verifique: "> {emoji:erro} Erro ao remover o cargo, verifique se o bot tem permissão para remover cargos.",
	family__categoria_configurada_para_calls: "> {emoji:erro} A categoria configurada para as calls não foi encontrada. Peça para um administrador atualizar a configuração.",
	family__gerenciar_familia: "## Gerenciar familia - {nome_familia}",
	family__gerenciar_call: "### {emoji:call} Gerenciar Call",
	family__canal_limite_usuarios_status: "-# {emoji:call} Canal: <#{call_id}>\n-# {emoji:users} Limite: {limite} usuários\n-# {emoji:info} Status: {status_call}",
	family__gerenciar_cargo: "### {emoji:flag} Gerenciar Cargo",
	family__cargo_cor_membros: "-# {emoji:flag} Cargo: <@&{cargo_id}>\n-# {emoji:cor} Cor: {hex_color}\n-# {emoji:family} Membros: {members_size}",
	family__nome_alterado_para: "> {emoji:certo} Nome alterado para **{nome}**!",
	family__limite_deve_ser_entre: "> {emoji:erro} Limite deve ser entre 1 e 99.",
	family__limite_alterado_para_usuarios: "> {emoji:certo} Limite alterado para **{limite} usuários**!",
	family__canal_nao_encontrado: "> {emoji:erro} Canal não encontrado.",
	family__status_alterado_para: "> {emoji:certo} Status alterado para: **{status}**!",
	family__status_removido: "> {emoji:certo} Status removido!",
	family__erro_alterar_status: "> {emoji:erro} Erro ao alterar status.",
	family__nome_cargo_alterado_para: "> {emoji:certo} Nome do cargo alterado para **{nome}**!",
	family__voce_esta_alterando_emoji: "> {emoji:warn} Você já está alterando o emoji. Aguarde a operação anterior.",
	family__envie_emoji_personalizado_servidor: "> {emoji:info} Envie o emoji personalizado do servidor.\n\n> **Use apenas emojis do servidor!**\n\n> {emoji:warn} Digite `cancelar` para cancelar.\n\n-# 60 segundos para responder",
	family__operacao_cancelada: "> {emoji:erro} Operação cancelada.",
	family__emoji_invalido_nao_encontrado: "> {emoji:erro} Emoji inválido ou não encontrado.",
	family__cargo_nao_encontrado: "> {emoji:erro} Cargo não encontrado.",
	family__emoji_alterado: "> {emoji:certo} Emoji alterado!",
	family__servidor_precisa_mais_boosts: "> {emoji:warn} Servidor precisa de mais boosts (Nível 2+).",
	family__erro: "> {emoji:erro} Erro: {message}",
	family__formato_invalido_use_ff5733: "> {emoji:erro} Formato inválido. Use #FF5733",
	family__cor_alterada_para: "> {emoji:certo} Cor alterada para **{cor}**!",
	family__call_criada: "> {emoji:certo} Call criada! <#{call_channel_id}>",
	family__sem_permissao_para_gerenciar: "> {emoji:erro} Sem permissão para gerenciar cargos.",
	family__cargo_criado: "> {emoji:certo} Cargo criado! <@&{role_id}>",
	family__voce_esta_gerenciando_sub: "> {emoji:warn} Você já está gerenciando sub-donos.",
	family__club_sub_donos_atuais: "## Club - {author_username}\n\n{emoji:coroa} **Sub-donos atuais:**\n{sub_donos_texto}\n\n{emoji:info} **Informações**\n{emoji:users} Sub-donos: {sub_donos_length}/5",
	family__voce_esta_adicionando_sub: "> {emoji:warn} Você já está adicionando um sub-dono.",
	family__limite_maximo_sub_donos: "> {emoji:erro} Limite máximo de 5 sub-donos atingido.",
	family__usuario_nao_encontrado_servidor: "> {emoji:erro} Usuário não encontrado no servidor.",
	family__formato_invalido_use_mencao: "> {emoji:erro} Formato inválido. Use menção ou ID.",
	family__voce_nao_pode_adicionar_2: "> {emoji:erro} Você não pode adicionar bots.",
	family__voce_nao_pode_adicionar_3: "> {emoji:erro} Você não pode se adicionar.",
	family__sub_dono: "> {emoji:erro} **{target_user_username}** já é sub-dono.",
	family__foi_adicionado_como_sub: "> {emoji:certo} **{target_user_username}** foi adicionado como sub-dono!",
	family__tempo_esgotado: "> {emoji:erro} Tempo esgotado.",
	family__voce_esta_removendo_sub: "> {emoji:warn} Você já está removendo um sub-dono.",
	family__nao_sub_donos_para: "> {emoji:erro} Não há sub-donos para remover.",
	family__remover_sub_dono_selecione: "## {emoji:trash} Remover Sub-Dono\n\nSelecione o sub-dono para remover:",
	family__foi_removido_dos_sub: "> {emoji:certo} **{user_name}** foi removido dos sub-donos!",
	family__crie_cargo_primeiro: "> {emoji:erro} Crie um cargo primeiro.",
	family__club: "## Club - {nome}\n\n{texto}",
	family__nome_familia_alterado_para: "> {emoji:certo} Nome da família alterado para **{nome_familia}**!",
	family__erro_carregar_painel: "> {emoji:erro} Erro ao carregar painel.",
});

const {
	PermissionFlagsBits,
	MessageFlags,
	StringSelectMenuBuilder,
	StringSelectMenuOptionBuilder,
	ActionRowBuilder,
	TextDisplayBuilder,
	ThumbnailBuilder,
	SectionBuilder,
	SeparatorBuilder,
	SeparatorSpacingSize,
	ButtonBuilder,
	ButtonStyle,
	ContainerBuilder,
	ComponentType,
	ModalBuilder,
	TextInputBuilder,
	TextInputStyle,
	parseEmoji,
	UserSelectMenuBuilder,
} = require("discord.js");
const corDefault = 0xffffff;
const convertHexToNumber = (hexString) => {
	if (!hexString) return corDefault;
	const cleanHex = hexString.replace("#", "");
	return parseInt(cleanHex, 16);
};
const cacheManager = require("../../../utils/cache");
const pegarCorEmbed = async (client) => {
	return await cacheManager.getEmbedColor();
};
const activeUserSessions = new Map();
let cachedCorEmbed = null;
let cacheCorTimestamp = 0;
const CACHE_COR_TTL = 5 * 60 * 1000;
async function getCachedCorEmbed(client) {
	const now = Date.now();
	if (cachedCorEmbed && now - cacheCorTimestamp < CACHE_COR_TTL) {
		return cachedCorEmbed;
	}
	cachedCorEmbed = await pegarCorEmbed(client);
	cacheCorTimestamp = now;
	return cachedCorEmbed;
}
function criarContainerMensagem(corHex, conteudo, opcoes = {}) {
	const container = new ContainerBuilder()
		.setAccentColor(convertHexToNumber(corHex))
		.addTextDisplayComponents((textDisplay) =>
			textDisplay.setContent(conteudo)
		);
	return container;
}
const cacheFamilia = new Map();
const CACHE_FAMILIA_TTL = 2 * 60 * 1000;
async function getCachedFamilia(client, userId, forceRefresh = false) {
	const cacheKey = userId;
	const cached = cacheFamilia.get(cacheKey);
	if (
		!forceRefresh &&
		cached &&
		Date.now() - cached.timestamp < CACHE_FAMILIA_TTL
	) {
		return cached.data;
	}
	const familia = await client.database.familia.findOne({ ownerID: userId });
	if (familia) {
		cacheFamilia.set(cacheKey, {
			data: familia,
			timestamp: Date.now(),
		});
	}
	return familia;
}
function invalidarCacheFamilia(userId) {
	cacheFamilia.delete(userId);
}
module.exports = {
	name: "f",
	aliases: ["fam", "family", "familia"],
	description: "Sistema de gerenciamento da sua família",
	userPermissions: [],
	botPermissions: [],
	category: "Familia",
	cooldown: 3,
	dev: false,
	run: async (client, message, args, prefix, devs) => {
		try {
			if (activeUserSessions.has(message.author.id)) {
				const sessaoAnterior = activeUserSessions.get(message.author.id);
				if (sessaoAnterior) {
					if (sessaoAnterior.cleanup) {
						sessaoAnterior.cleanup();
					}
					if (sessaoAnterior.messageId) {
						try {
							const mensagemAnterior = await message.channel.messages.fetch(
								sessaoAnterior.messageId
							);
							if (mensagemAnterior) {
								await mensagemAnterior.delete();
							}
						} catch (error) {
							modo_verbose &&
								console.error(
									verbose(
										"FAMILIA",
										`Erro ao deletar mensagem anterior: ${error.message}`
									)
								);
						}
					}
				}
			}
			const familia = await client.database.familia.findOne({
				ownerID: message.author.id,
			});
			if (!familia) {
				const container = new ContainerBuilder()
					.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
					.addTextDisplayComponents((textDisplay) =>
						textDisplay.setContent(
							textoBot("family__voce_nao_possui_uma", { prefix, author_username: message.author.username })
						)
					);
				return message.reply({
					components: [container],
					flags: MessageFlags.IsComponentsV2,
				});
			}
			const subcomando = args[0]?.toLowerCase();
			if (subcomando === "add" || subcomando === "rem") {
				if (!familia.cargo?.id) {
					const container = new ContainerBuilder()
						.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(
								textoBot("family__voce_precisa_criar_cargo", { prefix })
							)
						);
					return message.reply({
						components: [container],
						flags: MessageFlags.IsComponentsV2,
					});
				}
				const cargo = message.guild.roles.cache.get(familia.cargo.id);
				if (!cargo) {
					const container = new ContainerBuilder()
						.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(
								textoBot("family__cargo_familia_nao_foi", { prefix })
							)
						);
					return message.reply({
						components: [container],
						flags: MessageFlags.IsComponentsV2,
					});
				}
				const subDonos = familia.subOwners || [];
				const temPermissao =
					message.author.id === familia.ownerID ||
					subDonos.includes(message.author.id);
				if (!temPermissao) {
					const container = new ContainerBuilder()
						.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(
								textoBot("family__apenas_dono_sub_donos")
							)
						);
					return message.reply({
						components: [container],
						flags: MessageFlags.IsComponentsV2,
					});
				}
				if (!args[1]) {
					const container = new ContainerBuilder()
						.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(
								textoBot("family__mencione_usuario_forneca_uso", { prefix, subcomando })
							)
						);
					return message.reply({
						components: [container],
						flags: MessageFlags.IsComponentsV2,
					});
				}
				const userId =
					args[1].match(/^<@!?(\d+)>$/)?.[1] ||
					(/^\d{17,19}$/.test(args[1]) ? args[1] : null);
				if (!userId) {
					const container = new ContainerBuilder()
						.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(
								textoBot("family__mencione_usuario_valido_forneca")
							)
						);
					return message.reply({
						components: [container],
						flags: MessageFlags.IsComponentsV2,
					});
				}
				const targetMember = await message.guild.members
					.fetch(userId)
					.catch(() => null);
				if (!targetMember) {
					const container = new ContainerBuilder()
						.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(
								textoBot("family__membro_nao_encontrado_servidor")
							)
						);
					return message.reply({
						components: [container],
						flags: MessageFlags.IsComponentsV2,
					});
				}
				if (targetMember.user.bot) {
					const container = new ContainerBuilder()
						.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(
								textoBot("family__voce_nao_pode_adicionar")
							)
						);
					return message.reply({
						components: [container],
						flags: MessageFlags.IsComponentsV2,
					});
				}
				if (subcomando === "add") {
					if (targetMember.roles.cache.has(cargo.id)) {
						const container = new ContainerBuilder()
							.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
							.addTextDisplayComponents((textDisplay) =>
								textDisplay.setContent(
									textoBot("family__possui_cargo", { target_member: targetMember, cargo })
								)
							);
						return message.reply({
							components: [container],
							flags: MessageFlags.IsComponentsV2,
						});
					}
					try {
						await targetMember.roles.add(
							cargo.id,
							`Adicionado à família por ${message.author.tag}`
						);
						const container = new ContainerBuilder()
							.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
							.addTextDisplayComponents((textDisplay) =>
								textDisplay.setContent(
									textoBot("family__foi_adicionado_familia", { target_member: targetMember })
								)
							);
						return message.reply({
							components: [container],
							flags: MessageFlags.IsComponentsV2,
							allowedMentions: {
								parse: [],
							},
						});
					} catch (error) {
						console.error("[FAMILIA ADD] Erro ao adicionar cargo:", error);
						const container = new ContainerBuilder()
							.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
							.addTextDisplayComponents((textDisplay) =>
								textDisplay.setContent(
									textoBot("family__erro_adicionar_cargo_verifique")
								)
							);
						return message.reply({
							components: [container],
							flags: MessageFlags.IsComponentsV2,
						});
					}
				}
				if (subcomando === "rem") {
					if (!targetMember.roles.cache.has(cargo.id)) {
						const container = new ContainerBuilder()
							.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
							.addTextDisplayComponents((textDisplay) =>
								textDisplay.setContent(
									textoBot("family__nao_possui_cargo", { target_member: targetMember, cargo })
								)
							);
						return message.reply({
							components: [container],
							flags: MessageFlags.IsComponentsV2,
						});
					}
					if (targetMember.id === familia.ownerID) {
						const container = new ContainerBuilder()
							.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
							.addTextDisplayComponents((textDisplay) =>
								textDisplay.setContent(
									textoBot("family__voce_nao_pode_remover")
								)
							);
						return message.reply({
							components: [container],
							flags: MessageFlags.IsComponentsV2,
						});
					}
					try {
						await targetMember.roles.remove(
							cargo.id,
							`Removido da família por ${message.author.tag}`
						);
						const container = new ContainerBuilder()
							.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
							.addTextDisplayComponents((textDisplay) =>
								textDisplay.setContent(
									textoBot("family__foi_removido_familia", { target_member: targetMember })
								)
							);
						return message.reply({
							components: [container],
							flags: MessageFlags.IsComponentsV2,
							allowedMentions: {
								parse: [],
							},
						});
					} catch (error) {
						console.error("[FAMILIA REM] Erro ao remover cargo:", error);
						const container = new ContainerBuilder()
							.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
							.addTextDisplayComponents((textDisplay) =>
								textDisplay.setContent(
									textoBot("family__erro_remover_cargo_verifique")
								)
							);
						return message.reply({
							components: [container],
							flags: MessageFlags.IsComponentsV2,
						});
					}
				}
			}
			const config = await client.database.familiaconfig.obterConfig(
				message.guild.id
			);
			modo_verbose &&
				console.log(
					verbose("FAMILIA", `Configuração obtida: ${JSON.stringify(config)}`)
				);
			if (
				!config.categoriaCall ||
				(config.categoriaCall &&
					!message.guild.channels.cache.get(config.categoriaCall))
			) {
				const container = new ContainerBuilder()
					.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
					.addTextDisplayComponents((textDisplay) =>
						textDisplay.setContent(
							textoBot("family__categoria_configurada_para_calls")
						)
					);
				return message.reply({
					components: [container],
					flags: MessageFlags.IsComponentsV2,
				});
			}
			const buildPanel = async (familiaData) => {
				const nomeFamilia = familiaData.nome || message.author.username;
				let temCall =
					familiaData.call?.id &&
					message.guild.channels.cache.get(familiaData.call.id);
				if (
					familiaData.call?.id &&
					!message.guild.channels.cache.get(familiaData.call.id)
				) {
					await client.database.familia.updateOne(
						{ ownerID: message.author.id },
						{ $unset: { call: "" } }
					);
					temCall = false;
				}
				const temCargo = familiaData.cargo?.id;
				let containerBuilder = new ContainerBuilder()
					.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
					.addSectionComponents(
						new SectionBuilder()
							.setThumbnailAccessory(
								new ThumbnailBuilder().setURL(
									message.guild.iconURL({ dynamic: true })
								)
							)
							.addTextDisplayComponents(
								new TextDisplayBuilder().setContent(
									textoBot("family__gerenciar_familia", { nome_familia: nomeFamilia })
								),
								new TextDisplayBuilder().setContent(
									"> Utilize os botões e menus abaixo pra gerenciar sua familia."
								),
								new TextDisplayBuilder().setContent(
									textoBot("family__gerenciar_call")
								)
							)
					);
				if (temCall) {
					let statusCall = "`Nenhum status definido`";
					try {
						const response = await fetch(
							`https://discord.com/api/v10/channels/${familiaData.call.id}`,
							{
								headers: {
									Authorization: `Bot ${client.token}`,
									"Content-Type": "application/json",
								},
							}
						);
						if (response.ok) {
							const channelData = await response.json();
							statusCall =
								channelData.voice_status || "`Nenhum status definido`";
						}
					} catch (error) {
						modo_verbose &&
							console.error(
								verbose(
									"FAMILIA",
									`Erro ao buscar status da call: ${error.message}`
								)
							);
					}
					containerBuilder = containerBuilder.addTextDisplayComponents(
						new TextDisplayBuilder().setContent(
							textoBot("family__canal_limite_usuarios_status", { call_id: familiaData.call.id, limite: familiaData.call.limite || "`Não definido`", status_call: statusCall })
						)
					);
				}
				containerBuilder = containerBuilder.addActionRowComponents(
					new ActionRowBuilder().addComponents(
						temCall
							? new StringSelectMenuBuilder()
									.setCustomId("call_menu")
									.setPlaceholder("Gerencie a call da sua familia")
									.addOptions(
										new StringSelectMenuOptionBuilder()
											.setLabel("Alterar nome da call")
											.setValue("call_nome")
											.setEmoji(`${emoji("edit")}`),
										new StringSelectMenuOptionBuilder()
											.setLabel("Alterar limite")
											.setValue("call_limite")
											.setEmoji(`${emoji("users")}`),
										new StringSelectMenuOptionBuilder()
											.setLabel("Alterar status")
											.setValue("call_status")
											.setEmoji(`${emoji("info")}`)
									)
							: new ButtonBuilder()
									.setStyle(ButtonStyle.Secondary)
									.setLabel("Criar Call")
									.setCustomId("criar_call")
									.setEmoji(`${emoji("add")}`)
					)
				);
				containerBuilder = containerBuilder
					.addSeparatorComponents(
						new SeparatorBuilder()
							.setSpacing(SeparatorSpacingSize.Large)
							.setDivider(true)
					)
					.addTextDisplayComponents(
						new TextDisplayBuilder().setContent(
							textoBot("family__gerenciar_cargo")
						)
					);
				if (temCargo) {
					const cargo = message.guild.roles.cache.get(familiaData.cargo.id);
					containerBuilder = containerBuilder.addTextDisplayComponents(
						new TextDisplayBuilder().setContent(
							textoBot("family__cargo_cor_membros", { cargo_id: familiaData.cargo.id, hex_color: cargo?.hexColor || "`Não definida`", members_size: cargo?.members.size || 0 })
						)
					);
				}
				containerBuilder = containerBuilder.addActionRowComponents(
					new ActionRowBuilder().addComponents(
						temCargo
							? new StringSelectMenuBuilder()
									.setCustomId("cargo_menu")
									.setPlaceholder("Gerencie o cargo da sua familia")
									.addOptions(
										new StringSelectMenuOptionBuilder()
											.setLabel("Alterar nome")
											.setValue("cargo_nome")
											.setEmoji(`${emoji("edit")}`),
										new StringSelectMenuOptionBuilder()
											.setLabel("Alterar emoji")
											.setValue("cargo_emoji")
											.setEmoji(`${emoji("gallery")}`),
										new StringSelectMenuOptionBuilder()
											.setLabel("Alterar cor")
											.setValue("cargo_cor")
											.setEmoji(`${emoji("cor")}`)
									)
							: new ButtonBuilder()
									.setStyle(ButtonStyle.Secondary)
									.setLabel("Criar Cargo")
									.setCustomId("criar_cargo")
									.setEmoji(`${emoji("add")}`)
					)
				);
				return containerBuilder
					.addSeparatorComponents(
						new SeparatorBuilder()
							.setSpacing(SeparatorSpacingSize.Large)
							.setDivider(true)
					)
					.addTextDisplayComponents(
						new TextDisplayBuilder().setContent("### Outros")
					)
					.addActionRowComponents(
						new ActionRowBuilder().addComponents(
							new ButtonBuilder()
								.setStyle(ButtonStyle.Secondary)
								.setLabel("Gerenciar Sub-Donos")
								.setCustomId("subdono_menu")
								.setEmoji(`${emoji("coroa")}`),
							new ButtonBuilder()
								.setStyle(ButtonStyle.Secondary)
								.setLabel("Membros")
								.setCustomId("listar_membros")
								.setEmoji(`${emoji("family")}`),
							new ButtonBuilder()
								.setStyle(ButtonStyle.Secondary)
								.setLabel("Alterar Nome da Família")
								.setCustomId("alterar_nome_familia")
								.setEmoji(`${emoji("edit")}`)
						)
					);
			};
			const reply = await message.reply({
				components: [await buildPanel(familia)],
				flags: MessageFlags.IsComponentsV2,
				allowedMentions: {
					parse: [],
				},
			});
			const userId = message.author.id;
			const activeCollectors = [];
			const collectorLocks = new Set();
			const limparTudo = () => {
				activeCollectors.forEach((collector) => {
					if (!collector.ended) {
						collector.stop("cleanup");
					}
				});
				activeCollectors.length = 0;
				collectorLocks.clear();
				activeUserSessions.delete(userId);
				modo_verbose &&
					console.log(
						verbose("FAMILIA", `Sessão limpa para usuário ${userId}`)
					);
			};
			const limparCollectors = () => {
				activeCollectors.forEach((collector) => {
					if (!collector.ended) {
						collector.stop("cleanup");
					}
				});
				activeCollectors.length = 0;
				collectorLocks.clear();
			};
			activeUserSessions.set(userId, {
				cleanup: limparTudo,
				messageId: reply.id,
			});
			const atualizarPainel = async () => {
				try {
					const familiaAtualizada = await getCachedFamilia(
						client,
						message.author.id,
						true
					);
					limparCollectors();
					await reply.edit({
						components: [await buildPanel(familiaAtualizada)],
						flags: MessageFlags.IsComponentsV2,
						allowedMentions: {
							parse: [],
						},
					});
					criarCollectors();
				} catch (error) {
					modo_verbose &&
						console.error(
							verbose("FAMILIA", `Erro ao atualizar painel: ${error.message}`)
						);
				}
			};
			const callHandlers = {
				call_nome: async (interaction) => {
					const modal = new ModalBuilder()
						.setCustomId("modal_call_nome")
						.setTitle("Alterar Nome da Call")
						.addComponents(
							new ActionRowBuilder().addComponents(
								new TextInputBuilder()
									.setCustomId("nome")
									.setLabel("Novo Nome da Call")
									.setStyle(TextInputStyle.Short)
									.setPlaceholder("Ex: Meu grupo call")
									.setRequired(true)
									.setMaxLength(50)
							)
						);
					await interaction.showModal(modal);
					interaction
						.awaitModalSubmit({ time: 300000 })
						.then(async (submit) => {
							const nome = submit.fields.getTextInputValue("nome");
							const fam = await client.database.familia.findOne({
								ownerID: message.author.id,
							});
							if (fam.call?.id) {
								const canal = message.guild.channels.cache.get(fam.call.id);
								if (canal) await canal.setName(nome);
							}
							const container = new ContainerBuilder()
								.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(
										textoBot("family__nome_alterado_para", { nome })
									)
								);
							await submit.reply({
								components: [container],
								flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
							});
							await atualizarPainel();
						})
						.catch((error) => {
							if (error.code !== "InteractionCollectorError") {
								modo_verbose &&
									console.error(
										verbose("FAMILIA", `Erro no modal: ${error.message}`)
									);
							}
						});
				},
				call_limite: async (interaction) => {
					const modal = new ModalBuilder()
						.setCustomId("modal_call_limite")
						.setTitle("Alterar Limite da Call")
						.addComponents(
							new ActionRowBuilder().addComponents(
								new TextInputBuilder()
									.setCustomId("limite")
									.setLabel("Novo Limite (1-99)")
									.setStyle(TextInputStyle.Short)
									.setPlaceholder("Ex: 15")
									.setRequired(true)
									.setMaxLength(2)
							)
						);
					await interaction.showModal(modal);
					interaction
						.awaitModalSubmit({ time: 300000 })
						.then(async (submit) => {
							const limite = parseInt(
								submit.fields.getTextInputValue("limite")
							);
							if (isNaN(limite) || limite < 1 || limite > 99) {
								const container = new ContainerBuilder()
									.setAccentColor(
										convertHexToNumber(await pegarCorEmbed(client))
									)
									.addTextDisplayComponents((textDisplay) =>
										textDisplay.setContent(
											textoBot("family__limite_deve_ser_entre")
										)
									);
								return submit.reply({
									components: [container],
									flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
								});
							}
							const fam = await client.database.familia.findOne({
								ownerID: message.author.id,
							});
							if (fam.call?.id) {
								const canal = message.guild.channels.cache.get(fam.call.id);
								if (canal) await canal.setUserLimit(limite);
								await client.database.familia.updateOne(
									{ ownerID: message.author.id },
									{ $set: { "call.limite": limite } }
								);
							}
							const container = new ContainerBuilder()
								.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(
										textoBot("family__limite_alterado_para_usuarios", { limite })
									)
								);
							await submit.reply({
								components: [container],
								flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
							});
							await atualizarPainel();
						})
						.catch((error) => {
							if (error.code !== "InteractionCollectorError") {
								modo_verbose &&
									console.error(
										verbose("FAMILIA", `Erro no modal: ${error.message}`)
									);
							}
						});
				},
				call_status: async (interaction) => {
					const fam = await client.database.familia.findOne({
						ownerID: message.author.id,
					});
					if (!fam.call?.id) {
						const container = new ContainerBuilder()
							.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
							.addTextDisplayComponents((textDisplay) =>
								textDisplay.setContent(
									textoBot("family__canal_nao_encontrado")
								)
							);
						return interaction.reply({
							components: [container],
							flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
						});
					}
					let statusAtual = "";
					try {
						const response = await fetch(
							`https://discord.com/api/v10/channels/${fam.call.id}`,
							{
								headers: {
									Authorization: `Bot ${client.token}`,
									"Content-Type": "application/json",
								},
							}
						);
						if (response.ok) {
							const data = await response.json();
							statusAtual = data.voice_status || "";
						}
					} catch (error) {
						modo_verbose &&
							console.error(
								verbose("FAMILIA", `Erro ao buscar status: ${error.message}`)
							);
					}
					const modal = new ModalBuilder()
						.setCustomId("modal_call_status")
						.setTitle("Alterar Status da Call")
						.addComponents(
							new ActionRowBuilder().addComponents(
								new TextInputBuilder()
									.setCustomId("status")
									.setLabel("Status do Canal")
									.setStyle(TextInputStyle.Short)
									.setPlaceholder("Ex: 🎮 Jogando juntos")
									.setRequired(false)
									.setMaxLength(500)
									.setValue(statusAtual)
							)
						);
					await interaction.showModal(modal);
					interaction
						.awaitModalSubmit({ time: 300000 })
						.then(async (submit) => {
							const status = submit.fields.getTextInputValue("status").trim();
							const response = await fetch(
								`https://discord.com/api/v10/channels/${fam.call.id}/voice-status`,
								{
									method: "PUT",
									headers: {
										Authorization: `Bot ${client.token}`,
										"Content-Type": "application/json",
									},
									body: JSON.stringify({ status: status || null }),
								}
							);
							if (response.ok) {
								await client.database.familia.updateOne(
									{ ownerID: message.author.id },
									{ $set: { "call.status": status || null } }
								);
								const container = new ContainerBuilder()
									.setAccentColor(
										convertHexToNumber(await pegarCorEmbed(client))
									)
									.addTextDisplayComponents((textDisplay) =>
										textDisplay.setContent(
											status
												? textoBot("family__status_alterado_para", { status })
												: textoBot("family__status_removido")
										)
									);
								await submit.reply({
									components: [container],
									flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
								});
							} else {
								const container = new ContainerBuilder()
									.setAccentColor(
										convertHexToNumber(await pegarCorEmbed(client))
									)
									.addTextDisplayComponents((textDisplay) =>
										textDisplay.setContent(
											textoBot("family__erro_alterar_status")
										)
									);
								await submit.reply({
									components: [container],
									flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
								});
							}
							await atualizarPainel();
						})
						.catch((error) => {
							if (error.code !== "InteractionCollectorError") {
								modo_verbose &&
									console.error(
										verbose("FAMILIA", `Erro no modal: ${error.message}`)
									);
							}
						});
				},
			};
			const cargoHandlers = {
				cargo_nome: async (interaction) => {
					const modal = new ModalBuilder()
						.setCustomId("modal_cargo_nome")
						.setTitle("Alterar Nome do Cargo")
						.addComponents(
							new ActionRowBuilder().addComponents(
								new TextInputBuilder()
									.setCustomId("nome")
									.setLabel("Novo Nome do Cargo")
									.setStyle(TextInputStyle.Short)
									.setPlaceholder("Ex: Meu grupo")
									.setRequired(true)
									.setMaxLength(30)
							)
						);
					await interaction.showModal(modal);
					interaction
						.awaitModalSubmit({ time: 300000 })
						.then(async (submit) => {
							const nome = submit.fields.getTextInputValue("nome");
							const fam = await client.database.familia.findOne({
								ownerID: message.author.id,
							});
							if (fam.cargo?.id) {
								const cargo = message.guild.roles.cache.get(fam.cargo.id);
								if (cargo) await cargo.setName(nome);
							}
							const container = new ContainerBuilder()
								.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(
										textoBot("family__nome_cargo_alterado_para", { nome })
									)
								);
							await submit.reply({
								components: [container],
								flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
							});
							await atualizarPainel();
						})
						.catch((error) => {
							if (error.code !== "InteractionCollectorError") {
								modo_verbose &&
									console.error(
										verbose("FAMILIA", `Erro no modal: ${error.message}`)
									);
							}
						});
				},
				cargo_emoji: async (interaction) => {
					if (collectorLocks.has("cargo_emoji")) {
						const container = new ContainerBuilder()
							.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
							.addTextDisplayComponents((textDisplay) =>
								textDisplay.setContent(
									textoBot("family__voce_esta_alterando_emoji")
								)
							);
						return interaction.reply({
							components: [container],
							flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
						});
					}
					collectorLocks.add("cargo_emoji");
					const container = new ContainerBuilder()
						.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
						.addTextDisplayComponents((textDisplay) =>
							textDisplay.setContent(
								textoBot("family__envie_emoji_personalizado_servidor")
							)
						);
					await interaction.reply({
						components: [container],
						flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
					});
					const collector = message.channel.createMessageCollector({
						filter: (m) => m.author.id === message.author.id,
						time: 60000,
						max: 1,
					});
					activeCollectors.push(collector);
					collector.on("end", () => {
						collectorLocks.delete("cargo_emoji");
					});
					collector.on("collect", async (msg) => {
						try {
							await msg.delete();
						} catch {}
						if (msg.content.toLowerCase() === "cancelar") {
							const container = new ContainerBuilder()
								.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(
										textoBot("family__operacao_cancelada")
									)
								);
							return interaction.followUp({
								components: [container],
								flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
							});
						}
						const emojiParsed = parseEmoji(msg.content);
						if (
							!emojiParsed?.id ||
							!message.guild.emojis.cache.get(emojiParsed.id)
						) {
							const container = new ContainerBuilder()
								.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(
										textoBot("family__emoji_invalido_nao_encontrado")
									)
								);
							return interaction.followUp({
								components: [container],
								flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
							});
						}
						const fam = await client.database.familia.findOne({
							ownerID: message.author.id,
						});
						if (!fam.cargo?.id) {
							const container = new ContainerBuilder()
								.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(
										textoBot("family__cargo_nao_encontrado")
									)
								);
							return interaction.followUp({
								components: [container],
								flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
							});
						}
						const cargo = message.guild.roles.cache.get(fam.cargo.id);
						const guildEmoji = message.guild.emojis.cache.get(emojiParsed.id);
						const url = `https://cdn.discordapp.com/emojis/${emojiParsed.id}.${guildEmoji.animated ? "gif" : "png"}?quality=lossless`;
						try {
							await cargo.setIcon(url);
							const container = new ContainerBuilder()
								.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(textoBot("family__emoji_alterado"))
								);
							await interaction.followUp({
								components: [container],
								flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
							});
							await atualizarPainel();
						} catch (error) {
							const msg =
								error.code === 50101
									? textoBot("family__servidor_precisa_mais_boosts")
									: textoBot("family__erro", { message: error.message });
							const container = new ContainerBuilder()
								.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(msg)
								);
							await interaction.followUp({
								components: [container],
								flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
							});
						}
					});
					collector.on("end", (collected) => {
						if (!collected.size) {
						}
					});
				},
				cargo_cor: async (interaction) => {
					const modal = new ModalBuilder()
						.setCustomId("modal_cargo_cor")
						.setTitle("Alterar Cor do Cargo")
						.addComponents(
							new ActionRowBuilder().addComponents(
								new TextInputBuilder()
									.setCustomId("cor")
									.setLabel("Nova Cor (HEX)")
									.setStyle(TextInputStyle.Short)
									.setPlaceholder("Ex: #FF5733")
									.setRequired(true)
									.setMaxLength(7)
							)
						);
					await interaction.showModal(modal);
					interaction
						.awaitModalSubmit({ time: 300000 })
						.then(async (submit) => {
							const cor = submit.fields.getTextInputValue("cor");
							if (!/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(cor)) {
								const container = new ContainerBuilder()
									.setAccentColor(
										convertHexToNumber(await pegarCorEmbed(client))
									)
									.addTextDisplayComponents((textDisplay) =>
										textDisplay.setContent(
											textoBot("family__formato_invalido_use_ff5733")
										)
									);
								return submit.reply({
									components: [container],
									flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
								});
							}
							const fam = await client.database.familia.findOne({
								ownerID: message.author.id,
							});
							if (fam.cargo?.id) {
								const cargo = message.guild.roles.cache.get(fam.cargo.id);
								if (cargo) await cargo.setColor(cor);
							}
							const container = new ContainerBuilder()
								.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(
										textoBot("family__cor_alterada_para", { cor })
									)
								);
							await submit.reply({
								components: [container],
								flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
							});
							await atualizarPainel();
						})
						.catch((error) => {
							if (error.code !== "InteractionCollectorError") {
								modo_verbose &&
									console.error(
										verbose("FAMILIA", `Erro no modal: ${error.message}`)
									);
							}
						});
				},
			};
			const criarCollectors = () => {
				const buttonCollector = reply.createMessageComponentCollector({
					componentType: ComponentType.Button,
					time: 300000,
					filter: (i) => i.user.id === message.author.id,
				});
				const selectCollector = reply.createMessageComponentCollector({
					filter: (i) =>
						i.user.id === message.author.id &&
						(i.isStringSelectMenu() || i.isUserSelectMenu()),
					time: 300000,
				});
				activeCollectors.push(buttonCollector, selectCollector);
				buttonCollector.on("end", (collected, reason) => {
					if (reason === "time") {
						modo_verbose &&
							console.log(verbose("FAMILIA", "Button collector expirado"));
						limparTudo();
					}
				});
				selectCollector.on("end", (collected, reason) => {
					if (reason === "time") {
						modo_verbose &&
							console.log(verbose("FAMILIA", "Select collector expirado"));
						limparTudo();
					}
				});
				selectCollector.on("collect", async (interaction) => {
					try {
						const { customId, values } = interaction;
						const value = values ? values[0] : null;
						if (customId === "call_menu" && callHandlers[value]) {
							await callHandlers[value](interaction);
						} else if (customId === "cargo_menu" && cargoHandlers[value]) {
							await cargoHandlers[value](interaction);
						}
					} catch (error) {
						modo_verbose &&
							console.error(
								verbose("FAMILIA", `Erro no select: ${error.message}`)
							);
					}
				});
				buttonCollector.on("collect", async (interaction) => {
					try {
						const { customId } = interaction;
						if (customId === "criar_call") {
							const config = await client.database.familiaconfig.obterConfig(
								message.guild.id
							);
							const categoria = config.categoriaCall
								? message.guild.channels.cache.get(config.categoriaCall)
								: null;
							const callChannel = await message.guild.channels.create({
								name: `Call Família - ${message.author.username}`,
								type: 2,
								parent: categoria?.id || null,
								userLimit: config.limiteCall || 10,
								permissionOverwrites: [
									{ id: message.guild.id, allow: ["ViewChannel", "Connect"] },
									{
										id: message.author.id,
										allow: [
											"ViewChannel",
											"Connect",
											"ManageChannels",
											"MoveMembers",
										],
									},
								],
							});
							await client.database.familia.updateOne(
								{ ownerID: message.author.id },
								{
									$set: {
										"call.id": callChannel.id,
										"call.limite": config.limiteCall || 10,
									},
								}
							);
							const container = new ContainerBuilder()
								.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(
										textoBot("family__call_criada", { call_channel_id: callChannel.id })
									)
								);
							await interaction.reply({
								components: [container],
								flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
							});
							await atualizarPainel();
						} else if (customId === "criar_cargo") {
							if (!message.guild.members.me.permissions.has("ManageRoles")) {
								const container = new ContainerBuilder()
									.setAccentColor(
										convertHexToNumber(await pegarCorEmbed(client))
									)
									.addTextDisplayComponents((textDisplay) =>
										textDisplay.setContent(
											textoBot("family__sem_permissao_para_gerenciar")
										)
									);
								return interaction.reply({
									components: [container],
									flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
								});
							}
							const config = await client.database.familiaconfig.obterConfig(
								message.guild.id
							);
							const role = await message.guild.roles.create({
								name: `Família - ${message.author.username}`,
								color: config.corCargo || "#5865f2",
								reason: `Cargo da família criado por ${message.author.tag}`,
								mentionable: true,
							});
							try {
								await message.member.roles.add(role.id);
							} catch {}
							await client.database.familia.updateOne(
								{ ownerID: message.author.id },
								{ $set: { "cargo.id": role.id } }
							);
							const container = new ContainerBuilder()
								.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(
										textoBot("family__cargo_criado", { role_id: role.id })
									)
								);
							await interaction.reply({
								components: [container],
								flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
								allowedMentions: { parse: [] },
							});
							await atualizarPainel();
						} else if (customId === "subdono_menu") {
							if (collectorLocks.has("subdono_menu")) {
								const container = new ContainerBuilder()
									.setAccentColor(
										convertHexToNumber(await pegarCorEmbed(client))
									)
									.addTextDisplayComponents((textDisplay) =>
										textDisplay.setContent(
											textoBot("family__voce_esta_gerenciando_sub")
										)
									);
								return interaction.reply({
									components: [container],
									flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
								});
							}
							collectorLocks.add("subdono_menu");
							const familiaAtual = await client.database.familia.findOne({
								ownerID: message.author.id,
							});
							const subDonos = familiaAtual.subOwners || [];
							const subDonosTexto =
								subDonos.length > 0
									? subDonos.map((id, i) => `${i + 1}. <@${id}>`).join("\n")
									: "*Nenhum sub-dono configurado*";
							const corEmbed = convertHexToNumber(await pegarCorEmbed(client));
							const container = new ContainerBuilder()
								.setAccentColor(corEmbed)
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(
										textoBot("family__club_sub_donos_atuais", { author_username: message.author.username, sub_donos_texto: subDonosTexto, sub_donos_length: subDonos.length })
									)
								)
								.addActionRowComponents(
									new ActionRowBuilder().addComponents(
										new ButtonBuilder()
											.setStyle(ButtonStyle.Secondary)
											.setLabel("Adicionar")
											.setCustomId("add_subdono")
											.setEmoji(`${emoji("add")}`),
										new ButtonBuilder()
											.setStyle(ButtonStyle.Danger)
											.setLabel("Remover")
											.setCustomId("rem_subdono")
											.setEmoji(`${emoji("rem")}`)
											.setDisabled(subDonos.length === 0)
									)
								);
							await interaction.reply({
								components: [container],
								flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
								allowedMentions: { parse: [] },
							});
							const subDonoReply = await interaction.fetchReply();
							const subDonoCollector =
								subDonoReply.createMessageComponentCollector({
									componentType: ComponentType.Button,
									filter: (i) => i.user.id === message.author.id,
									time: 300000,
								});
							activeCollectors.push(subDonoCollector);
							subDonoCollector.on("end", () => {
								collectorLocks.delete("subdono_menu");
							});
							subDonoCollector.on("collect", async (subInteraction) => {
								try {
									const { customId: subCustomId } = subInteraction;
									if (subCustomId === "add_subdono") {
										if (collectorLocks.has("add_subdono")) {
											const container = new ContainerBuilder()
												.setAccentColor(corEmbed)
												.addTextDisplayComponents((textDisplay) =>
													textDisplay.setContent(
														textoBot("family__voce_esta_adicionando_sub")
													)
												);
											return subInteraction.reply({
												components: [container],
												flags: [
													MessageFlags.Ephemeral,
													MessageFlags.IsComponentsV2,
												],
											});
										}
										collectorLocks.add("add_subdono");
										const familiaAtual = await client.database.familia.findOne({
											ownerID: message.author.id,
										});
										const subDonos = familiaAtual.subOwners || [];
										if (subDonos.length >= 5) {
											collectorLocks.delete("add_subdono");
											const container = new ContainerBuilder()
												.setAccentColor(corEmbed)
												.addTextDisplayComponents((textDisplay) =>
													textDisplay.setContent(
														textoBot("family__limite_maximo_sub_donos")
													)
												);
											return subInteraction.reply({
												components: [container],
												flags: [
													MessageFlags.Ephemeral,
													MessageFlags.IsComponentsV2,
												],
											});
										}
										const container = new ContainerBuilder()
											.setAccentColor(corEmbed)
											.addTextDisplayComponents((textDisplay) =>
												textDisplay.setContent(
													`## Club - ${message.author.username}\n\n` +
														`${emoji("texto")} **Mencione o usuário ou digite o ID:**\n\n` +
														`${emoji("texto")} **Exemplos:**\n` +
														`${emoji("texto")} \`@usuario\` ou \`123456789012345678\`\n\n` +
														`${emoji("alerta")} **Digite \`cancelar\` para cancelar.**\n\n` +
														`-# ${emoji("relogio")} **60 segundos para responder**`
												)
											);
										await subInteraction.reply({
											components: [container],
											flags: [
												MessageFlags.Ephemeral,
												MessageFlags.IsComponentsV2,
											],
										});
										const messageCollector =
											message.channel.createMessageCollector({
												filter: (m) => m.author.id === message.author.id,
												time: 60000,
												max: 1,
											});
										activeCollectors.push(messageCollector);
										messageCollector.on("end", () => {
											collectorLocks.delete("add_subdono");
										});
										messageCollector.on("collect", async (msg) => {
											try {
												await msg.delete().catch(() => {});
												if (msg.content.toLowerCase() === "cancelar") {
													const container = new ContainerBuilder()
														.setAccentColor(corEmbed)
														.addTextDisplayComponents((textDisplay) =>
															textDisplay.setContent(
																textoBot("family__operacao_cancelada")
															)
														);
													return subInteraction.followUp({
														components: [container],
														flags: [
															MessageFlags.Ephemeral,
															MessageFlags.IsComponentsV2,
														],
													});
												}
												let userId;
												let targetUser;
												if (msg.mentions.users.size > 0) {
													targetUser = msg.mentions.users.first();
													userId = targetUser.id;
												} else if (/^\d{17,19}$/.test(msg.content.trim())) {
													userId = msg.content.trim();
													try {
														targetUser =
															await message.guild.members.fetch(userId);
														targetUser = targetUser.user;
													} catch {
														const container = new ContainerBuilder()
															.setAccentColor(corEmbed)
															.addTextDisplayComponents((textDisplay) =>
																textDisplay.setContent(
																	textoBot("family__usuario_nao_encontrado_servidor")
																)
															);
														return subInteraction.followUp({
															components: [container],
															flags: [
																MessageFlags.Ephemeral,
																MessageFlags.IsComponentsV2,
															],
														});
													}
												} else {
													const container = new ContainerBuilder()
														.setAccentColor(corEmbed)
														.addTextDisplayComponents((textDisplay) =>
															textDisplay.setContent(
																textoBot("family__formato_invalido_use_mencao")
															)
														);
													return subInteraction.followUp({
														components: [container],
														flags: [
															MessageFlags.Ephemeral,
															MessageFlags.IsComponentsV2,
														],
													});
												}
												if (targetUser.bot) {
													const container = new ContainerBuilder()
														.setAccentColor(corEmbed)
														.addTextDisplayComponents((textDisplay) =>
															textDisplay.setContent(
																textoBot("family__voce_nao_pode_adicionar_2")
															)
														);
													return subInteraction.followUp({
														components: [container],
														flags: [
															MessageFlags.Ephemeral,
															MessageFlags.IsComponentsV2,
														],
													});
												}
												if (userId === message.author.id) {
													const container = new ContainerBuilder()
														.setAccentColor(corEmbed)
														.addTextDisplayComponents((textDisplay) =>
															textDisplay.setContent(
																textoBot("family__voce_nao_pode_adicionar_3")
															)
														);
													return subInteraction.followUp({
														components: [container],
														flags: [
															MessageFlags.Ephemeral,
															MessageFlags.IsComponentsV2,
														],
													});
												}
												const familiaAtualizada =
													await client.database.familia.findOne({
														ownerID: message.author.id,
													});
												const subDonosAtualizados =
													familiaAtualizada.subOwners || [];
												if (subDonosAtualizados.includes(userId)) {
													const container = new ContainerBuilder()
														.setAccentColor(corEmbed)
														.addTextDisplayComponents((textDisplay) =>
															textDisplay.setContent(
																textoBot("family__sub_dono", { target_user_username: targetUser.username })
															)
														);
													return subInteraction.followUp({
														components: [container],
														flags: [
															MessageFlags.Ephemeral,
															MessageFlags.IsComponentsV2,
														],
													});
												}
												subDonosAtualizados.push(userId);
												await client.database.familia.updateOne(
													{ ownerID: message.author.id },
													{ $set: { subOwners: subDonosAtualizados } }
												);
												const container = new ContainerBuilder()
													.setAccentColor(corEmbed)
													.addTextDisplayComponents((textDisplay) =>
														textDisplay.setContent(
															textoBot("family__foi_adicionado_como_sub", { target_user_username: targetUser.username })
														)
													);
												await subInteraction.followUp({
													components: [container],
													flags: [
														MessageFlags.Ephemeral,
														MessageFlags.IsComponentsV2,
													],
												});
												await atualizarPainel();
											} catch (error) {
												modo_verbose &&
													console.error(
														verbose(
															"FAMILIA",
															`Erro ao processar: ${error.message}`
														)
													);
											}
										});
										messageCollector.on("end", (collected) => {
											if (!collected.size) {
												const container = new ContainerBuilder()
													.setAccentColor(corEmbed)
													.addTextDisplayComponents((textDisplay) =>
														textDisplay.setContent(
															textoBot("family__tempo_esgotado")
														)
													);
												subInteraction
													.followUp({
														components: [container],
														flags: [
															MessageFlags.Ephemeral,
															MessageFlags.IsComponentsV2,
														],
													})
													.catch(() => {});
											}
										});
									} else if (subCustomId === "rem_subdono") {
										if (collectorLocks.has("rem_subdono")) {
											const container = new ContainerBuilder()
												.setAccentColor(corEmbed)
												.addTextDisplayComponents((textDisplay) =>
													textDisplay.setContent(
														textoBot("family__voce_esta_removendo_sub")
													)
												);
											return subInteraction.reply({
												components: [container],
												flags: [
													MessageFlags.Ephemeral,
													MessageFlags.IsComponentsV2,
												],
											});
										}
										collectorLocks.add("rem_subdono");
										const familiaAtual = await client.database.familia.findOne({
											ownerID: message.author.id,
										});
										const subDonos = familiaAtual.subOwners || [];
										if (subDonos.length === 0) {
											collectorLocks.delete("rem_subdono");
											const container = new ContainerBuilder()
												.setAccentColor(corEmbed)
												.addTextDisplayComponents((textDisplay) =>
													textDisplay.setContent(
														textoBot("family__nao_sub_donos_para")
													)
												);
											return subInteraction.reply({
												components: [container],
												flags: [
													MessageFlags.Ephemeral,
													MessageFlags.IsComponentsV2,
												],
											});
										}
										const options = [];
										for (const userId of subDonos) {
											try {
												const user = await message.guild.members.fetch(userId);
												options.push(
													new StringSelectMenuOptionBuilder()
														.setLabel(user.user.username)
														.setValue(userId)
														.setDescription(`Remover ${user.user.username}`)
												);
											} catch {
												options.push(
													new StringSelectMenuOptionBuilder()
														.setLabel(`Usuário ${userId}`)
														.setValue(userId)
														.setDescription("Usuário não encontrado")
												);
											}
										}
										const container = new ContainerBuilder()
											.setAccentColor(corEmbed)
											.addTextDisplayComponents((textDisplay) =>
												textDisplay.setContent(
													textoBot("family__remover_sub_dono_selecione")
												)
											)
											.addActionRowComponents(
												new ActionRowBuilder().addComponents(
													new StringSelectMenuBuilder()
														.setCustomId("remove_user_subdono")
														.setPlaceholder("Selecione...")
														.addOptions(options)
												)
											);
										await subInteraction.reply({
											components: [container],
											flags: [
												MessageFlags.Ephemeral,
												MessageFlags.IsComponentsV2,
											],
										});
										const removeReply = await subInteraction.fetchReply();
										const removeCollector =
											removeReply.createMessageComponentCollector({
												componentType: ComponentType.StringSelect,
												filter: (i) => i.user.id === message.author.id,
												time: 300000,
											});
										activeCollectors.push(removeCollector);
										removeCollector.on("end", () => {
											collectorLocks.delete("rem_subdono");
										});
										removeCollector.on("collect", async (removeInteraction) => {
											try {
												const userIdToRemove = removeInteraction.values[0];
												const familiaAtual =
													await client.database.familia.findOne({
														ownerID: message.author.id,
													});
												const subDonos = familiaAtual.subOwners || [];
												const novaLista = subDonos.filter(
													(id) => id !== userIdToRemove
												);
												await client.database.familia.updateOne(
													{ ownerID: message.author.id },
													{ $set: { subOwners: novaLista } }
												);
												const user = await message.guild.members
													.fetch(userIdToRemove)
													.catch(() => null);
												const userName = user
													? user.user.username
													: `Usuário ${userIdToRemove}`;
												const container = new ContainerBuilder()
													.setAccentColor(corEmbed)
													.addTextDisplayComponents((textDisplay) =>
														textDisplay.setContent(
															textoBot("family__foi_removido_dos_sub", { user_name: userName })
														)
													);
												await removeInteraction.update({
													components: [container],
												});
												await atualizarPainel();
											} catch (error) {
												modo_verbose &&
													console.error(
														verbose(
															"FAMILIA",
															`Erro ao remover: ${error.message}`
														)
													);
											}
										});
									}
								} catch (error) {
									modo_verbose &&
										console.error(
											verbose("FAMILIA", `Erro no subdono: ${error.message}`)
										);
								}
							});
						} else if (customId === "listar_membros") {
							const familiaAtual = await client.database.familia.findOne({
								ownerID: message.author.id,
							});
							const corEmbed = convertHexToNumber(await pegarCorEmbed(client));
							if (!familiaAtual?.cargo?.id) {
								const container = new ContainerBuilder()
									.setAccentColor(corEmbed)
									.addTextDisplayComponents((textDisplay) =>
										textDisplay.setContent(
											textoBot("family__crie_cargo_primeiro")
										)
									);
								return interaction.reply({
									components: [container],
									flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
								});
							}
							const cargo = message.guild.roles.cache.get(
								familiaAtual.cargo.id
							);
							if (!cargo) {
								const container = new ContainerBuilder()
									.setAccentColor(corEmbed)
									.addTextDisplayComponents((textDisplay) =>
										textDisplay.setContent(
											textoBot("family__cargo_nao_encontrado")
										)
									);
								return interaction.reply({
									components: [container],
									flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
								});
							}
							const membros = cargo.members;
							const subDonos = familiaAtual.subOwners || [];
							let texto = "";
							const dono = membros.get(message.author.id);
							if (dono)
								texto += `${emoji("coroa")} **Dono:**\n${dono.user.username}\n\n`;
							const subDonosMembros = membros.filter((m) =>
								subDonos.includes(m.id)
							);
							if (subDonosMembros.size > 0) {
								texto += `${emoji("star")} **Sub-Donos (${subDonosMembros.size}):**\n`;
								subDonosMembros.forEach(
									(m, i) => (texto += `${i + 1}. ${m.user.username}\n`)
								);
								texto += "\n";
							}
							const regulares = membros.filter(
								(m) => m.id !== message.author.id && !subDonos.includes(m.id)
							);
							if (regulares.size > 0) {
								texto += `${emoji("users")} **Membros (${regulares.size}):**\n`;
								Array.from(regulares.values())
									.slice(0, 20)
									.forEach(
										(m, i) => (texto += `${i + 1}. ${m.user.username}\n`)
									);
								if (regulares.size > 20)
									texto += `... e mais ${regulares.size - 20}\n`;
							}
							const container = new ContainerBuilder()
								.setAccentColor(corEmbed)
								.addTextDisplayComponents((textDisplay) =>
									textDisplay.setContent(
										textoBot("family__club", { nome: familiaAtual.nome || "Sem nome", texto: texto || `${emoji("erro")} \`Nenhum membro\`` })
									)
								);
							await interaction.reply({
								components: [container],
								flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
								allowedMentions: { parse: [] },
							});
						} else if (customId === "alterar_nome_familia") {
							const modal = new ModalBuilder()
								.setCustomId("modal_nome_familia")
								.setTitle("Alterar Nome da Família")
								.addComponents(
									new ActionRowBuilder().addComponents(
										new TextInputBuilder()
											.setCustomId("nome_familia")
											.setLabel("Novo Nome da Família")
											.setStyle(TextInputStyle.Short)
											.setPlaceholder("Ex: Meu grupo")
											.setRequired(true)
											.setMaxLength(50)
									)
								);
							await interaction.showModal(modal);
							interaction
								.awaitModalSubmit({ time: 300000 })
								.then(async (submit) => {
									const nomeFamilia =
										submit.fields.getTextInputValue("nome_familia");
									await client.database.familia.updateOne(
										{ ownerID: message.author.id },
										{ $set: { nome: nomeFamilia } }
									);
									const container = new ContainerBuilder()
										.setAccentColor(
											convertHexToNumber(await pegarCorEmbed(client))
										)
										.addTextDisplayComponents((textDisplay) =>
											textDisplay.setContent(
												textoBot("family__nome_familia_alterado_para", { nome_familia: nomeFamilia })
											)
										);
									await submit.reply({
										components: [container],
										flags: [
											MessageFlags.Ephemeral,
											MessageFlags.IsComponentsV2,
										],
									});
									await atualizarPainel();
								})
								.catch((error) => {
									if (error.code !== "InteractionCollectorError") {
										modo_verbose &&
											console.error(
												verbose("FAMILIA", `Erro no modal: ${error.message}`)
											);
									}
								});
						}
					} catch (error) {
						modo_verbose &&
							console.error(
								verbose("FAMILIA", `Erro no collector: ${error.message}`)
							);
					}
				});
			};
			criarCollectors();
		} catch (error) {
			console.error("Erro ao carregar painel:", error);
			const container = new ContainerBuilder()
				.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
				.addTextDisplayComponents((textDisplay) =>
					textDisplay.setContent(textoBot("family__erro_carregar_painel"))
				);
			return message.reply({
				components: [container],
				flags: MessageFlags.IsComponentsV2,
			});
		}
	},
};
