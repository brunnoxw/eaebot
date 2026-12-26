const textoBot = require("../../../utils/textos").registrar("Castigo", {
	castigo_slash__sistema_castigo_esta_desativado: "> {emoji:erro} O sistema de castigo está `desativado`, use a Dashboard para ativar o sistema e configurar.",
	castigo_slash__voce_nao_tem_permissao: "> {emoji:erro} Você não tem permissão para usar este comando.",
	castigo_slash__membro_nao_encontrado: "> {emoji:erro} Membro não encontrado.",
	castigo_slash__voce_nao_pode_castigar: "> {emoji:erro} Você não pode castigar a si mesmo.",
	castigo_slash__voce_nao_pode_castigar_2: "> {emoji:erro} Você não pode castigar um membro com cargo de suporte.",
	castigo_slash__voce_nao_pode_castigar_3: "> {emoji:erro} Você não pode castigar usuários com cargo igual ou superior ao seu.",
	castigo_slash__ja_castigado: "> {emoji:erro} <@{membro}> já está de castigo e termina {termina}. Para mudar o tempo, use `/removercastigo` antes.",
	castigo_slash__voce_nao_informou_motivo: "> {emoji:erro} Você não informou o motivo do castigo.",
	castigo_slash__voce_nao_informou_tempo: "> {emoji:erro} Você não informou o tempo de castigo.",
	castigo_slash__erro_aplicar_castigo: "> {emoji:erro} Erro ao aplicar o castigo: {message}",
});

const {
	ApplicationCommandType,
	PermissionFlagsBits,
	ApplicationCommandOptionType,
	MessageFlags,
	ContainerBuilder,
} = require("discord.js");

const convertHexToNumber = (hexString) => {
	if (!hexString) return corDefault;
	const cleanHex = hexString.replace("#", "");
	return parseInt(cleanHex, 16);
};

const cacheManager = require("../../../utils/cache");
const { resposta } = require("../../../utils/respostas");
const { TEMPOS, duracaoCastigo, aplicarCastigo } = require("../../../utils/castigo");

const pegarCorEmbed = async (client) => {
	return await cacheManager.getEmbedColor();
};

const criarMensagemContainer = async (client, mensagem) => {
	return new ContainerBuilder()
		.setAccentColor(convertHexToNumber(await pegarCorEmbed(client)))
		.addTextDisplayComponents((textDisplay) => textDisplay.setContent(mensagem))
		.toJSON();
};

module.exports = {
	name: "castigar",
	description: "Usado para castigar membros do servidor.",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	botPermissions: PermissionFlagsBits.Administrator,
	options: [
		{
			name: "membro",
			description: "Membro que será castigado",
			type: ApplicationCommandOptionType.User,
			required: true,
		},
		{
			name: "motivo",
			description: "Motivo do castigo",
			type: ApplicationCommandOptionType.String,
			required: true,
		},
		{
			name: "tempo",
			description: "Tempo de castigo",
			type: ApplicationCommandOptionType.String,
			required: true,
			choices: Object.entries(TEMPOS).map(([value, { nome }]) => ({ name: nome, value })),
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
						textoBot("castigo_slash__sistema_castigo_esta_desativado")
					),
				],
			});
		}

		const executorMember = interaction.member;

		const executorRoleIds = executorMember.roles.cache.map((role) => role.id);
		const hasPermission = config.cargos_perm_castigo.some((cargoId) =>
			executorRoleIds.includes(cargoId)
		);

		if (!hasPermission) {
			return interaction.editReply({
				flags: MessageFlags.IsComponentsV2,
				components: [
					await criarMensagemContainer(
						client,
						textoBot("castigo_slash__voce_nao_tem_permissao")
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
						textoBot("castigo_slash__membro_nao_encontrado")
					),
				],
			});
		}

		if (membro.id === executorMember.id) {
			return interaction.editReply({
				flags: MessageFlags.IsComponentsV2,
				components: [
					await criarMensagemContainer(
						client,
						textoBot("castigo_slash__voce_nao_pode_castigar")
					),
				],
			});
		}

		if (
			config.cargo_suporte &&
			membro.roles.cache.some((role) => role.id === config.cargo_suporte)
		) {
			return interaction.editReply({
				flags: MessageFlags.IsComponentsV2,
				components: [
					await criarMensagemContainer(
						client,
						textoBot("castigo_slash__voce_nao_pode_castigar_2")
					),
				],
			});
		}

		const executorHighestRole = executorMember.roles.highest;
		const targetHighestRole = membro.roles.highest;

		if (executorHighestRole.position <= targetHighestRole.position) {
			return interaction.editReply({
				flags: MessageFlags.IsComponentsV2,
				components: [
					await criarMensagemContainer(
						client,
						textoBot("castigo_slash__voce_nao_pode_castigar_3")
					),
				],
			});
		}

		const motivo = interaction.options.getString("motivo");
		if (!motivo) {
			return interaction.editReply({
				flags: MessageFlags.IsComponentsV2,
				components: [
					await criarMensagemContainer(
						client,
						textoBot("castigo_slash__voce_nao_informou_motivo")
					),
				],
			});
		}

		const tempo = interaction.options.getString("tempo");
		if (!tempo) {
			return interaction.editReply({
				flags: MessageFlags.IsComponentsV2,
				components: [
					await criarMensagemContainer(
						client,
						textoBot("castigo_slash__voce_nao_informou_tempo")
					),
				],
			});
		}

		const ativo = await client.database.castigo
			.findOne({ guildID: interaction.guild.id, membroID: membro.id, finalizado: false })
			.sort({ data_fim: -1 });
		if (ativo) {
			return interaction.editReply({
				flags: MessageFlags.IsComponentsV2,
				components: [
					await criarMensagemContainer(
						client,
						textoBot("castigo_slash__ja_castigado", {
							membro: membro.id,
							termina: `<t:${Math.floor(ativo.data_fim.getTime() / 1000)}:R>`,
						})
					),
				],
			});
		}

		try {
			const { registro, removidos } = await aplicarCastigo(client.database.castigo, {
				membro,
				executor: interaction.user,
				motivo,
				duracao: duracaoCastigo(tempo),
			});

			await interaction.editReply(
				await resposta(
					"castigo_sucesso",
					{
						usuario: `<@${membro.id}>`,
						usuario_nome: membro.displayName,
						usuario_tag: membro.user.username,
						usuario_id: membro.id,
						usuario_avatar: membro.displayAvatarURL({ size: 256, extension: "png" }),
						executor: `<@${interaction.user.id}>`,
						executor_nome: interaction.member?.displayName || interaction.user.username,
						motivo,
						tempo,
						termina: `<t:${Math.floor(registro.data_fim.getTime() / 1000)}:R>`,
						cargos_removidos: String(removidos),
					},
					{ guild: interaction.guild }
				)
			);
		} catch (error) {
			console.error("Erro ao aplicar castigo:", error);
			await interaction.editReply({
				flags: MessageFlags.IsComponentsV2,
				components: [
					await criarMensagemContainer(
						client,
						textoBot("castigo_slash__erro_aplicar_castigo", { message: error.message })
					),
				],
			});
		}
	},
};
