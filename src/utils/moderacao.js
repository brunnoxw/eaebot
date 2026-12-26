const {
	MessageFlags,
	ContainerBuilder,
	TextDisplayBuilder,
	escapeMarkdown,
} = require("discord.js");
const { moderacaoconfig } = require("../database/models/moderacaoconfig");
const { containerLog, payloadV2 } = require("./componentesV2");
const cacheManager = require("./cache");
const { corLog } = require("./coresLog");
const { regexBloqueada } = require("./regexModeracao");
const { limparTruques } = require("./textoSeguro");
const { ehWhitelistGlobalMembro } = require("./whitelistGlobal");
const { reservarPunicao } = require("./punicaoRecente");

const CACHE_MS = 15 * 1000;
const cacheConfig = new Map();

async function obterConfig(guildID) {
	const hit = cacheConfig.get(guildID);
	if (hit && hit.expira > Date.now()) return hit.cfg;
	let cfg = await moderacaoconfig.findOne({ guildID }).lean();
	if (!cfg) cfg = (await moderacaoconfig.create({ guildID })).toObject();
	cacheConfig.set(guildID, { cfg, expira: Date.now() + CACHE_MS });
	return cfg;
}
const invalidarConfig = (guildID) => cacheConfig.delete(guildID);

const RE_CONVITE =
	/(?<![\w-])(?:discord(?:app)?\.com[/\\]+invite|(?:discord|dsc|invite)\.gg(?:[/\\]+invite)?|discord\.(?:me|io|li|link))[/\\]+([\w%-]+)/gi;
const RE_LINK = /\bhttps?:\/\/[^\s<>]+|\bwww\.[^\s<>]+/gi;
const RE_EMOJI_CUSTOM = /<a?:\w+:\d+>/g;
const RE_EMOJI_UNICODE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u;
const SIMBOLO_TEXTO = /^[©®™]$/;
const segmentador = new Intl.Segmenter("pt-BR", { granularity: "grapheme" });
const RE_COMBINANTES = /[̀-ͯ҃-҉᪰-᫿᷀-᷿⃐-⃿︠-︯]/g;

