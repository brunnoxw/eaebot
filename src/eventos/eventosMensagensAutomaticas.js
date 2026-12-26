const { fuso } = require("../utils/configBot");
const { Events } = require("discord.js");
const { mensagensautomaticas } = require("../database/models/mensagensautomaticas");
const cache = require("../utils/cache");
const V2 = require("../utils/mensagensV2");

const { T, SEP, CONTAINER } = V2.montar;

const DEF = {
	nome: "Mensagem automática",
	descricao: "Enviada sozinha no canal escolhido.",
	acoes: {},
	selects: {},
	placeholders: [...V2.P_SERVIDOR, ["envios", "Quantas vezes já foi enviada", "12"]],
	padrao: [
		CONTAINER([
			T("## {emoji:info} Lembrete\nLeia as regras e respeite todos. Qualquer dúvida, abra um ticket!"),
			SEP(),
			T("-# {servidor} · {data} às {hora}"),
		]),
	],
};

function agoraSP() {
	const p = Object.fromEntries(
		new Intl.DateTimeFormat("en-CA", { timeZone: fuso(), year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false })
			.formatToParts(new Date())
			.map((x) => [x.type, x.value])
	);
	const dias = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
	return { data: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour === "24" ? "00" : p.hour}:${p.minute}`, dia: dias[p.weekday] ?? 0 };
}

function devidoAgora(m, agora) {
	if (!m.ativo || !m.canal) return null;
	if (m.modo === "horario") {
		if (!(m.dias || []).includes(agora.dia)) return null;
		if (!(m.horarios || []).includes(agora.hora)) return null;
		const marca = `${agora.data} ${agora.hora}`;
		return m.ultimo_horario === marca ? null : marca;
	}
	const intervalo = Math.max(5, Number(m.intervalo_min) || 60) * 60_000;
	return !m.ultimo_envio || Date.now() - new Date(m.ultimo_envio).getTime() >= intervalo ? true : null;
}

async function montar(guild, m) {
	const tpl = V2.escolher(m.mensagem, DEF.padrao, DEF);
	const vars = { ...V2.varsServidor(guild, await cache.getEmbedColor()), envios: String((m.envios || 0) + 1) };
	const payload = V2.payload(tpl, vars, {}, { mencoes: { parse: [] } });
	if (m.mencao) {
		const texto = m.mencao === "everyone" ? "@everyone" : m.mencao === "here" ? "@here" : `<@&${m.mencao}>`;
		payload.components = [{ type: 10, content: texto }, ...payload.components];
		payload.allowedMentions = m.mencao === "everyone" || m.mencao === "here" ? { parse: ["everyone"] } : { roles: [m.mencao] };
	}
	return payload;
}

async function enviar(guild, doc, m, marca) {
	const canal = guild.channels.cache.get(m.canal);
	if (!canal?.isTextBased()) return false;
	if (m.so_com_atividade && m.ultima_mensagem && canal.lastMessageId === m.ultima_mensagem) {
		if (typeof marca === "string") m.ultimo_horario = marca;
		return false;
	}
	if (m.apagar_anterior && m.ultima_mensagem) await canal.messages.delete(m.ultima_mensagem).catch(() => {});
	const msg = await canal.send(await montar(guild, m));
	m.ultimo_envio = new Date();
	m.ultima_mensagem = msg.id;
	m.envios = (m.envios || 0) + 1;
	if (typeof marca === "string") m.ultimo_horario = marca;
	return true;
}

async function ciclo(client) {
	const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
	if (!guild) return;
	const doc = await mensagensautomaticas.findOne({ guildID: guild.id });
	if (!doc?.ativo) return;
	const agora = agoraSP();
	let mudou = false;
	for (const m of doc.mensagens) {
		const marca = devidoAgora(m, agora);
		if (!marca) continue;
		try {
			await enviar(guild, doc, m, marca);
		} catch (e) {
			console.error(`[MENSAGENS AUTOMÁTICAS] ${m.nome}:`, e.message);
			m.ultimo_envio = new Date();
		}
		mudou = true;
	}
	if (mudou) {
		doc.markModified("mensagens");
		await doc.save();
	}
}

let iniciado = false;
module.exports = {
	name: Events.ClientReady,
	once: true,
	DEF,
	enviar,
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		setInterval(() => ciclo(client).catch((e) => console.error("[MENSAGENS AUTOMÁTICAS]", e.message)), 30_000).unref?.();
	},
};
