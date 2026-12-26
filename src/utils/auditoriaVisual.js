const { AuditLogEvent: E, PermissionsBitField } = require("discord.js");
const auditoriaregistro = require("../database/models/auditoriaregistro");
const auditoriaconfig = require("../database/models/auditoriaconfig");
const { getEmoji } = require("./cache");
const { ACOES, AGREGADAS, CASTIGO, CAMPOS } = require("./historicoAuditoria");

const PADRAO_REGISTRO = [
	"### {emoji_acao} {acao}",
	"{quem} · {como}",
	"{emoji:channel} {local}",
	"{emoji:lock} Permissão de {permissao_de}",
	"{emoji:add} {adicionado}",
	"{emoji:rem} {removido}",
	"{mudancas}",
	"{conteudo}",
	"{emoji:protecao} Regra: {regra}",
	"{emoji:motivo} {motivo}",
	"-# {data} · {relativo}",
].join("\n");

const VARIAVEIS = [
	["emoji_acao", "Emoji do tipo de ação"],
	["acao", "Nome da ação"],
	["quem", "Quem fez e quem sofreu, juntos"],
	["autor", "Quem fez"],
	["data", "Data e hora"],
	["relativo", "Há quanto tempo"],
	["emoji_alvo", "Emoji de quem ou do que sofreu a ação"],
	["alvo_tipo", "Em quem, Canal ou Cargo"],
	["como", "Se foi manual, pelo bot, pelo painel ou automático"],
	["alvo", "Quem ou o que sofreu a ação"],
	["local", "Canal e quantidade, juntos"],
	["canal", "Canal onde aconteceu"],
	["permissao_de", "De quem é a permissão mudada"],
	["adicionado", "Cargos ou permissões adicionados"],
	["removido", "Cargos ou permissões removidos"],
	["mudancas", "O que mudou (antes e depois)"],
	["conteudo", "Texto das mensagens apagadas"],
	["regra", "Regra do AutoMod"],
	["quantidade", "Quantidade, quando for mais de uma"],
	["motivo", "Motivo informado"],
	["detalhes", "Todos os detalhes juntos"],
];
const OPCIONAIS = ["emoji_alvo", "alvo_tipo", "alvo", "local", "canal", "permissao_de", "adicionado", "removido", "mudancas", "conteudo", "regra", "quantidade", "motivo", "detalhes"];

