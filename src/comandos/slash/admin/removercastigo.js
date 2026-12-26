const textoBot = require("../../../utils/textos").registrar("Castigo", {
	removercastigo_slash__sistema_castigo_esta_desativado: "> {emoji:erro} O sistema de castigo está `desativado`, use a Dashboard para ativar o sistema e configurar.",
	removercastigo_slash__voce_nao_tem_permissao: "> {emoji:erro} Você não tem permissão para usar este comando.",
	removercastigo_slash__membro_nao_encontrado: "> {emoji:erro} Membro não encontrado.",
	removercastigo_slash__este_membro_nao_esta: "> {emoji:erro} Este membro não está castigado.",
	removercastigo_slash__voce_nao_pode_remover: "> {emoji:erro} Você não pode remover o castigo dado por um membro com cargo superior ao seu.",
	removercastigo_slash__houve_problema_remover_castigo: "> {emoji:erro} Houve um problema ao remover o castigo, tente novamente mais tarde.",
});

const {
	ApplicationCommandType,
	PermissionFlagsBits,
	ApplicationCommandOptionType,
	MessageFlags,
	ContainerBuilder,
} = require("discord.js");
const { resposta } = require("../../../utils/respostas");
const { terminarCastigo } = require("../../../utils/castigo");

const convertHexToNumber = (hexString) => {
	if (!hexString) return corDefault;
	const cleanHex = hexString.replace("#", "");
	return parseInt(cleanHex, 16);
};

const pegarCorEmbed = async (client) => {
	try {
		let configBot =
			(await client.database.bot.findOne({
				botId: process.env.ID_BOT || undefined,
			})) || (await client.database.bot.findOne({}));

		return configBot?.cor_embed || "#FFFFFF";
	} catch (error) {
		console.error("[LOGS] Erro ao buscar cor da embed:", error);
		return "#FFFFFF";
	}
};

const criarMensagemContainer = async (client, mensagem) => {
	return new ContainerBuilder()
		.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
		.addTextDisplayComponents((textDisplay) => textDisplay.setContent(mensagem))
		.toJSON();
};

module.exports = {
	name: "removercastigo",
	description: "Remove um castigo ativo de um membro.",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	botPermissions: PermissionFlagsBits.Administrator,
	options: [
		{
			name: "membro",
			description: "Membro que terá o castigo removido",
			type: ApplicationCommandOptionType.User,
			required: true,
		},
	],

	run: async (client, interaction) => {
		await interaction.deferReply({ flags: MessageFlags.Ephemeral });

		let config = await client.database.castigoconfig.findOne({
			guildID: interaction.guild.id,
		});
		if (!config) {
			config = new client.database.castigoconfig({
				guildID: interaction.guild.id,
				ativo: false,
				cargos_perm_castigo: [],
				logs: {
					ativo: false,
					canal_logs: "",
					webhook_logs_castigo: "",
				},
			});
			await config.save();
		}

		if (!config.ativo) {
			return interaction.editReply({
				flags: MessageFlags.IsComponentsV2,
				components: [
					await criarMensagemContainer(
						client,
						textoBot("removercastigo_slash__sistema_castigo_esta_desativado")
					),
				],
			});
		}

		const currentExecutorMember = interaction.member;

		const executorRoleIds = currentExecutorMember.roles.cache.map(
			(role) => role.id
		);
		const hasPermission = config.cargos_perm_castigo.some((cargoId) =>
			executorRoleIds.includes(cargoId)
		);

		if (!hasPermission) {
			return interaction.editReply({
				flags: MessageFlags.IsComponentsV2,
				components: [
					await criarMensagemContainer(
						client,
						textoBot("removercastigo_slash__voce_nao_tem_permissao")
					),
				],
			});
		}

		const membro = interaction.options.getMember("membro");
		if (!membro) {
			return interaction.editReply({
				flags: MessageFlags.IsComponentsV2,
				components: [
					await criarMensagemContainer(
						client,
						textoBot("removercastigo_slash__membro_nao_encontrado")
					),
				],
			});
		}

		const ativos = await client.database.castigo.find({
			guildID: interaction.guild.id,
			membroID: membro.id,
			finalizado: false,
		}).sort({ data_fim: -1 });
		const castigoAtivo = ativos[0];

		if (!castigoAtivo) {
			return interaction.editReply({
				flags: MessageFlags.IsComponentsV2,
				components: [
					await criarMensagemContainer(
						client,
						textoBot("removercastigo_slash__este_membro_nao_esta")
					),
				],
			});
		}

		const executorMember = await interaction.guild.members
			.fetch(castigoAtivo.executorID)
			.catch(() => null);

		const cargosExecutorDBHighestRole = executorMember?.roles.highest;
		const cargosExecutorHighestRole = currentExecutorMember.roles.highest;

		if (executorMember && executorMember.id !== currentExecutorMember.id) {
			if (
				cargosExecutorDBHighestRole.position >
				cargosExecutorHighestRole.position
			) {
				return interaction.editReply({
					flags: MessageFlags.IsComponentsV2,
					components: [
						await criarMensagemContainer(
							client,
							textoBot("removercastigo_slash__voce_nao_pode_remover")
						),
					],
				});
			}
		}

		try {
			const devolvidos = await terminarCastigo(client.database.castigo, membro, ativos, {
				razao: `Castigo removido por ${interaction.user.tag}`,
				por: interaction.user.id,
			});

			await interaction.editReply(
				await resposta(
					"castigo_removido",
					{
						usuario: `<@${membro.id}>`,
						usuario_nome: membro.displayName,
						usuario_tag: membro.user.username,
						usuario_id: membro.id,
						usuario_avatar: membro.displayAvatarURL({ size: 256, extension: "png" }),
						executor: `<@${interaction.user.id}>`,
						executor_nome: interaction.member?.displayName || interaction.user.username,
						motivo: castigoAtivo.motivo || "-",
						cargos_restaurados: String(devolvidos),
					},
					{ guild: interaction.guild }
				)
			);
		} catch (error) {
			console.error("Erro ao remover castigo:", error);
			await interaction.editReply({
				flags: MessageFlags.IsComponentsV2,
				components: [
					await criarMensagemContainer(
						client,
						textoBot("removercastigo_slash__houve_problema_remover_castigo")
					),
				],
			});
		}
	},
};