const normalizar = (texto) =>
	String(texto || "")
		.normalize("NFKD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase();

const convites = (texto) =>
	[...limparTruques(texto).matchAll(RE_CONVITE)].map((m) => {
		try {
			return decodeURIComponent(m[1]).toLowerCase();
		} catch {
			return m[1].toLowerCase();
		}
	});

function hostsDosLinks(texto) {
	const semConvites = limparTruques(texto).replace(RE_CONVITE, " ").replace(/\]\(/g, " ");
	return (semConvites.match(RE_LINK) || [])
		.map((link) =>
			link
				.replace(/^https?:\/\//i, "")
				.split(/[/\\?#]/)[0]
				.split("@")
				.pop()
				.replace(/:\d*(?=\W*$)/, "")
				.replace(/[^\p{L}\p{N}]+$/u, "")
				.toLowerCase()
		)
		.filter(Boolean);
}
const hostPermitido = (host, permitidos = []) =>
	permitidos
		.map((d) => String(d).toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, ""))
		.filter(Boolean)
		.some((d) => host === d || host.endsWith(`.${d}`) || host === `www.${d}`);

function contarEmojis(texto) {
	const personalizados = (String(texto).match(RE_EMOJI_CUSTOM) || []).length;
	let unicode = 0;
	for (const { segment } of segmentador.segment(String(texto).replace(RE_EMOJI_CUSTOM, ""))) {
		if (RE_EMOJI_UNICODE.test(segment) && !SIMBOLO_TEXTO.test(segment)) unicode++;
	}
	return personalizados + unicode;
}

function porcentagemCaps(texto) {
	const limpo = String(texto).replace(RE_EMOJI_CUSTOM, "").replace(/<[@#][!&]?\d+>/g, "").replace(RE_LINK, "");
	const letras = limpo.match(/\p{L}/gu) || [];
	const maiusculas = letras.filter((c) => c !== c.toLowerCase() && c === c.toUpperCase());
	return { letras: letras.length, pct: letras.length ? (maiusculas.length / letras.length) * 100 : 0 };
}

function ehZalgo(texto) {
	texto = String(texto).normalize("NFC");
	const total = (texto.match(RE_COMBINANTES) || []).length;
	return total >= 10 || /[̀-ͯ҃-҉᪰-᫿᷀-᷿⃐-⃿︠-︯]{3,}/.test(texto);
}

const palavrasDe = (texto) =>
	normalizar(limparTruques(texto))
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.trim();

function palavraBloqueada(texto, lista = []) {
	const base = palavrasDe(texto);
	const versoes = new Set([base]);
	versoes.add(base.replace(/(?<!\S)\S(?: \S(?!\S)){2,}/gu, (letras) => letras.replace(/ /g, "")));
	for (const v of [...versoes]) versoes.add(v.replace(/(\p{L})\1{2,}/gu, "$1"));
	return (
		lista.find((item) => {
			const p = palavrasDe(item.palavra);
			if (p) return [...versoes].some((v) => ` ${v} `.includes(` ${p} `));
			const literal = String(item.palavra || "").trim();
			return !!literal && String(texto).includes(literal);
		}) || null
	);
}

const avisos = new Map();
const historicoSpam = new Map();
const ultimas = new Map();
const AVISO_EXPIRA_MS = 60 * 60 * 1000;

setInterval(() => {
	const agora = Date.now();
	for (const [k, v] of avisos) if (v.expira < agora) avisos.delete(k);
	for (const [k, v] of historicoSpam) if (!v.length || agora - v[v.length - 1].t > 120000) historicoSpam.delete(k);
	if (ultimas.size > 5000) ultimas.clear();
}, 5 * 60 * 1000).unref?.();

const NOMES = {
	anti_spam: "Anti-Spam",
	anti_convites: "Anti-Convites",
	emojis: "Controle de Emojis",
	anti_links: "Anti-Links",
	anti_mencoes: "Anti-Menções",
	duplicado: "Texto Duplicado",
	caps: "Anti-Caps",
	zalgo: "Anti-Zalgo",
	palavras: "Palavra Bloqueada",
};

function imune(member, cfg, regra, channelId) {
	if (!member) return true;
	if (ehWhitelistGlobalMembro(member, "moderacao")) return true;
	const cargos = [...(cfg.cargos_imunes || []), ...(regra.cargos_imunes || [])];
	if (cargos.some((id) => member.roles.cache.has(id))) return true;
	return (regra.canais_permitidos || []).includes(channelId);
}

async function avaliar(message, cfg, { edicao = false } = {}) {
	const r = cfg.regras || {};
	const texto = message.content || "";
	const canal = message.channel?.parentId && message.channel.isThread?.() ? message.channel.parentId : message.channelId;
	const ok = (chave) => r[chave]?.ativo && !imune(message.member, cfg, r[chave], canal);

	if (ok("palavras")) {
		const achada = palavraBloqueada(texto, r.palavras.lista);
		if (achada) {
			return {
				regra: "palavras",
				motivo: "usou uma palavra bloqueada",
				config: {
					...r.palavras,
					punicao: achada.punicao || r.palavras.punicao,
					avisos: achada.avisos ?? r.palavras.avisos,
				},
				extra: { palavra: achada.palavra },
			};
		}
		const padrao = regexBloqueada(texto, r.palavras.regex_patterns);
		if (padrao !== null) {
			return {
				regra: "palavras",
				motivo: "enviou conteúdo bloqueado por uma expressão regular",
				config: r.palavras,
				extra: { regex: padrao },
			};
		}
	}

	if (ok("anti_convites")) {
		const codigos = convites(texto);
		if (codigos.length) {
			let externos = codigos;
			if (r.anti_convites.permitir_proprios) {
				const proprios = await message.guild.invites
					.fetch()
					.then((c) => new Set(c.map((i) => i.code.toLowerCase())))
					.catch(() => new Set());
				if (message.guild.vanityURLCode) proprios.add(message.guild.vanityURLCode.toLowerCase());
				externos = codigos.filter((c) => !proprios.has(c));
			}
			if (externos.length) return { regra: "anti_convites", motivo: "enviou convite de outro servidor", config: r.anti_convites };
		}
	}

	if (ok("anti_links")) {
		const bloqueados = hostsDosLinks(texto).filter((h) => !hostPermitido(h, r.anti_links.links_permitidos));
		if (bloqueados.length) return { regra: "anti_links", motivo: "enviou um link não permitido", config: r.anti_links };
	}

	if (ok("anti_mencoes")) {
		const mencoes = message.mentions.users.size + message.mentions.roles.size + (message.mentions.everyone ? 1 : 0);
		if (mencoes > r.anti_mencoes.limite) {
			return { regra: "anti_mencoes", motivo: `mencionou demais (${mencoes}/${r.anti_mencoes.limite})`, config: r.anti_mencoes };
		}
	}

	if (ok("emojis")) {
		const n = contarEmojis(texto);
		if (n > r.emojis.limite) return { regra: "emojis", motivo: `usou emojis demais (${n}/${r.emojis.limite})`, config: r.emojis };
	}

	if (ok("caps")) {
		const { letras, pct } = porcentagemCaps(texto);
		if (letras >= r.caps.minimo_letras && pct > r.caps.porcentagem) {
			return { regra: "caps", motivo: "escreveu tudo em maiúsculas", config: r.caps };
		}
	}

	if (ok("zalgo") && ehZalgo(texto)) {
		return { regra: "zalgo", motivo: "usou texto zalgo", config: r.zalgo };
	}

	if (!edicao && ok("duplicado") && texto.trim()) {
		const chave = `${message.guildId}:${message.author.id}`;
		const ant = ultimas.get(chave);
		const igual = ant && normalizar(ant.texto).trim() === normalizar(texto).trim();
		const n = igual ? ant.n + 1 : 1;
		ultimas.set(chave, { texto, n });
		if (n >= r.duplicado.seguidas) {
			ultimas.set(chave, { texto, n: 0 });
			return { regra: "duplicado", motivo: "repetiu a mesma mensagem", config: r.duplicado };
		}
	}

	if (!edicao && ok("anti_spam")) {
		const chave = `${message.guildId}:${message.author.id}`;
		const janela = r.anti_spam.periodo * 1000;
		const agora = Date.now();
		const lista = (historicoSpam.get(chave) || []).filter((x) => agora - x.t <= janela);
		lista.push({ t: agora, id: message.id, canal: message.channelId });
		historicoSpam.set(chave, lista);
		if (lista.length >= r.anti_spam.max_mensagens) {
			historicoSpam.set(chave, []);
			return { regra: "anti_spam", motivo: "enviou mensagens rápido demais", config: r.anti_spam, extra: { mensagens: lista } };
		}
	}
	return null;
}

const pegarCor = async () => {
	const hex = await cacheManager.getEmbedColor().catch(() => null);
	return hex ? parseInt(String(hex).replace("#", ""), 16) : 0xffffff;
};

const NOMES_PUNICAO = { delete: "Mensagem apagada", timeout: "Castigo", kick: "Expulsão", ban: "Banimento" };

async function aplicarPunicao(member, regra, motivo) {
	const razao = `[Automod] ${NOMES[regra.chave]}: ${motivo}`;
	switch (regra.punicao) {
		case "timeout": {
			if (!member.moderatable) return false;
			const duracao = Math.min(40320, Math.max(1, Number(regra.duracao_timeout) || 10));
			const fimPrevisto = Date.now() + duracao * 60 * 1000;
			const atualizado = await member.timeout(duracao * 60 * 1000, razao);
			return { duracao, terminaEm: Math.floor((atualizado?.communicationDisabledUntilTimestamp || fimPrevisto) / 1000) };
		}
		case "kick":
			if (!member.kickable) return false;
			await member.kick(razao);
			return true;
		case "ban":
			if (!member.bannable) return false;
			await member.ban({ reason: razao, deleteMessageSeconds: 60 * 60 });
			return true;
		default:
			return true;
	}
}

async function registrarEstatistica(guildID, punidoId) {
	const hoje = new Date().toISOString().slice(0, 10);
	await moderacaoconfig
		.updateOne({ guildID, "estatisticas.dia": { $ne: hoje } }, { $set: { estatisticas: { dia: hoje, acoes: 0, punidos: [] } } })
		.catch(() => {});
	await moderacaoconfig
		.updateOne(
			{ guildID },
			{ $inc: { "estatisticas.acoes": 1 }, ...(punidoId ? { $addToSet: { "estatisticas.punidos": punidoId } } : {}) }
		)
		.catch(() => {});
}

async function enviarLog(message, cfg, { regra, motivo, acao, extra, cor }) {
	if (!cfg.logs?.ativo || !cfg.logs.canal) return;
	const canal = message.guild.channels.cache.get(cfg.logs.canal);
	if (!canal?.isTextBased?.()) return;
	const conteudo = (message.content || "").slice(0, 900);
	await canal
		.send(
			payloadV2(
				containerLog({
					cor: corLog("punicao"),
					titulo: `${message.guild.name} - Automod`,
					campos: [
						{ nome: `${emoji("users")} Membro`, valor: `${message.author}\n\`${message.author.username}\`` },
						{ nome: `${emoji("protecao")} Regra`, valor: `${NOMES[regra]} — ${motivo}` },
						{ nome: `${emoji("ban")} Ação`, valor: acao },
						{ nome: `${emoji("channel")} Canal`, valor: `<#${message.channelId}>` },
						extra?.palavra ? { nome: `${emoji("motivo")} Palavra`, valor: `||${extra.palavra}||` } : null,
						extra?.regex ? { nome: `${emoji("motivo")} Regex`, valor: `\`${extra.regex.replace(/`/g, "ˋ")}\`` } : null,
						conteudo ? { nome: `${emoji("msg")} Mensagem`, valor: escapeMarkdown(conteudo) } : null,
					].filter(Boolean),
					thumbnail: message.author.displayAvatarURL({ size: 128 }),
					rodape: `${message.guild.name} ©`,
					timestamp: true,
					textoPequeno: true,
				})
			)
		)
		.catch(() => {});
}

const REGRAS_FLOOD = new Set(["anti_spam", "duplicado"]);
const REGRAS_REPETIDAS = new Set(["anti_spam", "duplicado", "anti_mencoes"]);
const JANELA_FLOOD_MS = 2 * 60 * 1000;

async function limparFlood(message, violacao) {
	const ids = new Set([message.id]);
	for (const m of violacao.extra?.mensagens || []) if (m.canal === message.channelId) ids.add(m.id);
	const recentes = await message.channel.messages?.fetch({ limit: 100 }).catch(() => null);
	const limite = Date.now() - JANELA_FLOOD_MS;
	for (const m of recentes?.values() || []) {
		if (m.author?.id === message.author.id && m.createdTimestamp >= limite) ids.add(m.id);
	}
	const lista = [...ids];
	const apagadas = await message.channel
		.bulkDelete(lista, true)
		.then((c) => c?.size ?? lista.length)
		.catch(async () => {
			await Promise.all(lista.map((id) => message.channel.messages?.delete(id).catch(() => {})));
			return lista.length;
		});
	return Math.max(1, apagadas);
}

async function avisarNoCanal(message, texto, cor) {
	const aviso = await message.channel
		.send({
			components: [new ContainerBuilder().setAccentColor(cor).addTextDisplayComponents(new TextDisplayBuilder().setContent(texto.split("\n").map((linha) => `-# ${linha.replace(/^>\s?/, "")}`).join("\n")))],
			flags: MessageFlags.IsComponentsV2,
			allowedMentions: { users: [message.author.id] },
		})
		.catch(() => null);
	if (aviso) setTimeout(() => aviso.delete().catch(() => {}), 7000);
}

async function processarMensagem(client, message, opcoes = {}) {
	if (!message?.guild || !message.author || message.author.bot || message.webhookId) return false;
	if (!message.member) message.member = await message.guild.members.fetch(message.author.id).catch(() => null);
	if (!message.member) return false;

	const cfg = await obterConfig(message.guild.id);
	if (!cfg?.ativo) return false;

	const violacao = await avaliar(message, cfg, opcoes);
	if (!violacao) return false;

	const regra = { ...violacao.config, chave: violacao.regra };
	const cor = await pegarCor();

	const flood = REGRAS_FLOOD.has(violacao.regra);
	let apagadas = 1;
	if (flood) {
		apagadas = await limparFlood(message, violacao);
	} else {
		await message.delete().catch(() => {});
	}

	if (REGRAS_REPETIDAS.has(violacao.regra) && !reservarPunicao(message.guild.id, message.author.id, "moderacao")) return true;

	const chave = `${message.guild.id}:${message.author.id}:${violacao.regra}`;
	const atual = avisos.get(chave);
	const n = (atual && atual.expira > Date.now() ? atual.n : 0) + 1;
	const limiteAvisos = Math.max(0, Number(regra.avisos) || 0);

	let acao;
	if (regra.punicao !== "delete" && n > limiteAvisos) {
		avisos.delete(chave);
		const aplicou = await aplicarPunicao(message.member, regra, violacao.motivo).catch(() => false);
		const tempoCastigo = aplicou?.terminaEm ? ` por **${aplicou.duracao} min** · termina <t:${aplicou.terminaEm}:R> (<t:${aplicou.terminaEm}:f>)` : "";
		acao = aplicou
			? `${NOMES_PUNICAO[regra.punicao]}${tempoCastigo}`
			: `${NOMES_PUNICAO[regra.punicao]} falhou (sem permissão/hierarquia)`;
		await avisarNoCanal(
			message,
			aplicou
				? `> ${emoji("ban")} ${message.author} recebeu **${NOMES_PUNICAO[regra.punicao].toLowerCase()}**${tempoCastigo} por **${NOMES[violacao.regra]}** — ${violacao.motivo}.`
				: `> ${emoji("alerta")} A mensagem de ${message.author} foi apagada por **${NOMES[violacao.regra]}**, mas não foi possível aplicar **${NOMES_PUNICAO[regra.punicao].toLowerCase()}** (permissão ou hierarquia).`,
			cor
		);
		await registrarEstatistica(message.guild.id, aplicou ? message.author.id : null);
	} else {
		avisos.set(chave, { n, expira: Date.now() + AVISO_EXPIRA_MS });
		const restante = regra.punicao === "delete" ? "" : ` · aviso **${n}/${limiteAvisos}**`;
		acao = `${flood ? `${apagadas} mensagens apagadas` : "Mensagem apagada"}${restante ? ` (aviso ${n}/${limiteAvisos})` : ""}`;
		if (!flood) {
			await avisarNoCanal(message, `> ${emoji("alerta")} ${message.author}, sua mensagem foi apagada: ${violacao.motivo}${restante}.`, cor);
		}
		await registrarEstatistica(message.guild.id, null);
		if (restante) {
			await require("../eventos/eventosLogsExtras").registrarAdvertencia(client, message, {
				regra: NOMES[violacao.regra],
				motivo: violacao.motivo,
				aviso: n,
				limite: limiteAvisos,
			});
		}
	}
	if (flood && regra.punicao !== "delete" && n > limiteAvisos) acao = `${apagadas} mensagens apagadas · ${acao}`;

	await enviarLog(message, cfg, { regra: violacao.regra, motivo: violacao.motivo, acao, extra: violacao.extra, cor });
	return true;
}

module.exports = {
	processarMensagem,
	obterConfig,
	invalidarConfig,
	_detectores: { convites, hostsDosLinks, hostPermitido, contarEmojis, porcentagemCaps, ehZalgo, palavraBloqueada },
	NOMES,
};
