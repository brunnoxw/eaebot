const textoBot = require("../../../utils/textos").registrar("VIP", {
	vip__voce_nao_possui_vip: "{emoji:erro} **Você não possui VIP ativo!**\n\n> Adquira VIP com a staff do servidor.",
	vip__sistema_vip_nao_configurado: "{emoji:erro} **Sistema VIP não configurado neste servidor!**",
	vip__tipo_vip_nao_encontrado: "{emoji:erro} **Tipo de VIP não encontrado na configuração!**",
	vip__painel_vip: "## {emoji:star} Painel VIP - {tipo_vip}",
	vip__gerencie_seu_vip_atraves: "> Gerencie seu VIP através dos menus abaixo",
	vip__gerenciar_call_vip: "### {emoji:call} Gerenciar Call VIP",
	vip__canal_limite_usuarios: "-# {emoji:call} **Canal:** <#{call_vip_id}>\n-# {emoji:users} **Limite:** {user_limit} usuários",
	vip__voce_ainda_nao_criou: "-# {emoji:erro} Você ainda não criou sua call VIP",
	vip__gerenciar_cargo_vip: "### {emoji:flag} Gerenciar Cargo VIP",
	vip__cargo_cor_membros: "-# {emoji:flag} **Cargo:** <@&{cargo_vip_id}>\n-# {emoji:cor} **Cor:** {hex_color}\n-# {emoji:users} **Membros:** {members_size}",
	vip__voce_ainda_nao_criou_2: "-# {emoji:erro} Você ainda não criou seu cargo VIP",
	vip__apenas_quem_executou_comando: "{emoji:erro} Apenas quem executou o comando pode usar os menus!",
	vip__nome_deve_ter_entre: "{emoji:erro} **O nome deve ter entre 1 e 100 caracteres!**",
	vip__nome_call_alterado_para: "{emoji:certo} **Nome da call alterado para:** {nome}",
	vip__valor_deve_ser_numero: "{emoji:erro} **O valor deve ser um número!**\n> Digite apenas números entre 0 e 99",
	vip__limite_deve_ser_entre: "{emoji:erro} **Limite deve ser entre 0 e 99!**\n> 0 = Ilimitado\n> 1-99 = Limite de usuários",
	vip__limite_alterado_para: "{emoji:certo} **Limite alterado para:** {valor}",
	vip__call_nao_encontrada: "{emoji:erro} **Call não encontrada!**",
	vip__call_agora_esta_invisivel: "{emoji:certo} **Call agora está INVISÍVEL!**\n> Apenas você e membros com o cargo VIP podem ver o canal.",
	vip__call_agora_esta_visivel: "{emoji:certo} **Call agora está VISÍVEL!**\n> Todos podem ver o canal, mas apenas você e membros com o cargo VIP podem conectar.",
	vip__nome_cargo_alterado_para: "{emoji:certo} **Nome do cargo alterado para:** {nome}",
	vip__formato_cor_invalido_use: "{emoji:erro} **Formato de cor inválido!**\n> Use o formato HEX: `#FFD700` ou `FFD700`\n> Exemplo: #FF0000 (vermelho), #00FF00 (verde), #0000FF (azul)",
	vip__cor_cargo_alterada_para: "{emoji:certo} **Cor do cargo alterada para:** {cor}",
	vip__categoria_vip_nao_configurada: "{emoji:erro} Categoria VIP não configurada! Contate a administração.",
	vip__call_vip_criada_com: "{emoji:certo} **Call VIP criada com sucesso!**\n\n> Canal: {canal}",
	vip__cargo_vip_criado_com: "{emoji:certo} **Cargo VIP criado com sucesso!**\n\n> Cargo: {cargo}",
	vip__erro_buscar_informacoes_vip: "{emoji:erro} Erro ao buscar informações do VIP: {message}",
	vip__voce_ainda_nao_criou_3: "{emoji:erro} **Você ainda não criou seu cargo VIP!**\n\n> Use o comando `vip` para criar seu cargo primeiro.",
	vip__cargo_vip_nao_encontrado: "{emoji:erro} **Cargo VIP não encontrado!**\n\n> O cargo foi deletado. Use o comando `vip` para criar um novo.",
	vip__mencione_usuario_forneca_dele: "{emoji:erro} **Mencione um usuário ou forneça o ID dele.**\n\n**Uso:** `vip add @usuario` ou `vip add <ID>`",
	vip__usuario_possui_cargo_vip: "{emoji:alerta} **O usuário já possui o cargo VIP!**",
	vip__erro_adicionar_cargo_vip: "{emoji:erro} **Erro ao adicionar cargo VIP:** {message}",
	vip__mencione_usuario_forneca_dele_2: "{emoji:erro} **Mencione um usuário ou forneça o ID dele.**\n\n**Uso:** `vip rem @usuario` ou `vip rem <ID>`",
	vip__usuario_nao_possui_cargo: "{emoji:alerta} **O usuário não possui o cargo VIP!**",
	vip__erro_remover_cargo_vip: "{emoji:erro} **Erro ao remover cargo VIP:** {message}",
	vip__ninguem_possui_cargo_vip: "{emoji:alerta} **Ninguém possui o cargo VIP!**\n\n> Cargo: `{cargo_vip_name}`",
	vip__membros_com_cargo_vip: "## {emoji:star} Membros com Cargo VIP\n\n**Cargo:** `{cargo_vip_name}`",
	vip__total_membro: "-# Total: {membros_com_cargo_length} membro(s)",
	vip__erro_listar_membros: "{emoji:erro} **Erro ao listar membros:** {message}",
});

