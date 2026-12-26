const {
	PermissionFlagsBits,
	ActionRowBuilder,
	ButtonBuilder,
	ButtonStyle,
	codeBlock,
	ContainerBuilder,
	TextDisplayBuilder,
	SeparatorBuilder,
	SeparatorSpacingSize,
	FileBuilder,
	AttachmentBuilder,
	MessageFlags,
} = require("discord.js");
const util = require("util");

const DEVS = process.env.DEVS
	? process.env.DEVS.split(",").map((id) => id.trim())
	: [];

const DANGEROUS_PATTERNS = [
	/token/gi,
	/secret/gi,
	/password/gi,
	/pass/gi,
	/key/gi,
	/auth/gi,
	/credential/gi,

	/process\.env/gi,
	/env\./gi,

	/child_process/gi,
	/exec/gi,
	/spawn/gi,
	/fs\./gi,
	/require\s*\(\s*['"](fs|child_process|os|crypto)['"]\s*\)/gi,

	/fetch/gi,
	/axios/gi,
	/http/gi,
	/request/gi,

	/client\.token/gi,
	/bot\.token/gi,
	/\.login/gi,
	/\.destroy/gi,
];

function sanitizeOutput(output) {
	let sanitized = String(output);

	sanitized = sanitized.replace(
		/([A-Za-z0-9]{24}\.[A-Za-z0-9-_]{6}\.[A-Za-z0-9-_]{27})/g,
		"[TOKEN_MASCARADO]"
	);
	sanitized = sanitized.replace(
		/(mfa\.[a-zA-Z0-9_-]{84})/g,
		"[MFA_TOKEN_MASCARADO]"
	);
	sanitized = sanitized.replace(/([a-zA-Z0-9]{32,})/g, (match) => {
		if (match.length > 32) return "[POSSIVEL_SECRET_MASCARADO]";
		return match;
	});

	sanitized = sanitized.replace(/\d{17,19}/g, (match) => {
		if (match === process.env.ID_SERVIDOR || match === process.env.ID_BOT) {
			return match;
		}
		return "[ID_MASCARADO]";
	});

	sanitized = sanitized.replace(/[A-Z]:\\[^"\s]+/gi, "[CAMINHO_MASCARADO]");
	sanitized = sanitized.replace(/\/[^\s"]+/g, (match) => {
		if (match.includes("node_modules") || match.includes("src/")) {
			return "[CAMINHO_MASCARADO]";
		}
		return match;
	});

	return sanitized;
}

function validateCode(code) {
	const risks = [];

	DANGEROUS_PATTERNS.forEach((pattern) => {
		if (pattern.test(code)) {
			risks.push(`Padrão perigoso detectado: ${pattern.toString()}`);
		}
	});

	if (
		code.includes("delete") &&
		(code.includes("client") || code.includes("bot"))
	) {
		risks.push("Tentativa de deletar propriedades do cliente");
	}

	if (code.includes("process.exit")) {
		risks.push("Tentativa de finalizar o processo");
	}

	if (code.includes("require") && code.includes("child_process")) {
		risks.push("Tentativa de executar processos do sistema");
	}

	return risks;
}

async function executeCode(code, context, options = {}) {
	const { timeout = 10000, async: isAsync = false } = options;

	try {
		let result;
		let timeoutId;

		const timeoutPromise = new Promise((_, reject) => {
			timeoutId = setTimeout(() => {
				reject(new Error(`Execução cancelada por timeout (${timeout}ms)`));
			}, timeout);
		});

		const executionPromise = new Promise(async (resolve, reject) => {
			try {
				const AsyncFunction = Object.getPrototypeOf(
					async function () {}
				).constructor;

				const contextKeys = Object.keys(context);
				const contextValues = Object.values(context);

				if (isAsync) {
					const fn = new AsyncFunction(...contextKeys, code);
					result = await fn(...contextValues);
				} else {
					const fn = new AsyncFunction(...contextKeys, `return (${code})`);
					result = await fn(...contextValues);
				}

				resolve(result);
			} catch (error) {
				reject(error);
			}
		});

		try {
			result = await Promise.race([executionPromise, timeoutPromise]);
			clearTimeout(timeoutId);
		} catch (error) {
			clearTimeout(timeoutId);
			throw error;
		}

		return { success: true, result };
	} catch (error) {
		return {
			success: false,
			error: error.message || error.toString(),
			stack: error.stack,
		};
	}
}

const EVAL_BANNED_DEVS = ["302788516679516161"];

const CORES = {
	vermelho: 0xff7a7a,
	azul: 0xa3a3a3,
	laranja: 0xa3a3a3,
	verde: 0xffffff,
};

const sep = () =>
	new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true);

const carimbo = () => `-# <t:${Math.floor(Date.now() / 1000)}:f>`;

function containerSimples(cor, titulo, texto) {
	const c = new ContainerBuilder()
		.setAccentColor(cor)
		.addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${titulo}`));
	if (texto) {
		c.addTextDisplayComponents(new TextDisplayBuilder().setContent(texto));
	}
	return c
		.addSeparatorComponents(sep())
		.addTextDisplayComponents(new TextDisplayBuilder().setContent(carimbo()));
}

function verificarAcesso(userId) {
	if (!DEVS.includes(userId)) {
		return containerSimples(
			CORES.vermelho,
			"Acesso Negado",
			"Este comando é restrito apenas aos desenvolvedores do bot."
		);
	}
	if (EVAL_BANNED_DEVS.includes(userId)) {
		return containerSimples(
			CORES.vermelho,
			"Acesso Restrito",
			"Você não tem permissão para usar este comando específico."
		);
	}
	return null;
}

function containerAjuda(slash = false) {
	const blocos = slash
		? [
				["📋 Uso Básico", "```js\n/eval codigo: console.log('Hello World')\n```"],
				[
					"Async/Await",
					"```js\n/eval async: True codigo: await interaction.channel.send('👍')\n```",
				],
				["Timeout Customizado", "```js\n/eval timeout: 5000 codigo: ...\n```"],
				[
					"Variáveis Disponíveis",
					"`client`, `interaction`, `args`, `guild`, `channel`, `author`",
				],
				[
					"Opções",
					"`async` - Modo assíncrono\n`timeout` - Timeout personalizado\n`silencioso` - Só confirma ✅/❌\nSem `codigo`: abre um editor multilinha.",
				],
			]
		: [
				["📋 Uso Básico", "```js\n!eval console.log('Hello World')\n```"],
				["⚡ Async/Await", "```js\n!eval --async\nawait message.react('👍')\n```"],
				[
					"Timeout Customizado",
					"```js\n!eval --timeout=5000\nfor(let i=0; i<1000; i++) console.log(i)\n```",
				],
				[
					"Variáveis Disponíveis",
					"`client`, `message`, `args`, `guild`, `channel`, `author`",
				],
				[
					"Flags Disponíveis",
					"`--async` - Modo assíncrono\n`--timeout=ms` - Timeout personalizado\n`--silent` - Sem resposta no chat",
				],
			];
	return new ContainerBuilder()
		.setAccentColor(CORES.azul)
		.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				"## Comando Eval - Ajuda\nExecute código JavaScript de forma segura"
			)
		)
		.addSeparatorComponents(sep())
		.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				blocos.map(([t, v]) => `**${t}**\n${v}`).join("\n")
			)
		)
		.addSeparatorComponents(sep())
		.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				`-# Use com responsabilidade! • <t:${Math.floor(Date.now() / 1000)}:f>`
			)
		);
}

function interpretarCodigo(bruto) {
	let code = String(bruto || "");
	let isAsync = false;
	let timeout = 10000;
	let silent = false;
	const flagRegex = /--(\w+)(?:=(\d+))?/g;
	let match;
	while ((match = flagRegex.exec(code)) !== null) {
		const [fullMatch, flag, value] = match;
		switch (flag) {
			case "async":
				isAsync = true;
				break;
			case "timeout":
				timeout = value ? parseInt(value) : 10000;
				timeout = Math.min(Math.max(timeout, 1000), 30000);
				break;
			case "silent":
				silent = true;
				break;
		}
		code = code.replace(fullMatch, "").trim();
	}
	if (code.startsWith("```js") || code.startsWith("```javascript")) {
		code = code
			.replace(/```(?:js|javascript)?\n?/, "")
			.replace(/```$/, "")
			.trim();
	} else if (code.startsWith("```")) {
		code = code
			.replace(/```\n?/, "")
			.replace(/```$/, "")
			.trim();
	}
	return { code, isAsync, timeout, silent };
}

function containerRisco(code, risks, desabilitado = false) {
	return new ContainerBuilder()
		.setAccentColor(CORES.laranja)
		.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				"## Código Potencialmente Perigoso\nO seguinte código contém padrões que podem ser perigosos:"
			)
		)
		.addSeparatorComponents(sep())
		.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				`**Riscos Detectados**\n${risks
					.map((risk) => `• ${risk}`)
					.join("\n")
					.slice(0, 1500)}\n\n**Código**\n${codeBlock("js", code.slice(0, 1000))}`
			)
		)
		.addActionRowComponents(
			new ActionRowBuilder().addComponents(
				new ButtonBuilder()
					.setCustomId("eval_confirm")
					.setLabel("Executar Mesmo Assim")
					.setStyle(ButtonStyle.Danger)
					.setDisabled(desabilitado),
				new ButtonBuilder()
					.setCustomId("eval_cancel")
					.setLabel("Cancelar")
					.setStyle(ButtonStyle.Secondary)
					.setDisabled(desabilitado)
			)
		)
		.addSeparatorComponents(sep())
		.addTextDisplayComponents(new TextDisplayBuilder().setContent(carimbo()));
}

