const { Collection, MessageFlags } = require("discord.js");
const { paraV2 } = require("./componentesV2");

const ADIAR_APOS_MS = 1200;
const TOKEN_VALIDO_MS = 14 * 60 * 1000;

const ehEphemeral = (payload) => {
	if (!payload || typeof payload !== "object") return false;
	if (payload.ephemeral) return true;
	const flags = [].concat(payload.flags ?? []);
	return flags.some(
		(f) =>
			f === MessageFlags.Ephemeral ||
			f === "Ephemeral" ||
			(typeof f === "number" && (f & MessageFlags.Ephemeral) !== 0)
	);
};

const semEphemeral = (payload) => {
	const { ephemeral, ...resto } = payload;
	if (resto.flags !== undefined) {
		resto.flags = [].concat(resto.flags).filter(
			(f) => f !== MessageFlags.Ephemeral && f !== "Ephemeral"
		);
	}
	return resto;
};

function criarMensagemDeInteracao(interaction, opcoes = {}) {
	const { args = [], mencoes = {}, anexos = [] } = opcoes;
	let fila = Promise.resolve();
	let usado = false;
	let primeiraEditada = false;

	const timer = setTimeout(() => {
		if (usado || interaction.deferred || interaction.replied) return;
		fila = fila.then(() =>
			interaction.deferred || interaction.replied
				? null
				: interaction.deferReply().catch(() => {})
		);
	}, ADIAR_APOS_MS);

	const responder = (payload) => {
		usado = true;
		clearTimeout(timer);
		payload = paraV2(payload);
		const tarefa = fila.then(async () => {
			const expirado =
				Date.now() - interaction.createdTimestamp > TOKEN_VALIDO_MS;
			if (expirado) {
				return interaction.channel.send(semEphemeral(payload));
			}
			if (!interaction.deferred && !interaction.replied) {
				const resp = await interaction.reply({
					...payload,
					withResponse: true,
				});
				return resp?.resource?.message ?? interaction.fetchReply();
			}
			if (interaction.deferred && !primeiraEditada) {
				primeiraEditada = true;
				if (ehEphemeral(payload)) {
					await interaction.deleteReply().catch(() => {});
					return interaction.followUp(payload);
				}
				return interaction.editReply(semEphemeral(payload));
			}
			return interaction.followUp(payload);
		});
		fila = tarefa.catch(() => {});
		return tarefa;
	};

	const col = (lista) => {
		const c = new Collection();
		for (const item of [].concat(lista || []).filter(Boolean)) c.set(item.id, item);
		return c;
	};
	const users = col(mencoes.users);
	const members = col(mencoes.members);
	const roles = col(mencoes.roles);
	const channels = col(mencoes.channels);

	const mensagem = {
		__slash: true,
		interaction,
		id: interaction.id,
		client: interaction.client,
		guild: interaction.guild,
		guildId: interaction.guildId,
		channel: interaction.channel,
		channelId: interaction.channelId,
		author: interaction.user,
		member: interaction.member,
		createdTimestamp: interaction.createdTimestamp,
		createdAt: interaction.createdAt,
		content: `/${interaction.commandName} ${args.join(" ")}`.trim(),
		attachments: col(anexos),
		mentions: {
			users,
			members,
			roles,
			channels,
			everyone: false,
			has: (id) => users.has(id?.id ?? id) || roles.has(id?.id ?? id),
		},
		reply: responder,
		delete: async () => mensagem,
		react: async () => null,
		edit: async (payload) => interaction.editReply(payload),
		fetch: async () => mensagem,
		__finalizar: async () => {
			clearTimeout(timer);
			await fila;
			return usado;
		},
	};
	return mensagem;
}

async function executarLogica(client, interaction, run, opcoes = {}) {
	const devs = (process.env.DEVS || "")
		.split(",")
		.map((id) => id.trim())
		.filter(Boolean);
	const mensagem = criarMensagemDeInteracao(interaction, opcoes);
	try {
		await run(client, mensagem, opcoes.args || [], "/", devs);
	} catch (e) {
		console.error(`[SLASH] Erro em /${interaction.commandName}:`, e);
		await mensagem.__finalizar();
		const payload = {
			content: "Ocorreu um erro ao executar o comando.",
			flags: MessageFlags.Ephemeral,
		};
		if (interaction.deferred && !interaction.replied) {
			await interaction.deleteReply().catch(() => {});
			return interaction.followUp(payload).catch(() => {});
		}
		if (!interaction.replied) return interaction.reply(payload).catch(() => {});
		return interaction.followUp(payload).catch(() => {});
	}
	const respondeu = await mensagem.__finalizar();
	if (respondeu) return;
	if (interaction.deferred && !interaction.replied) {
		await interaction.deleteReply().catch(() => {});
	} else if (!interaction.replied && !interaction.deferred) {
		await interaction
			.reply({
				content: opcoes.semResposta || "Comando executado.",
				flags: MessageFlags.Ephemeral,
			})
			.catch(() => {});
	}
}

module.exports = { criarMensagemDeInteracao, executarLogica };