const EMOJIS = {
	[E.GuildUpdate]: "{emoji:config}",
	[E.ChannelCreate]: "{emoji:add}",
	[E.ChannelUpdate]: "{emoji:edit}",
	[E.ChannelDelete]: "{emoji:trash}",
	[E.ChannelOverwriteCreate]: "{emoji:lock}",
	[E.ChannelOverwriteUpdate]: "{emoji:lock}",
	[E.ChannelOverwriteDelete]: "{emoji:unlock}",
	[E.MemberKick]: "👢",
	[E.MemberPrune]: "🧹",
	[E.MemberBanAdd]: "{emoji:ban}",
	[E.MemberBanRemove]: "{emoji:unlock}",
	[E.MemberUpdate]: "{emoji:edit}",
	[E.MemberRoleUpdate]: "{emoji:transfer}",
	[E.MemberMove]: "{emoji:transfer}",
	[E.MemberDisconnect]: "📴",
	[E.BotAdd]: "🤖",
	[E.RoleCreate]: "{emoji:add}",
	[E.RoleUpdate]: "{emoji:edit}",
	[E.RoleDelete]: "{emoji:trash}",
	[E.InviteCreate]: "{emoji:link}",
	[E.InviteUpdate]: "{emoji:link}",
	[E.InviteDelete]: "{emoji:link}",
	[E.WebhookCreate]: "🪝",
	[E.WebhookUpdate]: "🪝",
	[E.WebhookDelete]: "🪝",
	[E.EmojiCreate]: "😀",
	[E.EmojiUpdate]: "😀",
	[E.EmojiDelete]: "😀",
	[E.MessageDelete]: "{emoji:trash}",
	[E.MessageBulkDelete]: "🧹",
	[E.MessagePin]: "{emoji:pin}",
	[E.MessageUnpin]: "{emoji:pin}",
	[E.StickerCreate]: "🏷️",
	[E.StickerUpdate]: "🏷️",
	[E.StickerDelete]: "🏷️",
	[E.GuildScheduledEventCreate]: "{emoji:data}",
	[E.GuildScheduledEventUpdate]: "{emoji:data}",
	[E.GuildScheduledEventDelete]: "{emoji:data}",
	[E.ThreadCreate]: "🧵",
	[E.ThreadUpdate]: "🧵",
	[E.ThreadDelete]: "🧵",
	[E.ApplicationCommandPermissionUpdate]: "{emoji:lock}",
	[E.StageInstanceCreate]: "🎙️",
	[E.StageInstanceUpdate]: "🎙️",
	[E.StageInstanceDelete]: "🎙️",
	[E.VoiceChannelStatusCreate]: "{emoji:voz}",
	[E.VoiceChannelStatusDelete]: "{emoji:voz}",
	[E.SoundboardSoundCreate]: "🎵",
	[E.SoundboardSoundUpdate]: "🎵",
	[E.SoundboardSoundDelete]: "🎵",
	[E.AutoModerationRuleCreate]: "{emoji:protecao}",
	[E.AutoModerationRuleUpdate]: "{emoji:protecao}",
	[E.AutoModerationRuleDelete]: "{emoji:protecao}",
	[E.AutoModerationQuarantineUser]: "{emoji:protecao}",
	[E.OnboardingPromptCreate]: "👋",
	[E.OnboardingPromptUpdate]: "👋",
	[E.OnboardingPromptDelete]: "👋",
	[E.OnboardingCreate]: "👋",
	[E.OnboardingUpdate]: "👋",
	[E.HomeSettingsCreate]: "{emoji:home}",
	[E.HomeSettingsUpdate]: "{emoji:home}",
	[E.AutoModerationBlockMessage]: "{emoji:protecao}",
	[E.AutoModerationFlagToChannel]: "{emoji:flag}",
	[E.AutoModerationUserCommunicationDisabled]: "{emoji:protecao}",
};
const TIPOS = {
	...Object.fromEntries(Object.entries(ACOES).map(([k, [nome, , categoria]]) => [k, { nome, categoria, emoji: EMOJIS[k] || "🧩" }])),
	castigo: { nome: "Membro castigado", categoria: "punicoes", emoji: "{emoji:relogio}" },
	castigo_fim: { nome: "Castigo removido", categoria: "punicoes", emoji: "{emoji:certo}" },
	mutado: { nome: "Membro mutado na call", categoria: "membros", emoji: "🔇" },
	desmutado: { nome: "Membro desmutado na call", categoria: "membros", emoji: "{emoji:voice}" },
	ensurdecido: { nome: "Membro ensurdecido na call", categoria: "membros", emoji: "🙉" },
	ouvindo: { nome: "Fone do membro religado", categoria: "membros", emoji: "🎧" },
	apelido: { nome: "Apelido alterado", categoria: "membros", emoji: "{emoji:edit}" },
	cargo_dado: { nome: "Cargo adicionado ao membro", categoria: "cargos", emoji: "{emoji:add}" },
	cargo_tirado: { nome: "Cargo removido do membro", categoria: "cargos", emoji: "{emoji:rem}" },
};
const EMOJI_ALVO = { Membro: "{emoji:users}", Bot: "🤖", Canal: "{emoji:channel}", Cargo: "{emoji:staff}" };
const APAGA = new Set([E.ChannelDelete, E.RoleDelete, E.ThreadDelete]);
const VIAS = { manual: "manual", bot: "pelo bot", painel: "pelo painel", automatico: "automático" };
const APAGADO = "(apagado)";

const resolverEmoji = (v) => String(v || "").replace(/\{emoji:([\w-]{1,40})\}/g, (_, n) => getEmoji(n));

