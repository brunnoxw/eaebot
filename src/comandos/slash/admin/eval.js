const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	PermissionFlagsBits,
	MessageFlags,
	ModalBuilder,
	TextInputBuilder,
	TextInputStyle,
	ActionRowBuilder,
} = require("discord.js");
const {
	helpers: {
		verificarAcesso,
		containerAjuda,
		containerSimples,
		interpretarCodigo,
		validateCode,
		containerRisco,
		containerCancelado,
		containerTempoEsgotado,
		executeCode,
		montarResultado,
		montarContexto,
		CORES,
		v2,
	},
} = require("../../logica/admin/eval");

const EFEMERO_V2 = [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral];

module.exports = {
	name: "eval",
	description: "Executa código JavaScript (apenas desenvolvedores)",
	type: ApplicationCommandType.ChatInput,
	userPermissions: [],
	botPermissions: [PermissionFlagsBits.SendMessages],
	cooldown: 2,
	dev: true,
	options: [
		{
			name: "codigo",
			description: "Código a executar (deixe vazio para abrir um editor multilinha)",
			type: ApplicationCommandOptionType.String,
			required: false,
			max_length: 6000,
		},
		{
			name: "async",
			description: "Executa em modo assíncrono (permite await sem return)",
			type: ApplicationCommandOptionType.Boolean,
			required: false,
		},
		{
			name: "timeout",
			description: "Timeout em ms (1000 a 30000, padrão 10000)",
			type: ApplicationCommandOptionType.Integer,
			required: false,
			min_value: 1000,
			max_value: 30000,
		},
		{
			name: "silencioso",
			description: "Não mostra o resultado, só confirma sucesso/erro",
			type: ApplicationCommandOptionType.Boolean,
			required: false,
		},
		{
			name: "ajuda",
			description: "Mostra a ajuda do comando",
			type: ApplicationCommandOptionType.Boolean,
			required: false,
		},
	],
	run: async (client, interaction) => {
		const negado = verificarAcesso(interaction.user.id);
		if (negado) {
			return interaction.reply(v2(negado, { flags: EFEMERO_V2 }));
		}
		if (interaction.options.getBoolean("ajuda")) {
			return interaction.reply(v2(containerAjuda(true), { flags: EFEMERO_V2 }));
		}

		let alvo = interaction;
		let bruto = interaction.options.getString("codigo");
		if (!bruto) {
			const modalId = `eval_modal_${interaction.id}`;
			await interaction.showModal(
				new ModalBuilder()
					.setCustomId(modalId)
					.setTitle("Eval")
					.addComponents(
						new ActionRowBuilder().addComponents(
							new TextInputBuilder()
								.setCustomId("codigo")
								.setLabel("Código JavaScript")
								.setStyle(TextInputStyle.Paragraph)
								.setPlaceholder("return client.ws.ping")
								.setRequired(true)
								.setMaxLength(4000)
						)
					)
			);
			const envio = await interaction
				.awaitModalSubmit({
					filter: (i) => i.customId === modalId && i.user.id === interaction.user.id,
					time: 10 * 60 * 1000,
				})
				.catch(() => null);
			if (!envio) return;
			alvo = envio;
			bruto = envio.fields.getTextInputValue("codigo");
		}

		const lido = interpretarCodigo(bruto);
		const code = lido.code;
		const isAsync = interaction.options.getBoolean("async") ?? lido.isAsync;
		const timeout = interaction.options.getInteger("timeout") ?? lido.timeout;
		const silent = interaction.options.getBoolean("silencioso") ?? lido.silent;

		if (!code) {
			return alvo.reply(v2(containerAjuda(true), { flags: EFEMERO_V2 }));
		}

		const risks = validateCode(code);
		if (risks.length > 0) {
			const resp = await alvo.reply(
				v2(containerRisco(code, risks), { flags: EFEMERO_V2, withResponse: true })
			);
			const confirmMessage = resp.resource.message;
			try {
				const botao = await confirmMessage.awaitMessageComponent({
					filter: (i) => i.user.id === interaction.user.id,
					time: 30000,
				});
				if (botao.customId === "eval_cancel") {
					return botao.update(v2(containerCancelado()));
				}
				await botao.update(v2(containerRisco(code, risks, true)));
			} catch (error) {
				return alvo.editReply(v2(containerTempoEsgotado())).catch(() => {});
			}
		} else {
			await alvo.deferReply({ flags: MessageFlags.Ephemeral });
		}

		const startTime = Date.now();
		const context = montarContexto({
			client,
			interaction,
			i: interaction,
			args: code.split(/ +/),
			guild: interaction.guild,
			channel: interaction.channel,
			author: interaction.user,
			user: interaction.user,
			member: interaction.member,
		});
		const execution = await executeCode(code, context, {
			timeout,
			async: isAsync,
		});
		const executionTime = Date.now() - startTime;

		if (silent) {
			return alvo.editReply(
				v2(
					execution.success
						? containerSimples(CORES.verde, "Executado", null)
						: containerSimples(CORES.vermelho, "Falhou", null)
				)
			);
		}

		const { container, arquivo } = montarResultado({
			execution,
			code,
			executionTime,
			isAsync,
			timeout,
		});
		return alvo.editReply(v2(container, { files: arquivo ? [arquivo] : [] }));
	},
};
