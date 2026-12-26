const { fuso } = require("../utils/configBot");
const { Events } = require("discord.js");
const { movchatconfig, movchatcontagem } = require("../database/models/movchat");
const { containerLog, payloadV2 } = require("../utils/componentesV2");
const { corLog } = require("../utils/coresLog");

const ultimoPonto = new Map();
let cfgCache = { valor: null, em: 0 };

async function obterConfig(guildID) {
	if (cfgCache.valor && Date.now() - cfgCache.em < 30_000) return cfgCache.valor;
	const valor = await movchatconfig.findOne({ guildID }).lean();
	cfgCache = { valor, em: Date.now() };
	return valor;
}
const invalidar = () => {
	cfgCache = { valor: null, em: 0 };
};

const periodoAtual = () => new Date().toLocaleDateString("en-CA", { timeZone: fuso() }).slice(0, 7);
const SO_EMOJI = /^(?:\s|<a?:\w+:\d+>|\p{Extended_Pictographic}|️|‍|\p{Emoji_Modifier})+$/u;

function valida(cfg, message) {
	const canalId = message.channel.isThread?.() ? message.channel.parentId : message.channelId;
	if ((cfg.canais_ignorados || []).includes(canalId)) return false;
	if (cfg.canais_contam?.length && !cfg.canais_contam.includes(canalId)) return false;
	if (cfg.cargos_contam?.length && !cfg.cargos_contam.some((r) => message.member?.roles.cache.has(r))) return false;
	const texto = message.content.trim();
	if (!texto && !message.attachments.size) return false;
	if (texto && texto.length < (cfg.tamanho_min ?? 3) && !message.attachments.size) return false;
	if (cfg.ignorar_so_emoji !== false && texto && SO_EMOJI.test(texto)) return false;
	if (cfg.ignorar_comandos !== false && /^[!./?$%&+-]\S/.test(texto)) return false;
	return true;
}

async function aplicarRecompensas(message, cfg, pontos) {
	const metas = [...(cfg.recompensas || [])].filter((r) => r.cargo && r.mensagens > 0).sort((a, b) => a.mensagens - b.mensagens);
	const alcancadas = metas.filter((r) => pontos >= r.mensagens);
	if (!alcancadas.length) return;
	const member = message.member;
	const atual = alcancadas[alcancadas.length - 1];
	if (member.roles.cache.has(atual.cargo)) return;
	const cargo = message.guild.roles.cache.get(atual.cargo);
	if (!cargo?.editable) return;
	await member.roles.add(cargo, `Movimentação de chat: ${atual.mensagens} mensagens`).catch(() => {});
	if (cfg.remover_anteriores !== false) {
		for (const r of alcancadas.slice(0, -1)) if (member.roles.cache.has(r.cargo)) await member.roles.remove(r.cargo).catch(() => {});
	}
	const canal = message.guild.channels.cache.get(cfg.canal_logs);
	if (canal?.isTextBased()) {
		await canal
			.send(
				payloadV2(
					containerLog({
						cor: corLog("adicionou"),
						titulo: "Meta de chat batida",
						campos: [
							{ nome: "Membro:", valor: `<@${member.id}>` },
							{ nome: "Mensagens:", valor: String(pontos) },
							{ nome: "Cargo:", valor: `<@&${cargo.id}>` },
						],
						rodape: message.guild.name,
						timestamp: true,
					})
				)
			)
			.catch(() => {});
	}
}

async function aoMensagem(message) {
	if (!message.inGuild() || message.author.bot || message.guildId !== process.env.ID_SERVIDOR) return;
	const cfg = await obterConfig(message.guildId);
	if (!cfg?.ativo || !valida(cfg, message)) return;
	const agora = Date.now();
	const cd = Math.max(0, Number(cfg.cooldown_seg) || 0) * 1000;
	if (agora - (ultimoPonto.get(message.author.id) || 0) < cd) return;
	ultimoPonto.set(message.author.id, agora);

	const dia = new Date().toLocaleDateString("en-US", { timeZone: fuso(), weekday: "short" });
	const pontos = dia === "Sat" || dia === "Sun" ? Math.max(1, Number(cfg.multiplicador_fds) || 1) : 1;
	const filtro = { guildID: message.guildId, userID: message.author.id };
	const opcoes = { upsert: true, new: true };
	const [total, mes] = await Promise.all([
		movchatcontagem.findOneAndUpdate({ ...filtro, periodo: "total" }, { $inc: { pontos }, $set: { ultima: new Date() } }, opcoes),
		movchatcontagem.findOneAndUpdate({ ...filtro, periodo: periodoAtual() }, { $inc: { pontos }, $set: { ultima: new Date() } }, opcoes),
	]);
	await aplicarRecompensas(message, cfg, cfg.metas_mensais ? mes.pontos : total.pontos);
}

async function posicao(guildID, userID, periodo) {
	const doc = await movchatcontagem.findOne({ guildID, userID, periodo }).lean();
	if (!doc) return { pontos: 0, posicao: null };
	const acima = await movchatcontagem.countDocuments({ guildID, periodo, pontos: { $gt: doc.pontos } });
	return { pontos: doc.pontos, posicao: acima + 1 };
}

setInterval(() => {
	const limite = Date.now() - 3600_000;
	for (const [k, t] of ultimoPonto) if (t < limite) ultimoPonto.delete(k);
}, 600_000).unref?.();

let iniciado = false;
module.exports = {
	name: Events.ClientReady,
	once: true,
	periodoAtual,
	posicao,
	invalidar,
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		client.on(Events.MessageCreate, (m) => aoMensagem(m).catch((e) => console.error("[MOVCHAT]", e.message)));
	},
};