const containerCancelado = () =>
	containerSimples(
		CORES.vermelho,
		"Execução Cancelada",
		"A execução do código foi cancelada por segurança."
	);

const containerTempoEsgotado = () =>
	containerSimples(
		CORES.vermelho,
		"Tempo Esgotado",
		"Confirmação não recebida. Execução cancelada."
	);

function montarResultado({ execution, code, executionTime, isAsync, timeout }) {
	let fullOutput;
	if (execution.success) {
		let output = execution.result;
		if (typeof output === "object" && output !== null) {
			output = util.inspect(output, {
				depth: 3,
				maxArrayLength: 1000,
				maxStringLength: null,
			});
		} else if (typeof output === "undefined") {
			output = "undefined";
		} else {
			output = String(output);
		}
		fullOutput = sanitizeOutput(output);
	} else {
		fullOutput = sanitizeOutput(execution.error);
	}

	let display = fullOutput;
	if (fullOutput.length > 800) {
		display =
			fullOutput.slice(0, 800) +
			(execution.success
				? "\n... (resultado muito grande - veja o arquivo completo)"
				: "\n... (erro muito grande - veja o arquivo completo)");
	}

	const entradaValue =
		codeBlock("js", code.slice(0, 400)) || "```js\n// Código vazio\n```";
	const saidaValue =
		codeBlock(
			"js",
			display || (execution.success ? "undefined" : "Erro desconhecido")
		) || "```js\nundefined\n```";
	const infoValue = `**Tempo:** ${executionTime}ms\n**Modo:** ${
		isAsync ? "Assíncrono" : "Síncrono"
	}\n**Timeout:** ${timeout}ms\n**Tamanho:** ${fullOutput.length} chars`;

	const container = new ContainerBuilder()
		.setAccentColor(execution.success ? CORES.verde : CORES.vermelho)
		.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				execution.success
					? "## Execução Bem-sucedida"
					: "## Erro na Execução"
			)
		)
		.addSeparatorComponents(sep())
		.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				`**Entrada**\n${entradaValue}\n**${
					execution.success ? "Saída" : "Erro"
				}**\n${saidaValue}\n**Informações**\n${infoValue}`
			)
		);

	let arquivo = null;
	if (fullOutput.length > 800) {
		const nome = `eval-result-${Date.now()}.txt`;
		arquivo = new AttachmentBuilder(Buffer.from(fullOutput, "utf-8"), {
			name: nome,
			description: "Resultado completo do comando eval",
		});
		container
			.addSeparatorComponents(sep())
			.addFileComponents(new FileBuilder().setURL(`attachment://${nome}`));
	}
	container
		.addSeparatorComponents(sep())
		.addTextDisplayComponents(new TextDisplayBuilder().setContent(carimbo()));
	return { container, fullOutput, arquivo };
}

