const { Events, ChannelType } = require("discord.js");
const { contadores } = require("../database/models/contadores");

const MIN_ENTRE_TROCAS_MS = 5 * 60_000;
const fmt = (n) => Number(n || 0).toLocaleString("pt-BR");

const TIPOS = {
	membros: { label: "Membros (total)", calc: (g) => g.memberCount },
	humanos: { label: "Membros humanos", calc: (g) => g.members.cache.filter((m) => !m.user.bot).size },
	bots: { label: "Bots", calc: (g) => g.members.cache.filter((m) => m.user.bot).size },
	em_call: {
		label: "Pessoas em call",
		calc: (g) => g.channels.cache.reduce((t, c) => ([ChannelType.GuildVoice, ChannelType.GuildStageVoice].includes(c.type) ? t + c.members.filter((m) => !m.user.bot).size : t), 0),
	},
	boosts: { label: "Impulsos (boosts)", calc: (g) => g.premiumSubscriptionCount || 0 },
	cargos: { label: "Cargos", calc: (g) => g.roles.cache.size - 1 },
	canais: { label: "Canais", calc: (g) => g.channels.cache.filter((c) => c.type !== ChannelType.GuildCategory && !c.isThread()).size },
	emojis: { label: "Emojis", calc: (g) => g.emojis.cache.size },
	cargo: { label: "Membros com um cargo", calc: (g, c) => g.roles.cache.get(c.cargo)?.members.size ?? 0 },
};

async function migrarAntigo(guild, doc) {
	if (doc.migrado) return doc;
	doc.migrado = true;
	try {
		const { contadorconfig } = require("../database/models/contadorconfig");
		const antigo = await contadorconfig.findOne({ guildID: guild.id }).lean();
		const canal = antigo ? (antigo.tipo === "Categoria" ? antigo.categoria : antigo.canal) : "";
		if (antigo && canal && !doc.contadores.length) {
			doc.ativo = !!antigo.ativo;
			doc.contadores.push({
				id: "em_call",
				canal,
				tipo: "em_call",
				formato: String(antigo.mensagem || "{valor} em call").replace("{contador}", "{valor}"),
			});
		}
	} catch {
	}
	await doc.save();
	return doc;
}

async function obter(guild) {
	const doc = (await contadores.findOne({ guildID: guild.id })) || (await contadores.create({ guildID: guild.id }));
	return migrarAntigo(guild, doc);
}

const valorDe = (guild, c) => fmt(TIPOS[c.tipo]?.calc(guild, c) ?? 0);
const nomeDe = (guild, c) => String(c.formato || "{valor}").replace(/\{valor\}/g, valorDe(guild, c)).slice(0, 100);

async function atualizar(guild, { forcar = false } = {}) {
	const doc = await obter(guild);
	if (!doc.ativo) return [];
	const feitos = [];
	let mudou = false;
	for (const c of doc.contadores) {
		if (!c.ativo || !c.canal) continue;
		const canal = guild.channels.cache.get(c.canal);
		if (!canal?.manageable) continue;
		const nome = nomeDe(guild, c);
		if (canal.name === nome) continue;
		if (!forcar && c.ultima_troca && Date.now() - new Date(c.ultima_troca).getTime() < MIN_ENTRE_TROCAS_MS) continue;
		try {
			await canal.setName(nome, "Contador");
			c.ultimo_valor = valorDe(guild, c);
			c.ultima_troca = new Date();
			mudou = true;
			feitos.push(c.id);
		} catch (e) {
			console.error(`[CONTADORES] ${c.id}:`, e.message);
		}
	}
	if (mudou) {
		doc.markModified("contadores");
		await doc.save();
	}
	return feitos;
}

let agendado = null;
function agendar(client) {
	if (agendado) return;
	agendado = setTimeout(() => {
		agendado = null;
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (guild) atualizar(guild).catch((e) => console.error("[CONTADORES]", e.message));
	}, 60_000);
	agendado.unref?.();
}

let iniciado = false;
module.exports = {
	name: Events.ClientReady,
	once: true,
	TIPOS,
	atualizar,
	obter,
	nomeDe,
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (guild) {
			await guild.members.fetch().catch(() => {});
			await atualizar(guild).catch(() => {});
		}
		const ciclo = async () => {
			const g = client.guilds.cache.get(process.env.ID_SERVIDOR);
			const doc = g ? await contadores.findOne({ guildID: g.id }).lean() : null;
			if (g && doc?.ativo) await atualizar(g).catch(() => {});
			setTimeout(ciclo, Math.max(5, doc?.intervalo_min || 10) * 60_000).unref?.();
		};
		setTimeout(ciclo, 60_000).unref?.();
		client.on(Events.GuildMemberAdd, () => agendar(client));
		client.on(Events.GuildMemberRemove, () => agendar(client));
		client.on(Events.VoiceStateUpdate, (a, d) => {
			if (a.channelId !== d.channelId) agendar(client);
		});
	},
};