const {
	MessageFlags,
	ActionRowBuilder,
	ButtonBuilder,
	ButtonStyle,
	ContainerBuilder,
	TextDisplayBuilder,
	SeparatorBuilder,
	SeparatorSpacingSize,
	SectionBuilder,
	PermissionFlagsBits,
	ThumbnailBuilder,
	ModalBuilder,
	TextInputBuilder,
	TextInputStyle,
	ChannelType,
	PermissionsBitField,
	StringSelectMenuBuilder,
	StringSelectMenuOptionBuilder,
} = require("discord.js");
const UserVip = require("../../../database/models/uservip");
const activeUserSessions = new Map();
module.exports = {
	name: "vip",
	aliases: ["vipconfig"],
	description: "Gerencia seu VIP ativo no servidor",
	category: "admin",
	userPermissions: [],
	botPermissions: [
		PermissionFlagsBits.ManageRoles,
		PermissionFlagsBits.ManageChannels,
	],
	run: async (client, message, args, prefix, devs) => {
		try {
			const subcomando = args[0]?.toLowerCase();
			if (
				subcomando === "add" ||
				subcomando === "rem" ||
				subcomando === "list"
			) {
				const userVip = await UserVip.findOne({
					userID: message.author.id,
					guildID: message.guild.id,
					ativo: true,
				});
				if (!userVip) {
					const container = new ContainerBuilder()
						.setAccentColor(0xff7a7a)
						.addTextDisplayComponents(
							new TextDisplayBuilder().setContent(
								textoBot("vip__voce_nao_possui_vip")
							)
						);
					return message
						.reply({
							components: [container],
							flags: MessageFlags.IsComponentsV2,
							allowedMentions: { parse: [] },
						})
						.then((msg) =>
							setTimeout(() => msg.delete().catch(() => {}), 10000)
						);
				}
				switch (subcomando) {
					case "add":
						await handleAdd(client, message, args.slice(1), userVip);
						break;
					case "rem":
						await handleRem(client, message, args.slice(1), userVip);
						break;
					case "list":
						await handleList(client, message, userVip);
						break;
				}
				return;
			}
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
							console.log(
								"Mensagem anterior já foi deletada ou não existe mais"
							);
						}
					}
				}
			}
			const userVip = await UserVip.findOne({
				userID: message.author.id,
				guildID: message.guild.id,
				ativo: true,
			});
			if (!userVip) {
				return message.reply({
					content: textoBot("vip__voce_nao_possui_vip"),
				});
			}
			const vipConfig = await client.database.vip.findOne({
				guildID: message.guild.id,
			});
			if (!vipConfig) {
				return message.reply({
					content: textoBot("vip__sistema_vip_nao_configurado"),
				});
			}
			const tipoVip = vipConfig.tiposVip.find(
				(tipo) => tipo.nome === userVip.tipoVip
			);
			if (!tipoVip) {
				return message.reply({
					content: textoBot("vip__tipo_vip_nao_encontrado"),
				});
			}
			let callVip = userVip.call?.id
				? message.guild.channels.cache.get(userVip.call.id)
				: null;
			let cargoVip = userVip.cargo?.id
				? message.guild.roles.cache.get(userVip.cargo.id)
				: null;
			if (userVip.call?.id && !callVip) {
				await UserVip.findOneAndUpdate(
					{
						userID: message.author.id,
						guildID: message.guild.id,
						ativo: true,
					},
					{
						$unset: { call: "" },
					}
				);
			}
			if (userVip.cargo?.id && !cargoVip) {
				await UserVip.findOneAndUpdate(
					{
						userID: message.author.id,
						guildID: message.guild.id,
						ativo: true,
					},
					{
						$unset: { cargo: "" },
					}
				);
			}
			const buildPanel = () => {
				const agora = new Date();
				const dataFim = new Date(userVip.dataFim);
				const diffTime = dataFim.getTime() - agora.getTime();
				const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
				const timestampExpiracao = Math.floor(dataFim.getTime() / 1000);
				let container = new ContainerBuilder()
					.setAccentColor(
						tipoVip.cor ? parseInt(tipoVip.cor.replace("#", "0x")) : 0xffffff
					)
					.addSectionComponents(
						new SectionBuilder()
							.setThumbnailAccessory(
								new ThumbnailBuilder().setURL(
									message.author.displayAvatarURL({ dynamic: true })
								)
							)
							.addTextDisplayComponents(
								new TextDisplayBuilder().setContent(
									textoBot("vip__painel_vip", { tipo_vip: userVip.tipoVip })
								),
								new TextDisplayBuilder().setContent(
									textoBot("vip__gerencie_seu_vip_atraves")
								)
							)
					)
					.addSeparatorComponents(
						new SeparatorBuilder()
							.setSpacing(SeparatorSpacingSize.Large)
							.setDivider(true)
					)
					.addTextDisplayComponents(
						new TextDisplayBuilder().setContent(
							`### ${emoji("info")} Informações do VIP\n` +
								`-# **Tipo:** ${userVip.tipoVip}\n` +
								`-# **Expira em:** <t:${timestampExpiracao}:f> (<t:${timestampExpiracao}:R>)\n` +
								`-# **Dias restantes:** ${diffDays} dias`
						)
					)
					.addSeparatorComponents(
						new SeparatorBuilder()
							.setSpacing(SeparatorSpacingSize.Large)
							.setDivider(true)
					)
					.addTextDisplayComponents(
						new TextDisplayBuilder().setContent(
							textoBot("vip__gerenciar_call_vip")
						)
					);
				if (callVip) {
					container = container.addTextDisplayComponents(
						new TextDisplayBuilder().setContent(
							textoBot("vip__canal_limite_usuarios", { call_vip_id: callVip.id, user_limit: callVip.userLimit || "Ilimitado" })
						)
					);
				} else {
					container = container.addTextDisplayComponents(
						new TextDisplayBuilder().setContent(
							textoBot("vip__voce_ainda_nao_criou")
						)
					);
				}
				container = container.addActionRowComponents(
					new ActionRowBuilder().addComponents(
						callVip
							? new StringSelectMenuBuilder()
									.setCustomId("call_menu")
									.setPlaceholder("Gerencie a call do seu VIP")
									.addOptions(
										new StringSelectMenuOptionBuilder()
											.setLabel("Alterar nome da call")
											.setValue("call_nome")
											.setEmoji(emoji("edit")),
										new StringSelectMenuOptionBuilder()
											.setLabel("Alterar limite de usuários")
											.setValue("call_limite")
											.setEmoji(emoji("users")),
										new StringSelectMenuOptionBuilder()
											.setLabel("Alterar visibilidade")
											.setValue("call_visibilidade")
											.setEmoji(emoji("view"))
									)
							: new ButtonBuilder()
									.setStyle(ButtonStyle.Success)
									.setLabel(`Criar Call VIP`)
									.setEmoji(emoji("call"))
									.setCustomId("criar_call")
					)
				);
				container = container
					.addSeparatorComponents(
						new SeparatorBuilder()
							.setSpacing(SeparatorSpacingSize.Large)
							.setDivider(true)
					)
					.addTextDisplayComponents(
						new TextDisplayBuilder().setContent(
							textoBot("vip__gerenciar_cargo_vip")
						)
					);
				if (cargoVip) {
					container = container.addTextDisplayComponents(
						new TextDisplayBuilder().setContent(
							textoBot("vip__cargo_cor_membros", { cargo_vip_id: cargoVip.id, hex_color: cargoVip.hexColor, members_size: cargoVip.members.size })
						)
					);
				} else {
					container = container.addTextDisplayComponents(
						new TextDisplayBuilder().setContent(
							textoBot("vip__voce_ainda_nao_criou_2")
						)
					);
				}
				container = container.addActionRowComponents(
					new ActionRowBuilder().addComponents(
						cargoVip
							? new StringSelectMenuBuilder()
									.setCustomId("cargo_menu")
									.setPlaceholder("Gerencie o cargo do seu VIP")
									.addOptions(
										new StringSelectMenuOptionBuilder()
											.setLabel("Alterar nome do cargo")
											.setValue("cargo_nome")
											.setEmoji(emoji("edit")),
										new StringSelectMenuOptionBuilder()
											.setLabel("Alterar cor do cargo")
											.setValue("cargo_cor")
											.setEmoji(emoji("cor"))
									)
							: new ButtonBuilder()
									.setStyle(ButtonStyle.Success)
									.setLabel(`Criar Cargo VIP`)
									.setEmoji(emoji("flag"))
									.setCustomId("criar_cargo")
					)
				);
				return container;
			};
			const reply = await message.reply({
				components: [buildPanel()],
				flags: MessageFlags.IsComponentsV2,
			});
			const userId = message.author.id;
			const activeCollectors = [];
			const limparTudo = () => {
				activeCollectors.forEach((collector) => {
					if (!collector.ended) {
						collector.stop("cleanup");
					}
				});
				activeCollectors.length = 0;
				activeUserSessions.delete(userId);
			};
			activeUserSessions.set(userId, {
				cleanup: limparTudo,
				messageId: reply.id,
			});
			const atualizarPainel = async () => {
				try {
					const userVipAtual = await UserVip.findOne({
						userID: message.author.id,
						guildID: message.guild.id,
						ativo: true,
					});
					callVip = userVipAtual.call?.id
						? message.guild.channels.cache.get(userVipAtual.call.id)
						: null;
					cargoVip = userVipAtual.cargo?.id
						? message.guild.roles.cache.get(userVipAtual.cargo.id)
						: null;
					if (userVipAtual.call?.id && !callVip) {
						await UserVip.findOneAndUpdate(
							{
								userID: message.author.id,
								guildID: message.guild.id,
								ativo: true,
							},
							{
								$unset: { call: "" },
							}
						);
					}
					if (userVipAtual.cargo?.id && !cargoVip) {
						await UserVip.findOneAndUpdate(
							{
								userID: message.author.id,
								guildID: message.guild.id,
								ativo: true,
							},
							{
								$unset: { cargo: "" },
							}
						);
					}
					limparCollectors();
					await reply.edit({
						components: [buildPanel()],
						flags: MessageFlags.IsComponentsV2,
					});
					criarCollectors();
				} catch (error) {
					console.error("Erro ao atualizar painel:", error);
				}
			};
			const limparCollectors = () => {
				activeCollectors.forEach((collector) => {
					if (!collector.ended) {
						collector.stop("cleanup");
					}
				});
				activeCollectors.length = 0;
			};
			const criarCollectors = () => {
				const collector = reply.createMessageComponentCollector({
					time: 300000,
				});
				activeCollectors.push(collector);
				collector.on("collect", async (interaction) => {
					if (interaction.user.id !== userId) {
						return interaction.reply({
							content: textoBot("vip__apenas_quem_executou_comando"),
							flags: MessageFlags.Ephemeral,
						});
					}
					try {
						if (interaction.customId === "criar_call") {
							await interaction.deferUpdate();
							await criarCall(interaction);
						} else if (interaction.customId === "criar_cargo") {
							await interaction.deferUpdate();
							await criarCargo(interaction);
						} else if (interaction.customId === "call_menu") {
							const opcao = interaction.values[0];
							if (opcao === "call_nome") {
								await callHandlers.call_nome(interaction);
							} else if (opcao === "call_limite") {
								await callHandlers.call_limite(interaction);
							} else if (opcao === "call_visibilidade") {
								await callHandlers.call_visibilidade(interaction);
							}
						} else if (interaction.customId === "cargo_menu") {
							const opcao = interaction.values[0];
							if (opcao === "cargo_nome") {
								await cargoHandlers.cargo_nome(interaction);
							} else if (opcao === "cargo_cor") {
								await cargoHandlers.cargo_cor(interaction);
							}
						}
					} catch (error) {
						console.error("Erro ao processar interação:", error);
						try {
							if (!interaction.replied && !interaction.deferred) {
								await interaction.reply({
									content: `Erro: ${error.message}`,
									flags: MessageFlags.Ephemeral,
								});
							} else {
								await interaction.followUp({
									content: `Erro: ${error.message}`,
									flags: MessageFlags.Ephemeral,
								});
							}
						} catch {}
					}
				});
				collector.on("end", (collected, reason) => {
					if (reason === "time") {
						limparTudo();
						reply.delete().catch(console.error);
					}
				});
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
									.setLabel("Novo Nome da Call (máx. 100 caracteres)")
									.setStyle(TextInputStyle.Short)
									.setPlaceholder("Ex: 💎 VIP | " + message.author.username)
									.setRequired(true)
									.setMinLength(1)
									.setMaxLength(100)
							)
						);
					await interaction.showModal(modal);
					interaction
						.awaitModalSubmit({ time: 300000 })
						.then(async (submit) => {
							const nome = submit.fields.getTextInputValue("nome").trim();
							if (nome.length < 1 || nome.length > 100) {
								return submit.reply({
									content: textoBot("vip__nome_deve_ter_entre"),
									flags: MessageFlags.Ephemeral,
								});
							}
							if (callVip) {
								await callVip.setName(nome);
								await UserVip.findOneAndUpdate(
									{
										userID: message.author.id,
										guildID: message.guild.id,
										ativo: true,
									},
									{
										$set: {
											"call.nome": nome,
										},
									}
								);
							}
							await submit.reply({
								content: textoBot("vip__nome_call_alterado_para", { nome }),
								flags: MessageFlags.Ephemeral,
							});
							await atualizarPainel();
						})
						.catch((error) => {
							if (error.code !== "InteractionCollectorError") {
								console.error("Erro no modal:", error);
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
									.setLabel("Novo Limite (0-99, 0 = ilimitado)")
									.setStyle(TextInputStyle.Short)
									.setPlaceholder("Ex: 10")
									.setRequired(true)
									.setMinLength(1)
									.setMaxLength(2)
							)
						);
					await interaction.showModal(modal);
					interaction
						.awaitModalSubmit({ time: 300000 })
						.then(async (submit) => {
							const limiteInput = submit.fields
								.getTextInputValue("limite")
								.trim();
							const limite = parseInt(limiteInput);
							if (isNaN(limite)) {
								return submit.reply({
									content: textoBot("vip__valor_deve_ser_numero"),
									flags: MessageFlags.Ephemeral,
								});
							}
							if (limite < 0 || limite > 99) {
								return submit.reply({
									content: textoBot("vip__limite_deve_ser_entre"),
									flags: MessageFlags.Ephemeral,
								});
							}
							if (callVip) {
								await callVip.setUserLimit(limite);
							}
							await submit.reply({
								content: textoBot("vip__limite_alterado_para", { valor: limite === 0 ? "Ilimitado" : `${limite} usuários` }),
								flags: MessageFlags.Ephemeral,
							});
							await atualizarPainel();
						})
						.catch((error) => {
							if (error.code !== "InteractionCollectorError") {
								console.error("Erro no modal:", error);
							}
						});
				},
				call_visibilidade: async (interaction) => {
					await interaction.deferUpdate();
					if (!callVip) {
						return interaction.followUp({
							content: textoBot("vip__call_nao_encontrada"),
							flags: MessageFlags.Ephemeral,
						});
					}
					const everyonePermissions = callVip.permissionOverwrites.cache.get(
						message.guild.id
					);
					const isVisible = everyonePermissions?.allow.has(
						PermissionsBitField.Flags.ViewChannel
					);
					if (isVisible) {
						await callVip.permissionOverwrites.edit(message.guild.id, {
							ViewChannel: false,
						});
						await interaction.followUp({
							content: textoBot("vip__call_agora_esta_invisivel"),
							flags: MessageFlags.Ephemeral,
						});
					} else {
						await callVip.permissionOverwrites.edit(message.guild.id, {
							ViewChannel: true,
							Connect: false,
						});
						await interaction.followUp({
							content: textoBot("vip__call_agora_esta_visivel"),
							flags: MessageFlags.Ephemeral,
						});
					}
					await atualizarPainel();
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
									.setLabel("Novo Nome do Cargo (máx. 100 caracteres)")
									.setStyle(TextInputStyle.Short)
									.setPlaceholder("Ex: 💎 " + message.author.username)
									.setRequired(true)
									.setMinLength(1)
									.setMaxLength(100)
							)
						);
					await interaction.showModal(modal);
					interaction
						.awaitModalSubmit({ time: 300000 })
						.then(async (submit) => {
							const nome = submit.fields.getTextInputValue("nome").trim();
							if (nome.length < 1 || nome.length > 100) {
								return submit.reply({
									content: textoBot("vip__nome_deve_ter_entre"),
									flags: MessageFlags.Ephemeral,
								});
							}
							if (cargoVip) {
								await cargoVip.setName(nome);
								await UserVip.findOneAndUpdate(
									{
										userID: message.author.id,
										guildID: message.guild.id,
										ativo: true,
									},
									{
										$set: {
											"cargo.nome": nome,
										},
									}
								);
							}
							await submit.reply({
								content: textoBot("vip__nome_cargo_alterado_para", { nome }),
								flags: MessageFlags.Ephemeral,
							});
							await atualizarPainel();
						})
						.catch((error) => {
							if (error.code !== "InteractionCollectorError") {
								console.error("Erro no modal:", error);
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
									.setLabel("Nova Cor (formato HEX)")
									.setStyle(TextInputStyle.Short)
									.setPlaceholder("Ex: #FFD700 ou FFD700")
									.setRequired(true)
									.setMinLength(6)
									.setMaxLength(7)
							)
						);
					await interaction.showModal(modal);
					interaction
						.awaitModalSubmit({ time: 300000 })
						.then(async (submit) => {
							let cor = submit.fields
								.getTextInputValue("cor")
								.trim()
								.toUpperCase();
							cor = cor.replace(/\s/g, "");
							if (!cor.startsWith("#")) {
								cor = "#" + cor;
							}
							if (!/^#[0-9A-F]{6}$/i.test(cor)) {
								return submit.reply({
									content: textoBot("vip__formato_cor_invalido_use"),
									flags: MessageFlags.Ephemeral,
								});
							}
							if (cargoVip) {
								await cargoVip.setColor(cor);
							}
							await submit.reply({
								content: textoBot("vip__cor_cargo_alterada_para", { cor }),
								flags: MessageFlags.Ephemeral,
							});
							await atualizarPainel();
						})
						.catch((error) => {
							if (error.code !== "InteractionCollectorError") {
								console.error("Erro no modal:", error);
							}
						});
				},
			};
			const criarCall = async (interaction) => {
				if (!tipoVip.categoria) {
					return interaction.followUp({
						content: textoBot("vip__categoria_vip_nao_configurada"),
						flags: MessageFlags.Ephemeral,
					});
				}
				const permissoes = [
					{
						id: message.guild.id,
						allow: [PermissionsBitField.Flags.ViewChannel],
						deny: [PermissionsBitField.Flags.Connect],
					},
					{
						id: message.author.id,
						allow: [
							PermissionsBitField.Flags.ViewChannel,
							PermissionsBitField.Flags.Connect,
							PermissionsBitField.Flags.Speak,
							PermissionsBitField.Flags.Stream,
							PermissionsBitField.Flags.UseVAD,
							PermissionsBitField.Flags.MoveMembers,
							PermissionsBitField.Flags.MuteMembers,
							PermissionsBitField.Flags.DeafenMembers,
						],
					},
				];
				if (cargoVip) {
					permissoes.push({
						id: cargoVip.id,
						allow: [
							PermissionsBitField.Flags.ViewChannel,
							PermissionsBitField.Flags.Connect,
							PermissionsBitField.Flags.Speak,
							PermissionsBitField.Flags.Stream,
							PermissionsBitField.Flags.UseVAD,
						],
					});
				}
				const canal = await message.guild.channels.create({
					name: `💎 VIP | ${message.author.username}`,
					type: ChannelType.GuildVoice,
					parent: tipoVip.categoria,
					permissionOverwrites: permissoes,
					userLimit: 10,
				});
				callVip = canal;
				await UserVip.findOneAndUpdate(
					{
						userID: message.author.id,
						guildID: message.guild.id,
						ativo: true,
					},
					{
						$set: {
							call: {
								id: canal.id,
								nome: canal.name,
							},
						},
					}
				);
				await interaction.followUp({
					content: textoBot("vip__call_vip_criada_com", { canal }),
					flags: MessageFlags.Ephemeral,
				});
				await atualizarPainel();
			};
			const criarCargo = async (interaction) => {
				const cargo = await message.guild.roles.create({
					name: `💎 ${message.author.username}`,
					color: tipoVip.cor || "#FFD700",
					hoist: true,
					mentionable: false,
					reason: `Cargo VIP criado por ${message.author.tag}`,
				});
				const member = await message.guild.members.fetch(message.author.id);
				await member.roles.add(cargo);
				if (tipoVip.cargoSeparador) {
					try {
						const separadorRole = message.guild.roles.cache.get(
							tipoVip.cargoSeparador
						);
						if (separadorRole) {
							await cargo.setPosition(separadorRole.position - 1);
						}
					} catch (error) {
						console.error("Erro ao posicionar cargo:", error);
					}
				}
				cargoVip = cargo;
				if (callVip) {
					await callVip.permissionOverwrites.create(cargoVip.id, {
						ViewChannel: true,
						Connect: true,
						Speak: true,
						Stream: true,
						UseVAD: true,
					});
				}
				await UserVip.findOneAndUpdate(
					{
						userID: message.author.id,
						guildID: message.guild.id,
						ativo: true,
					},
					{
						$set: {
							cargo: {
								id: cargo.id,
								nome: cargo.name,
							},
						},
					}
				);
				await interaction.followUp({
					content: textoBot("vip__cargo_vip_criado_com", { cargo }),
					flags: MessageFlags.Ephemeral,
				});
				await atualizarPainel();
			};
			criarCollectors();
		} catch (error) {
			console.error("Erro no comando !!meuvip:", error);
			message.reply(
				textoBot("vip__erro_buscar_informacoes_vip", { message: error.message })
			);
		}
	},
};
async function handleAdd(client, message, args, userVip) {
	try {
		if (!userVip.cargo?.id) {
			const container = new ContainerBuilder()
				.setAccentColor(0xff7a7a)
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(
						textoBot("vip__voce_ainda_nao_criou_3")
					)
				);
			return message
				.reply({
					components: [container],
					flags: MessageFlags.IsComponentsV2,
					allowedMentions: { parse: [] },
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
		}
		const cargoVip = message.guild.roles.cache.get(userVip.cargo.id);
		if (!cargoVip) {
			const container = new ContainerBuilder()
				.setAccentColor(0xff7a7a)
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(
						textoBot("vip__cargo_vip_nao_encontrado")
					)
				);
			return message
				.reply({
					components: [container],
					flags: MessageFlags.IsComponentsV2,
					allowedMentions: { parse: [] },
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
		}
		let membro = message.mentions.members.first();
		if (!membro && args[0]) {
			try {
				if (/^\d+$/.test(args[0])) {
					membro = await message.guild.members.fetch(args[0]);
				}
			} catch (error) {
			}
		}
		if (!membro) {
			const container = new ContainerBuilder()
				.setAccentColor(0xff7a7a)
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(
						textoBot("vip__mencione_usuario_forneca_dele")
					)
				);
			return message
				.reply({
					components: [container],
					flags: MessageFlags.IsComponentsV2,
					allowedMentions: { parse: [] },
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
		}
		if (membro.roles.cache.has(cargoVip.id)) {
			const container = new ContainerBuilder()
				.setAccentColor(0xa3a3a3)
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(
						textoBot("vip__usuario_possui_cargo_vip")
					)
				);
			return message
				.reply({
					components: [container],
					flags: MessageFlags.IsComponentsV2,
					allowedMentions: { parse: [] },
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
		}
		await membro.roles.add(cargoVip);
		const container = new ContainerBuilder()
			.setAccentColor(0xffffff)
			.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					`${emoji("certo")} **Cargo VIP adicionado com sucesso!**\n\n` +
						` ${emoji("users")} **Membro:** ${membro.user}\n` +
						` ${emoji("flag")} **Cargo:** <@&${cargoVip.id}>`
				)
			);
		return message
			.reply({
				components: [container],
				flags: MessageFlags.IsComponentsV2,
				allowedMentions: { parse: [] },
			})
			.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
	} catch (error) {
		console.error("Erro ao adicionar cargo VIP:", error);
		const container = new ContainerBuilder()
			.setAccentColor(0xff7a7a)
			.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					textoBot("vip__erro_adicionar_cargo_vip", { message: error.message })
				)
			);
		return message
			.reply({
				components: [container],
				flags: MessageFlags.IsComponentsV2,
				allowedMentions: { parse: [] },
			})
			.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
	}
}
async function handleRem(client, message, args, userVip) {
	try {
		if (!userVip.cargo?.id) {
			const container = new ContainerBuilder()
				.setAccentColor(0xff7a7a)
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(
						textoBot("vip__voce_ainda_nao_criou_3")
					)
				);
			return message
				.reply({
					components: [container],
					flags: MessageFlags.IsComponentsV2,
					allowedMentions: { parse: [] },
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
		}
		const cargoVip = message.guild.roles.cache.get(userVip.cargo.id);
		if (!cargoVip) {
			const container = new ContainerBuilder()
				.setAccentColor(0xff7a7a)
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(
						textoBot("vip__cargo_vip_nao_encontrado")
					)
				);
			return message
				.reply({
					components: [container],
					flags: MessageFlags.IsComponentsV2,
					allowedMentions: { parse: [] },
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
		}
		let membro = message.mentions.members.first();
		if (!membro && args[0]) {
			try {
				if (/^\d+$/.test(args[0])) {
					membro = await message.guild.members.fetch(args[0]);
				}
			} catch (error) {
			}
		}
		if (!membro) {
			const container = new ContainerBuilder()
				.setAccentColor(0xff7a7a)
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(
						textoBot("vip__mencione_usuario_forneca_dele_2")
					)
				);
			return message
				.reply({
					components: [container],
					flags: MessageFlags.IsComponentsV2,
					allowedMentions: { parse: [] },
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
		}
		if (!membro.roles.cache.has(cargoVip.id)) {
			const container = new ContainerBuilder()
				.setAccentColor(0xa3a3a3)
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(
						textoBot("vip__usuario_nao_possui_cargo")
					)
				);
			return message
				.reply({
					components: [container],
					flags: MessageFlags.IsComponentsV2,
					allowedMentions: { parse: [] },
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
		}
		await membro.roles.remove(cargoVip);
		const container = new ContainerBuilder()
			.setAccentColor(0xffffff)
			.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					`${emoji("certo")} **Cargo VIP removido com sucesso!**\n\n` +
						` ${emoji("users")} **Membro:** ${membro.user}\n` +
						` ${emoji("flag")} **Cargo:** <@&${cargoVip.id}>`
				)
			);
		return message
			.reply({
				components: [container],
				flags: MessageFlags.IsComponentsV2,
				allowedMentions: { parse: [] },
			})
			.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
	} catch (error) {
		console.error("Erro ao remover cargo VIP:", error);
		const container = new ContainerBuilder()
			.setAccentColor(0xff7a7a)
			.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					textoBot("vip__erro_remover_cargo_vip", { message: error.message })
				)
			);
		return message
			.reply({
				components: [container],
				flags: MessageFlags.IsComponentsV2,
				allowedMentions: { parse: [] },
			})
			.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
	}
}
async function handleList(client, message, userVip) {
	try {
		if (!userVip.cargo?.id) {
			const container = new ContainerBuilder()
				.setAccentColor(0xff7a7a)
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(
						textoBot("vip__voce_ainda_nao_criou_3")
					)
				);
			return message
				.reply({
					components: [container],
					flags: MessageFlags.IsComponentsV2,
					allowedMentions: { parse: [] },
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
		}
		const cargoVip = message.guild.roles.cache.get(userVip.cargo.id);
		if (!cargoVip) {
			const container = new ContainerBuilder()
				.setAccentColor(0xff7a7a)
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(
						textoBot("vip__cargo_vip_nao_encontrado")
					)
				);
			return message
				.reply({
					components: [container],
					flags: MessageFlags.IsComponentsV2,
					allowedMentions: { parse: [] },
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
		}
		const membrosComCargo = cargoVip.members.map((m) => m);
		if (membrosComCargo.length === 0) {
			const container = new ContainerBuilder()
				.setAccentColor(0xa3a3a3)
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent(
						textoBot("vip__ninguem_possui_cargo_vip", { cargo_vip_name: cargoVip.name })
					)
				);
			return message
				.reply({
					components: [container],
					flags: MessageFlags.IsComponentsV2,
					allowedMentions: { parse: [] },
				})
				.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
		}
		let listaMembros = "";
		const membrosLimitados = membrosComCargo.slice(0, 20);
		for (let i = 0; i < membrosLimitados.length; i++) {
			const membro = membrosLimitados[i];
			listaMembros += `**${i + 1}.** \`${membro.user.username}\` (${membro.user.id})\n`;
		}
		if (membrosComCargo.length > 20) {
			listaMembros += `\n> *Mostrando 20 de ${membrosComCargo.length} membros*`;
		}
		const container = new ContainerBuilder()
			.setAccentColor(cargoVip.color ? cargoVip.color : 0xffffff)
			.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					textoBot("vip__membros_com_cargo_vip", { cargo_vip_name: cargoVip.name })
				)
			)
			.addSeparatorComponents(
				new SeparatorBuilder()
					.setSpacing(SeparatorSpacingSize.Small)
					.setDivider(true)
			)
			.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(listaMembros)
			)
			.addSeparatorComponents(
				new SeparatorBuilder()
					.setSpacing(SeparatorSpacingSize.Small)
					.setDivider(true)
			)
			.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					textoBot("vip__total_membro", { membros_com_cargo_length: membrosComCargo.length })
				)
			);
		return message
			.reply({
				components: [container],
				flags: MessageFlags.IsComponentsV2,
				allowedMentions: { parse: [] },
			})
			.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
	} catch (error) {
		console.error("Erro ao listar membros com cargo VIP:", error);
		const container = new ContainerBuilder()
			.setAccentColor(0xff7a7a)
			.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					textoBot("vip__erro_listar_membros", { message: error.message })
				)
			);
		return message
			.reply({
				components: [container],
				flags: MessageFlags.IsComponentsV2,
				allowedMentions: { parse: [] },
			})
			.then((msg) => setTimeout(() => msg.delete().catch(() => {}), 10000));
	}
}