function montarContexto(base) {
	return {
		...base,
		bot: base.client,
		util,
		require: (module) => {
			const allowedModules = ["util", "path", "url"];
			if (allowedModules.includes(module)) {
				return require(module);
			}
			throw new Error(`Módulo '${module}' não é permitido por segurança`);
		},
	};
}

const v2 = (container, extra = {}) => ({
	components: [container],
	flags: MessageFlags.IsComponentsV2,
	...extra,
});

module.exports = {
	name: "eval",
	aliases: ["evaluate", "exec", "run", "e"],
	description: "Executa código JavaScript (apenas desenvolvedores)",
	userPermissions: [],
	botPermissions: [PermissionFlagsBits.SendMessages],
	category: "Developer",
	cooldown: 2,
	dev: true,
	helpers: {
		DEVS,
		CORES,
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
		v2,
	},
	run: async (client, message, args, prefix, devs) => {
		const enviar = async (payload) => {
			try {
				return await message.reply(payload);
			} catch (error) {
				return message.channel.send(payload);
			}
		};

		const negado = verificarAcesso(message.author.id);
		if (negado) return enviar(v2(negado));

		if (!args.length) return enviar(v2(containerAjuda(false)));

		const { code, isAsync, timeout, silent } = interpretarCodigo(
			args.join(" ")
		);

		const risks = validateCode(code);
		if (risks.length > 0) {
			const confirmMessage = await enviar(v2(containerRisco(code, risks)));
			try {
				const interaction = await confirmMessage.awaitMessageComponent({
					filter: (i) => i.user.id === message.author.id,
					time: 30000,
				});
				if (interaction.customId === "eval_cancel") {
					return interaction.update(v2(containerCancelado()));
				}
				await interaction.update(v2(containerRisco(code, risks, true)));
			} catch (error) {
				return confirmMessage.edit(v2(containerTempoEsgotado()));
			}
		}

		const startTime = Date.now();
		const context = montarContexto({
			client,
			message,
			msg: message,
			args,
			guild: message.guild,
			channel: message.channel,
			author: message.author,
			user: message.author,
			member: message.member,
		});
		const execution = await executeCode(code, context, {
			timeout,
			async: isAsync,
		});
		const executionTime = Date.now() - startTime;

		if (silent) {
			if (execution.success) {
				await message.react("✅");
			} else {
				await message.react("❌");
			}
			return;
		}

		const { container, arquivo } = montarResultado({
			execution,
			code,
			executionTime,
			isAsync,
			timeout,
		});

		const tempMessage = await enviar(
			v2(
				new ContainerBuilder()
					.addTextDisplayComponents(
						new TextDisplayBuilder().setContent("Resultado pronto.")
					)
					.addActionRowComponents(
						new ActionRowBuilder().addComponents(
							new ButtonBuilder()
								.setCustomId("eval_show_result")
								.setLabel("Ver Resultado")
								.setStyle(ButtonStyle.Primary)
						)
					)
			)
		);

		const tempCollector = tempMessage.createMessageComponentCollector({
			filter: (i) => i.user.id === message.author.id,
			time: 300000,
			max: 1,
		});

		tempCollector.on("collect", async (interaction) => {
			await interaction.reply(
				v2(container, {
					flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
					files: arquivo ? [arquivo] : [],
				})
			);
			setTimeout(async () => {
				try {
					await tempMessage.delete();
				} catch (error) {}
			}, 3000);
		});

		tempCollector.on("end", (collected) => {
			if (collected.size === 0) {
				tempMessage.delete().catch(() => {});
			}
		});
	},
};