let cacheConfig = { valor: null, em: 0 };
async function configVisual(guildID) {
	if (cacheConfig.valor && Date.now() - cacheConfig.em < 30_000) return cacheConfig.valor;
	const doc = await auditoriaconfig.findOne({ guildID }).lean();
	cacheConfig = { valor: { tipos: doc?.tipos || {}, foto: doc?.foto || "autor" }, em: Date.now() };
	return cacheConfig.valor;
}
const invalidarTipos = () => {
	cacheConfig = { valor: null, em: 0 };
};

function limparTipos(bruto) {
	const limpos = {};
	for (const [chave, v] of Object.entries(bruto && typeof bruto === "object" ? bruto : {})) {
		if (!Object.hasOwn(TIPOS, chave) || !v) continue;
		const nome = String(v.nome ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
		const texto = String(v.emoji ?? "").trim();
		const emoji = /^(<a?:\w{2,32}:\d{17,20}>|\{emoji:[\w-]{1,40}\})$/.test(texto) || (texto.length <= 16 && /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(texto)) ? texto : "";
		const item = { ...(nome && nome !== TIPOS[chave].nome ? { nome } : {}), ...(emoji && emoji !== TIPOS[chave].emoji ? { emoji } : {}) };
		if (Object.keys(item).length) limpos[chave] = item;
	}
	return limpos;
}

function tipoDoRegistro(r) {
	const mudou = (k) => r.mudancas?.find((c) => c.k === k);
	if (r.acao === E.MemberUpdate) {
		if (mudou(CASTIGO)) return mudou(CASTIGO).d ? "castigo" : "castigo_fim";
		if (mudou("mute")) return mudou("mute").d ? "mutado" : "desmutado";
		if (mudou("deaf")) return mudou("deaf").d ? "ensurdecido" : "ouvindo";
		if (mudou("nick")) return "apelido";
	}
	if (r.acao === E.MemberRoleUpdate) {
		if (mudou("$add") && !mudou("$remove")) return "cargo_dado";
		if (mudou("$remove") && !mudou("$add")) return "cargo_tirado";
	}
	return String(r.acao);
}

const tipoAlvo = (r) => ACOES[r.acao]?.[1] || "";
const CANAIS = new Set(["parent_id", "channel_id", "afk_channel_id", "system_channel_id", "rules_channel_id", "public_updates_channel_id"]);
const IMAGENS = new Set(["icon_hash", "banner_hash", "splash_hash", "avatar_hash", "image_hash"]);
const SEGUNDOS = new Set(["rate_limit_per_user", "default_thread_rate_limit_per_user", "max_age", "afk_timeout"]);
const MINUTOS = new Set(["default_auto_archive_duration", "auto_archive_duration"]);
const TIPOS_CANAL = { 0: "Texto", 2: "Voz", 4: "Categoria", 5: "Anúncios", 13: "Palco", 14: "Diretório", 15: "Fórum", 16: "Mídia" };
const CRIA = new Set([E.ChannelCreate, E.RoleCreate, E.ThreadCreate]);
const ehPessoa = (tipo) => tipo === "Membro" || tipo === "Bot";
const semCanal = new Set();
const semUsuario = new Set();

async function carregarNomes(guild, registros) {
	const canais = new Map();
	const cargos = new Map();
	const pessoas = new Map();
	const juntar = (mapa, id, nome) => id && mapa.set(id, mapa.get(id) || nome || "");
	for (const r of registros) {
		const tipo = tipoAlvo(r);
		juntar(canais, r.canalID, r.canalNome);
		juntar(canais, r.origemID, r.origemNome);
		for (const msg of r.mensagens || []) juntar(pessoas, msg.autorID, "");
		for (const c of r.mudancas || []) {
			if (CANAIS.has(c.k)) [c.a, c.d].forEach((id) => juntar(canais, id, ""));
			if (c.k === "owner_id") [c.a, c.d].forEach((id) => juntar(pessoas, id, ""));
		}
		if (tipo === "Canal") juntar(canais, r.alvoID, r.alvoNome);
		if (tipo === "Cargo") juntar(cargos, r.alvoID, r.alvoNome);
		if (ehPessoa(tipo)) juntar(pessoas, r.alvoID, "");
		juntar(pessoas, r.executorID, "");
		juntar(r.outroTipo === "membro" ? pessoas : cargos, r.outroID, r.outroNome);
		for (const c of r.mudancas || []) if (["$add", "$remove"].includes(c.k)) for (const x of c.d || []) juntar(cargos, x.id, x.name);
	}
	const canalVivo = async (id) => {
		if (guild.channels.cache.has(id)) return guild.channels.cache.get(id);
		if (semCanal.has(id)) return null;
		return guild.channels.fetch(id).catch((e) => {
			if (e?.code === 10003) semCanal.add(id);
			return null;
		});
	};
	const faltando = [];
	const nomes = { canais: new Map(), cargos: new Map(), pessoas: new Map() };
	await Promise.all([
		...[...canais].map(async ([id, nome]) => {
			const vivo = await canalVivo(id);
			nomes.canais.set(id, { nome: vivo?.name || nome, vivo: !!vivo });
			if (!vivo && !nome) faltando.push(id);
		}),
		...[...pessoas.keys()].map(async (id) => {
			const membro = guild.members.cache.get(id);
			const user = membro?.user || (semUsuario.has(id) ? null : await guild.client.users.fetch(id).catch((e) => void (e?.code === 10013 && semUsuario.add(id))));
			nomes.pessoas.set(id, { nome: user?.username || "", vivo: !!membro, avatar: user?.displayAvatarURL?.({ size: 64 }) || null });
		}),
	]);
	for (const [id, nome] of cargos) {
		const vivo = guild.roles.cache.get(id);
		const cor = vivo?.colors?.primaryColor || 0;
		nomes.cargos.set(id, { nome: vivo?.name || nome, vivo: !!vivo, cor: cor ? `#${cor.toString(16).padStart(6, "0")}` : "" });
		if (!vivo && !nome) faltando.push(id);
	}
	if (faltando.length) {
		const antigos = await auditoriaregistro
			.find({ guildID: guild.id, $or: [{ alvoID: { $in: faltando }, alvoNome: { $nin: ["", null] } }, { canalID: { $in: faltando }, canalNome: { $nin: ["", null] } }, { outroID: { $in: faltando }, outroNome: { $nin: ["", null] } }] })
			.sort({ em: -1 })
			.limit(200)
			.lean();
		for (const id of faltando) {
			const achou = antigos.map((r) => (r.alvoID === id && r.alvoNome) || (r.canalID === id && r.canalNome) || (r.outroID === id && r.outroNome)).find(Boolean);
			const item = nomes.canais.get(id) || nomes.cargos.get(id);
			if (achou && item) item.nome = achou;
		}
	}
	return nomes;
}

const semMarcas = (s) => String(s).replace(/[\n`*_~|<>]/g, " ").trim();

const semRisco = (s) => String(s).replace(/([\\*_~`|>#\[\]()-])/g, "\\$1");

function formatoDiscord(nomes) {
	const morto = (sinal, item, vazio) => (item?.nome ? `**${sinal}${semMarcas(item.nome)}** ${APAGADO}` : vazio);
	return {
		pessoa: (id) => {
			const p = nomes.pessoas.get(id);
			return !p || p.vivo || !p.nome ? `<@${id}>` : `**@${semMarcas(p.nome)}**`;
		},
		canal: (id) => (nomes.canais.get(id)?.vivo ? `<#${id}>` : morto("#", nomes.canais.get(id), "**Canal apagado**")),
		cargo: (id) => (nomes.cargos.get(id)?.vivo ? `<@&${id}>` : morto("@", nomes.cargos.get(id), "**Cargo apagado**")),
		data: (v) => `<t:${Math.floor(new Date(v).getTime() / 1000)}:f>`,
	};
}

const formatoPainel = (fuso) => ({
	pessoa: (id) => `<@${id}>`,
	canal: (id) => `<#${id}>`,
	cargo: (id) => `<@&${id}>`,
	data: (v) => new Date(v).toLocaleString("pt-BR", { timeZone: fuso, dateStyle: "short", timeStyle: "short" }),
});

function referencias(nomes) {
	const refs = {};
	for (const [sinal, mapa] of [["@", nomes.pessoas], ["#", nomes.canais], ["@&", nomes.cargos]])
		for (const [id, x] of mapa) refs[`${sinal}${id}`] = { nome: x.nome || "", vivo: x.vivo, ...(x.avatar ? { avatar: x.avatar } : {}), ...(x.cor ? { cor: x.cor } : {}) };
	return refs;
}

const nomePermissao = (p) => global.traduzir_pt?.(p) || p;
const permissoesDe = (v) => {
	try {
		return new PermissionsBitField(BigInt(v || 0)).toArray();
	} catch {
		return [];
	}
};

function permissoesMudadas(antes, depois) {
	const a = permissoesDe(antes);
	const d = permissoesDe(depois);
	const lista = (l) => `${l.slice(0, 8).map(nomePermissao).join(", ")}${l.length > 8 ? ` e mais ${l.length - 8}` : ""}`;
	return [lista(d.filter((p) => !a.includes(p))), lista(a.filter((p) => !d.includes(p)))];
}

function tempo(s) {
	const partes = [[86_400, "dia", "dias"], [3600, "hora", "horas"], [60, "minuto", "minutos"], [1, "segundo", "segundos"]];
	const [tam, um, varios] = partes.find(([t]) => s >= t && s % t === 0) || partes[3];
	const n = s / tam;
	return `${n} ${n === 1 ? um : varios}`;
}

function valor(k, v, fmt, acao) {
	if (IMAGENS.has(k)) return v ? "imagem nova" : "sem imagem";
	if (k === "max_age" && Number(v) === 0) return "nunca expira";
	if (k === "max_uses" && Number(v) === 0) return "sem limite";
	if (k === "user_limit" && Number(v) === 0) return "sem limite";
	if (v === null || v === undefined || v === "") return "nenhum";
	if (typeof v === "boolean") return v ? "sim" : "não";
	if (k === "color") return Number(v) ? `#${Number(v).toString(16).padStart(6, "0")}` : "sem cor";
	if (k === CASTIGO) return fmt.data(v);
	if (CANAIS.has(k)) return fmt.canal(String(v));
	if (k === "owner_id") return fmt.pessoa(String(v));
	if (SEGUNDOS.has(k)) return Number(v) ? tempo(Number(v)) : "desligado";
	if (MINUTOS.has(k)) return tempo(Number(v) * 60);
	if (k === "bitrate") return `${Math.round(Number(v) / 1000)} kbps`;
	if (k === "type") return acao >= 10 && acao <= 15 ? TIPOS_CANAL[v] || String(v) : String(v);
	return semMarcas(v).slice(0, 80);
}

function contar(r) {
	const n = r.quantidade;
	if ([E.MessageDelete, E.MessageBulkDelete].includes(r.acao)) return `${n} mensagens`;
	return AGREGADAS.has(r.acao) || r.acao === E.MemberPrune ? `${n} pessoas` : `${n} vezes`;
}

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
function textoMensagens(d, acao) {
	const linhas = d.mensagens.slice(-3).map((m) => {
		const partes = [m.texto && `“${semRisco(m.texto.length > 120 ? `${m.texto.slice(0, 120).trim()}…` : m.texto)}”`, m.anexos && `${plural(m.anexos, "arquivo", "arquivos")}`].filter(Boolean).join(" + ");
		return `> ${acao === E.MessageBulkDelete ? `${m.autor}: ` : ""}${partes}`;
	});
	const resto = d.mensagens.length - linhas.length;
	return [...linhas, resto > 0 && `> -# e mais ${plural(resto, "mensagem", "mensagens")}`.replace("-# ", "")].filter(Boolean).join("\n");
}

function descrever(r, fmt, tipos = {}) {
	const chave = tipoDoRegistro(r);
	const base = TIPOS[chave] || { nome: "Ação", emoji: "{emoji:info}", categoria: "servidor" };
	const tipo = tipoAlvo(r);
	const agregada = AGREGADAS.has(r.acao);
	const apagado = APAGA.has(r.acao);
	let alvo = "";
	if (agregada && !r.alvoID) alvo = `${r.quantidade || 1} ${(r.quantidade || 1) === 1 ? "pessoa" : "pessoas"}`;
	else if (tipo && r.alvoID) {
		if (ehPessoa(tipo)) alvo = fmt.pessoa(r.alvoID);
		else if (tipo === "Canal") alvo = fmt.canal(r.alvoID);
		else if (tipo === "Cargo") alvo = fmt.cargo(r.alvoID);
		else alvo = semMarcas(r.alvoNome || r.alvoID);
		if (apagado) alvo = alvo.replace(` ${APAGADO}`, "");
	}
	const mais = [];
	const menos = [];
	const mudancas = [];
	const rotular = (rotulo, [entrou, saiu]) => {
		if (entrou) mais.push(`${rotulo}: ${entrou}`);
		if (saiu) menos.push(`${rotulo}: ${saiu}`);
	};
	for (const c of apagado ? [] : r.mudancas || []) {
		if (c.k === "$add") mais.push((c.d || []).map((x) => fmt.cargo(x.id)).join(" "));
		else if (c.k === "$remove") menos.push((c.d || []).map((x) => fmt.cargo(x.id)).join(" "));
		else if (c.k === "allow") rotular("Permitido", permissoesMudadas(c.a, c.d));
		else if (c.k === "deny") rotular("Negado", permissoesMudadas(c.a, c.d));
		else if (c.k === "permissions") rotular("Permissões", permissoesMudadas(c.a, c.d));
		else if (["mute", "deaf"].includes(c.k)) continue;
		else if (c.k === CASTIGO) c.d && mudancas.push({ campo: "Até", antes: null, depois: fmt.data(c.d) });
		else if (c.k === "name" && CRIA.has(r.acao)) continue;
		else if (c.k === "type" && !(r.acao >= 10 && r.acao <= 12)) continue;
		else if (CAMPOS[c.k] && !(c.a == null && (c.d === false || c.d === 0 || c.d === "" || c.d == null)))
			mudancas.push({ campo: CAMPOS[c.k], antes: c.a == null ? null : valor(c.k, c.a, fmt, r.acao), depois: valor(c.k, c.d, fmt, r.acao) });
	}
	const junta = (l) => l.filter(Boolean).join(" · ").slice(0, 300).replace(/<[^>]*$/, "…");
	return {
		chave,
		categoria: base.categoria,
		emoji: tipos[chave]?.emoji || base.emoji,
		acao: tipos[chave]?.nome || base.nome,
		apagou: apagado,
		emojiAlvo: alvo ? EMOJI_ALVO[tipo] || "{emoji:info}" : "",
		alvoTipo: alvo ? tipo || "Alvo" : "",
		alvoRotulo: !alvo ? "" : ehPessoa(tipo) || agregada ? "Em quem" : tipo || "Alvo",
		como: VIAS[r.via] || "",
		alvo,
		canal: r.canalID ? fmt.canal(r.canalID) : "",
		origem: r.origemID ? fmt.canal(r.origemID) : "",
		regra: r.regra ? semMarcas(r.regra) : "",
		mensagens: (r.mensagens || []).map((m) => ({ autor: fmt.pessoa(m.autorID), texto: semMarcas(m.texto || "").replace(/\s+/g, " ").slice(0, 500), anexos: m.anexos || 0 })),
		permissaoDe: !r.outroID ? "" : r.outroTipo === "membro" ? fmt.pessoa(r.outroID) : r.outroID === r.guildID ? "@everyone" : fmt.cargo(r.outroID),
		adicionado: junta(mais),
		removido: junta(menos),
		mudancas: mudancas.slice(0, 6),
		quantidade: r.quantidade > 1 && !(agregada && !r.alvoID) ? contar(r) : "",
		motivo: r.motivo ? semMarcas(r.motivo).replace(/\s+/g, " ").slice(0, 200) : "",
	};
}

function varsRegistro(r, fmt, tipos) {
	const d = descrever(r, fmt, tipos);
	const seg = Math.floor(new Date(r.em).getTime() / 1000);
	const mudancas = d.mudancas.map((m) => `${m.campo}: ${m.antes === null ? `**${m.depois}**` : `~~${m.antes}~~ ➜ **${m.depois}**`}`.replaceAll("****", "**"));
	const autor = r.executorID ? fmt.pessoa(r.executorID) : "Não identificado";
	const caminho = [d.origem, d.canal].filter(Boolean).join(" ➜ ");
	const detalhes = [
		d.canal && `Canal: ${d.canal}`,
		d.permissaoDe && `Permissão de: ${d.permissaoDe}`,
		d.adicionado && `Adicionado: ${d.adicionado}`,
		d.removido && `Removido: ${d.removido}`,
		mudancas.join(" · "),
		d.quantidade && `Quantidade: ${d.quantidade}`,
		d.motivo && `Motivo: ${d.motivo}`,
	];
	return {
		emoji_acao: resolverEmoji(d.emoji),
		acao: d.acao,
		autor,
		quem: d.alvo && r.alvoID !== r.executorID ? `Feito por ${autor} em ${d.alvo}` : `Feito por ${autor}`,
		local: [caminho, d.quantidade].filter(Boolean).join(" · "),
		conteudo: textoMensagens(d, r.acao),
		regra: d.regra,
		data: `<t:${seg}:d> <t:${seg}:t>`,
		relativo: `<t:${seg}:R>`,
		emoji_alvo: resolverEmoji(d.emojiAlvo),
		alvo_tipo: d.alvoRotulo,
		como: d.como,
		alvo: d.alvo,
		canal: d.canal,
		permissao_de: d.permissaoDe,
		adicionado: d.adicionado,
		removido: d.removido,
		mudancas: mudancas.map((x) => `> ${x}`).join("\n"),
		quantidade: d.quantidade,
		motivo: d.motivo,
		detalhes: detalhes.filter(Boolean).map((x) => `-# ${x}`).join("\n"),
	};
}

const VAZIA = "\u0001";
const CHEIA = "\u0002";
function montarRegistro(preencher, vars) {
	const marcadas = { ...vars };
	for (const k of OPCIONAIS) marcadas[k] = vars[k] ? `${CHEIA}${vars[k]}` : VAZIA;
	return preencher(marcadas)
		.split("\n")
		.filter((l) => !l.includes(VAZIA) || l.includes(CHEIA))
		.join("\n")
		.replace(/[\u0001\u0002]/g, "")
		.replace(/ · *$/gm, "")
		.replace(/\n{2,}/g, "\n")
		.trim()
		.slice(0, 700);
}

function exemplos() {
	const guildID = "1";
	const agora = Date.now();
	const nomes = {
		pessoas: new Map(),
		canais: new Map([["21", { nome: "geral", vivo: true }], ["22", { nome: "chat-antigo", vivo: false }]]),
		cargos: new Map([["31", { nome: "Membro", vivo: true }]]),
	};
	const base = { guildID, via: "manual", executorID: "2", alvoID: "3", quantidade: 1, mudancas: [], em: new Date(agora) };
	return [
		{ ...base, acao: E.MessageDelete, canalID: "22", quantidade: 2, mensagens: [{ autorID: "3", texto: "entra no meu servidor", anexos: 0 }, { autorID: "3", texto: "vem logo", anexos: 1 }] },
		{ ...base, acao: E.MemberUpdate, via: "bot", mudancas: [{ k: CASTIGO, a: null, d: new Date(agora + 3_600_000).toISOString() }], motivo: "Spam no chat" },
		{ ...base, acao: E.MemberRoleUpdate, mudancas: [{ k: "$add", d: [{ id: "31", name: "Membro" }] }] },
		{ ...base, acao: E.ChannelUpdate, alvoID: "21", mudancas: [{ k: "name", a: "chat", d: "geral" }, { k: "rate_limit_per_user", a: 0, d: 10 }] },
	].map((r) => ({ chave: tipoDoRegistro(r), vars: varsRegistro(r, formatoDiscord(nomes), {}) }));
}

module.exports = { PADRAO_REGISTRO, VARIAVEIS, OPCIONAIS, TIPOS, configVisual, invalidarTipos, limparTipos, tipoDoRegistro, carregarNomes, formatoDiscord, formatoPainel, referencias, descrever, varsRegistro, montarRegistro, exemplos };
