const { AuditLogEvent: E, PermissionFlagsBits } = require("discord.js");
const auditoriaregistro = require("../database/models/auditoriaregistro");
const { bans } = require("../database/models/banconfig");
const { castigo } = require("../database/models/castigoconfig");
const { lerMarca, autorDaVoz } = require("./autoria");

const DIAS = 90;
const POR_PAGINA = 5;
const DIA_MS = 86_400_000;
const JANELA_AUTOR_MS = 30_000;
const CASTIGO = "communication_disabled_until";
const AGREGADAS = new Set([E.MemberMove, E.MemberDisconnect]);

const ACOES = {
	[E.GuildUpdate]: ["Servidor atualizado", "", "servidor"],
	[E.ChannelCreate]: ["Canal criado", "Canal", "canais"],
	[E.ChannelUpdate]: ["Canal atualizado", "Canal", "canais"],
	[E.ChannelDelete]: ["Canal apagado", "Canal", "canais"],
	[E.ChannelOverwriteCreate]: ["Permissão de canal criada", "Canal", "canais"],
	[E.ChannelOverwriteUpdate]: ["Permissão de canal alterada", "Canal", "canais"],
	[E.ChannelOverwriteDelete]: ["Permissão de canal removida", "Canal", "canais"],
	[E.MemberKick]: ["Membro expulso", "Membro", "punicoes"],
	[E.MemberPrune]: ["Membros inativos removidos", "", "punicoes"],
	[E.MemberBanAdd]: ["Membro banido", "Membro", "punicoes"],
	[E.MemberBanRemove]: ["Banimento removido", "Membro", "punicoes"],
	[E.MemberUpdate]: ["Membro atualizado", "Membro", "membros"],
	[E.MemberRoleUpdate]: ["Cargos do membro alterados", "Membro", "cargos"],
	[E.MemberMove]: ["Membro movido de call", "Membro", "calls"],
	[E.MemberDisconnect]: ["Membro desconectado da call", "Membro", "calls"],
	[E.BotAdd]: ["Bot adicionado", "Bot", "servidor"],
	[E.RoleCreate]: ["Cargo criado", "Cargo", "cargos"],
	[E.RoleUpdate]: ["Cargo atualizado", "Cargo", "cargos"],
	[E.RoleDelete]: ["Cargo apagado", "Cargo", "cargos"],
	[E.InviteCreate]: ["Convite criado", "", "servidor"],
	[E.InviteUpdate]: ["Convite atualizado", "", "servidor"],
	[E.InviteDelete]: ["Convite apagado", "", "servidor"],
	[E.WebhookCreate]: ["Webhook criado", "Webhook", "servidor"],
	[E.WebhookUpdate]: ["Webhook atualizado", "Webhook", "servidor"],
	[E.WebhookDelete]: ["Webhook apagado", "Webhook", "servidor"],
	[E.EmojiCreate]: ["Emoji criado", "Emoji", "servidor"],
	[E.EmojiUpdate]: ["Emoji atualizado", "Emoji", "servidor"],
	[E.EmojiDelete]: ["Emoji apagado", "Emoji", "servidor"],
	[E.MessageDelete]: ["Mensagem apagada", "Membro", "mensagens"],
	[E.MessageBulkDelete]: ["Mensagens apagadas em massa", "Canal", "mensagens"],
	[E.MessagePin]: ["Mensagem fixada", "Membro", "mensagens"],
	[E.MessageUnpin]: ["Mensagem desafixada", "Membro", "mensagens"],
	[E.IntegrationCreate]: ["Integração adicionada", "Integração", "servidor"],
	[E.IntegrationUpdate]: ["Integração atualizada", "Integração", "servidor"],
	[E.IntegrationDelete]: ["Integração removida", "Integração", "servidor"],
	[E.StickerCreate]: ["Figurinha criada", "Figurinha", "servidor"],
	[E.StickerUpdate]: ["Figurinha atualizada", "Figurinha", "servidor"],
	[E.StickerDelete]: ["Figurinha apagada", "Figurinha", "servidor"],
	[E.GuildScheduledEventCreate]: ["Evento criado", "Evento", "servidor"],
	[E.GuildScheduledEventUpdate]: ["Evento atualizado", "Evento", "servidor"],
	[E.GuildScheduledEventDelete]: ["Evento cancelado", "Evento", "servidor"],
	[E.ThreadCreate]: ["Tópico criado", "Canal", "canais"],
	[E.ThreadUpdate]: ["Tópico atualizado", "Canal", "canais"],
	[E.ThreadDelete]: ["Tópico apagado", "Canal", "canais"],
	[E.StageInstanceCreate]: ["Palco iniciado", "Palco", "calls"],
	[E.StageInstanceUpdate]: ["Palco atualizado", "Palco", "calls"],
	[E.StageInstanceDelete]: ["Palco encerrado", "Palco", "calls"],
	[E.VoiceChannelStatusCreate]: ["Status da call alterado", "", "calls"],
	[E.VoiceChannelStatusDelete]: ["Status da call removido", "", "calls"],
	[E.SoundboardSoundCreate]: ["Som adicionado", "Som", "servidor"],
	[E.SoundboardSoundUpdate]: ["Som atualizado", "Som", "servidor"],
	[E.SoundboardSoundDelete]: ["Som apagado", "Som", "servidor"],
	[E.AutoModerationRuleCreate]: ["Regra do AutoMod criada", "Regra", "servidor"],
	[E.AutoModerationRuleUpdate]: ["Regra do AutoMod atualizada", "Regra", "servidor"],
	[E.AutoModerationRuleDelete]: ["Regra do AutoMod apagada", "Regra", "servidor"],
	[E.AutoModerationQuarantineUser]: ["Quarentena pelo AutoMod", "Membro", "punicoes"],
	[E.OnboardingPromptCreate]: ["Pergunta de entrada criada", "Pergunta", "servidor"],
	[E.OnboardingPromptUpdate]: ["Pergunta de entrada atualizada", "Pergunta", "servidor"],
	[E.OnboardingPromptDelete]: ["Pergunta de entrada apagada", "Pergunta", "servidor"],
	[E.OnboardingCreate]: ["Integração de novos membros criada", "", "servidor"],
	[E.OnboardingUpdate]: ["Integração de novos membros atualizada", "", "servidor"],
	[E.HomeSettingsCreate]: ["Guia do servidor criado", "", "servidor"],
	[E.HomeSettingsUpdate]: ["Guia do servidor atualizado", "", "servidor"],
	[E.ApplicationCommandPermissionUpdate]: ["Permissões de comando alteradas", "", "servidor"],
	[E.AutoModerationBlockMessage]: ["Mensagem bloqueada pelo AutoMod", "Membro", "punicoes"],
	[E.AutoModerationFlagToChannel]: ["Mensagem sinalizada pelo AutoMod", "Membro", "punicoes"],
	[E.AutoModerationUserCommunicationDisabled]: ["Castigo pelo AutoMod", "Membro", "punicoes"],
};
const CATEGORIAS = [
	{ value: "todas", label: "Todas as ações" },
	{ value: "cargos", label: "Cargos" },
	{ value: "canais", label: "Canais e permissões" },
	{ value: "calls", label: "Calls", description: "Mover e desconectar" },
	{ value: "membros", label: "Membros", description: "Apelido, mutar e ensurdecer" },
	{ value: "punicoes", label: "Punições", description: "Ban, unban, castigo, expulsão e AutoMod" },
	{ value: "mensagens", label: "Mensagens" },
	{ value: "servidor", label: "Servidor", description: "Convites, webhooks, emojis, bots e ajustes" },
];

const PERIODOS = [
	{ value: "90", label: "Últimos 90 dias", description: "Tudo o que está guardado" },
	{ value: "30", label: "Últimos 30 dias" },
	{ value: "7", label: "Últimos 7 dias" },
	{ value: "1", label: "Últimas 24 horas" },
];

const CAMPOS = {
	name: "Nome",
	nick: "Apelido",
	topic: "Tópico",
	nsfw: "+18",
	rate_limit_per_user: "Modo lento",
	user_limit: "Limite de pessoas",
	bitrate: "Qualidade",
	communication_disabled_until: "Castigo até",
	mute: "Mutado",
	deaf: "Ensurdecido",
	color: "Cor",
	hoist: "Separado na lista",
	mentionable: "Mencionável",
	code: "Código",
	max_uses: "Limite de usos",
	description: "Descrição",
	vanity_url_code: "Link personalizado",
	verification_level: "Nível de verificação",
	archived: "Arquivado",
	locked: "Trancado",
	type: "Tipo",
	parent_id: "Categoria",
	max_age: "Validade",
	temporary: "Membro temporário",
	channel_id: "Canal",
	owner_id: "Dono",
	afk_channel_id: "Canal de AFK",
	afk_timeout: "Tempo de AFK",
	system_channel_id: "Canal do sistema",
	rules_channel_id: "Canal de regras",
	public_updates_channel_id: "Canal de avisos",
	default_auto_archive_duration: "Arquivar tópicos depois de",
	auto_archive_duration: "Arquivar depois de",
	default_thread_rate_limit_per_user: "Modo lento dos tópicos",
	rtc_region: "Região da call",
	icon_hash: "Ícone",
	banner_hash: "Banner",
	splash_hash: "Imagem do convite",
	avatar_hash: "Foto",
	image_hash: "Imagem",
	unicode_emoji: "Emoji do cargo",
	enabled: "Ativado",
	location: "Local",
	tags: "Emoji relacionado",
	volume: "Volume",
	title: "Título",
	bypasses_verification: "Ignora a verificação",
};

const PUNE = new Set([E.MemberKick, E.MemberBanAdd, E.MemberUpdate, E.MessageDelete]);
const arrumarMotivo = (s) =>
	s
		.replace(/ \| Banido por \S+$/, "")
		.replace(/^Castigo aplicado por \S+ - /, "")
		.replace(/^(Desbanido|Castigo removido) por \S+$/, "")
		.trim();

function autoria(entry, guild) {
	const executorID = entry.executorId || "";
	const motivo = String(entry.reason || "");
	if (!executorID || executorID !== guild.client?.user?.id) return { executorID, motivo: motivo.slice(0, 512), via: "manual" };
	const m = lerMarca(motivo);
	if (!m.autorID || (m.autorID === entry.targetId && PUNE.has(entry.action))) return { executorID, motivo: m.motivo.slice(0, 512), via: "automatico" };
	return { executorID: m.autorID, motivo: arrumarMotivo(m.motivo).slice(0, 512), via: m.via };
}

const curto = (v) => (typeof v === "string" ? v.slice(0, 300) : Array.isArray(v) ? v.slice(0, 30).map((x) => (x?.id ? { id: x.id, name: x.name } : x)) : v === undefined || typeof v === "object" ? null : v);

function comNomes(doc, guild) {
	const nomes = {
		origemNome: guild?.channels.cache.get(doc.origemID)?.name,
		canalNome: doc.canalNome || guild?.channels.cache.get(doc.canalID)?.name,
		outroNome: doc.outroNome || (doc.outroTipo === "membro" ? guild?.members.cache.get(doc.outroID)?.user.username : guild?.roles.cache.get(doc.outroID)?.name),
		alvoNome: doc.alvoNome || (ACOES[doc.acao]?.[1] === "Canal" ? guild?.channels.cache.get(doc.alvoID)?.name : undefined),
	};
	const { canalNome, outroNome, alvoNome, origemNome, ...resto } = doc;
	return { ...resto, ...Object.fromEntries(Object.entries(nomes).filter(([, v]) => v).map(([k, v]) => [k, String(v).slice(0, 100)])) };
}

function normalizar(entry, guild) {
	const extra = entry.extra || {};
	const overwrite = [E.ChannelOverwriteCreate, E.ChannelOverwriteUpdate, E.ChannelOverwriteDelete].includes(entry.action);
	const mudancas = (entry.changes || []).filter((c) => CAMPOS[c.key] || ["$add", "$remove", "allow", "deny", "permissions"].includes(c.key)).slice(0, 15);
	const doc = {
		guildID: guild.id,
		entryID: String(entry.id),
		acao: entry.action,
		...autoria(entry, guild),
		alvoID: entry.targetId || "",
		alvoNome: String(entry.target?.name || entry.changes?.find((c) => c.key === "name")?.old || entry.changes?.find((c) => c.key === "name")?.new || "").slice(0, 100),
		outroID: overwrite ? extra.id || "" : "",
		outroTipo: overwrite ? (extra.user || extra.type === 1 || extra.type === "1" ? "membro" : "cargo") : "",
		outroNome: overwrite ? extra.user?.username || extra.name || "" : "",
		canalID: extra.channel?.id || "",
		canalNome: extra.channel?.name || "",
		quantidade: Number(extra.count || extra.removed) || 1,
		...(extra.autoModerationRuleName ? { regra: String(extra.autoModerationRuleName).slice(0, 100) } : {}),
		mudancas: mudancas.map((c) => ({ k: c.key, a: curto(c.old), d: curto(c.new) })),
		em: new Date(entry.createdTimestamp),
		expiraEm: new Date(entry.createdTimestamp + DIAS * DIA_MS),
	};
	return comNomes(doc, guild);
}

const gravar = (docs, botID) =>
	docs.length
		? auditoriaregistro.bulkWrite(
				docs.map((d) => ({ updateOne: { filter: { guildID: d.guildID, entryID: d.entryID }, update: { [botID && d.executorID === botID ? "$setOnInsert" : "$set"]: d }, upsert: true } })),
				{ ordered: false }
			)
		: null;

let fila = [];
let timer = null;
function enfileirar(doc) {
	fila.push(doc);
	timer ??= setTimeout(() => descarregar(), 2000);
	timer.unref?.();
}
async function descarregar() {
	clearTimeout(timer);
	timer = null;
	const docs = fila;
	fila = [];
	await Promise.resolve(gravar(docs)).catch((e) => console.error("[AUDITORIA] Gravar:", e.message));
}

function registrar(entry, guild) {
	if (AGREGADAS.has(entry.action) || !ACOES[entry.action]) return;
	enfileirar(normalizar(entry, guild));
}

function registrarVoz(guild, { alvoID, executorID, de = "", para = "" }) {
	const em = Date.now();
	const acao = para ? E.MemberMove : E.MemberDisconnect;
	const doBot = executorID === guild.client.user?.id;
	const pedido = doBot ? autorDaVoz(alvoID) : null;
	const autor = pedido && pedido.id !== alvoID ? pedido : null;
	enfileirar(comNomes({ guildID: guild.id, entryID: `voz:${em}:${alvoID}`, acao, executorID: autor?.id || executorID, via: autor?.via || (doBot ? "automatico" : "manual"), alvoID, origemID: de, canalID: para, em: new Date(em), expiraEm: new Date(em + DIAS * DIA_MS) }, guild));
}

const lidas = new Map();
let apagadas = [];
let timerApagadas = null;

function registrarApagada(message) {
	if (!message.guild || !message.author || (!message.content && !message.attachments?.size)) return;
	apagadas.push({ guild: message.guild, canalID: message.channelId, autorID: message.author.id, ...resumoMensagem(message), em: Date.now() });
	timerApagadas ??= setTimeout(() => ligarApagadas().catch((e) => console.error("[AUDITORIA] Mensagens apagadas:", e.message)), 1500);
	timerApagadas.unref?.();
}

const resumoMensagem = (m) => ({ texto: String(m.content || "").slice(0, 500), anexos: m.attachments?.size || 0 });
const limpa = ({ autorID, texto, anexos }) => ({ autorID, texto, anexos });

async function anexarMensagens(guildID, entryID, mensagens, extra = {}) {
	await auditoriaregistro.updateOne({ guildID, entryID }, { $push: { mensagens: { $each: mensagens.map(limpa), $slice: -10 } }, ...(Object.keys(extra).length ? { $set: extra } : {}) });
}

async function ligarApagadas() {
	timerApagadas = null;
	const lote = apagadas;
	apagadas = [];
	const { guild } = lote[0];
	if (!podeLer(guild)) return;
	const logs = await guild.fetchAuditLogs({ limit: 15, type: E.MessageDelete });
	await descarregar();
	for (const entry of logs.entries.values()) {
		const id = String(entry.id);
		const total = Number(entry.extra?.count) || 1;
		const nova = Date.now() - entry.createdTimestamp < 15_000;
		const antes = lidas.get(id) ?? (nova ? 0 : ((await auditoriaregistro.findOne({ guildID: guild.id, entryID: id }).lean())?.quantidade ?? total));
		lidas.set(id, total);
		const minhas = lote.filter((m) => m.autorID === entry.targetId && m.canalID === entry.extra?.channel?.id).slice(0, Math.max(0, total - antes));
		if (!minhas.length) continue;
		for (const m of minhas) lote.splice(lote.indexOf(m), 1);
		await gravar([normalizar(entry, guild)], guild.client.user.id);
		await anexarMensagens(guild.id, id, minhas, { quantidade: total });
	}
	while (lidas.size > 300) lidas.delete(lidas.keys().next().value);
}

async function registrarApagadasEmMassa(mensagens, canal) {
	const { guild } = canal;
	const lista = [...mensagens.values()].filter((m) => m.author && (m.content || m.attachments?.size)).sort((a, b) => a.createdTimestamp - b.createdTimestamp).slice(-10);
	if (!guild || !lista.length) return;
	await new Promise((r) => setTimeout(r, 2500));
	await descarregar();
	const registro = await auditoriaregistro
		.findOne({ guildID: guild.id, acao: E.MessageBulkDelete, alvoID: canal.id, em: { $gte: new Date(Date.now() - 15_000) }, "mensagens.0": { $exists: false } })
		.sort({ em: -1 })
		.lean();
	if (registro) await anexarMensagens(guild.id, registro.entryID, lista.map((m) => ({ autorID: m.author.id, ...resumoMensagem(m) })));
}

async function importar(guild, opcoes) {
	const logs = await guild.fetchAuditLogs({ limit: 100, ...opcoes });
	const entradas = [...logs.entries.values()];
	const docs = [];
	for (const entry of entradas) {
		if (!ACOES[entry.action]) continue;
		if (AGREGADAS.has(entry.action)) {
			const visto = await auditoriaregistro.exists({ guildID: guild.id, acao: entry.action, executorID: entry.executorId, alvoID: { $ne: "" }, em: { $gte: new Date(entry.createdTimestamp - 10_000) } });
			if (visto) continue;
		}
		docs.push(normalizar(entry, guild));
	}
	await gravar(docs, guild.client.user.id);
	return entradas.length === 100 ? entradas[entradas.length - 1] : null;
}

const podeLer = (guild) => !!guild?.members.me?.permissions.has(PermissionFlagsBits.ViewAuditLog);

async function sincronizar(guild) {
	if (!podeLer(guild)) return;
	const ultima = await auditoriaregistro.findOne({ guildID: guild.id }).sort({ em: -1 }).lean();
	let before;
	for (let i = 0; i < 10; i++) {
		const antiga = await importar(guild, before ? { before } : {});
		if (!antiga || (ultima && antiga.createdTimestamp < ultima.em.getTime())) break;
		before = antiga.id;
	}
	await corrigirAutores(guild);
}

function acharAutor(registro, listaBans, listaCastigos) {
	const em = new Date(registro.em).getTime();
	const maisPerto = (lista, quando, autor, motivo) =>
		lista
			.filter((x) => x.membroID === registro.alvoID && x[quando] && x[autor])
			.map((x) => ({ executorID: x[autor], motivo: motivo ? x[motivo] : "", distancia: Math.abs(new Date(x[quando]).getTime() - em) }))
			.filter((x) => x.distancia <= JANELA_AUTOR_MS)
			.sort((a, b) => a.distancia - b.distancia)[0] || null;
	if (registro.acao === E.MemberBanAdd) return maisPerto(listaBans, "data", "executorID", "motivo");
	if (registro.acao === E.MemberBanRemove) return maisPerto(listaBans, "data_unban", "desbanido_por");
	const mudou = registro.mudancas?.find((c) => c.k === CASTIGO);
	if (registro.acao !== E.MemberUpdate || !mudou || /^Castigo (reaplicado|finalizado)/.test(registro.motivo || "")) return null;
	return mudou.d ? maisPerto(listaCastigos, "data", "executorID", "motivo") : maisPerto(listaCastigos, "removido_em", "removido_por");
}

let corrigidoAte = 0;
async function corrigirAutores(guild) {
	const inicio = Date.now();
	const guildID = guild.id;
	const doBot = await auditoriaregistro
		.find({ guildID, executorID: guild.client.user.id, acao: { $in: [E.MemberBanAdd, E.MemberBanRemove, E.MemberUpdate] }, em: { $gte: new Date(corrigidoAte - 5 * 60_000) } })
		.lean();
	if (doBot.length) {
		const membroID = { $in: [...new Set(doBot.map((r) => r.alvoID))] };
		const [listaBans, listaCastigos] = await Promise.all([bans.find({ guildID, membroID }).lean(), castigo.find({ guildID, membroID }).lean()]);
		const trocas = doBot.flatMap((r) => {
			const autor = acharAutor(r, listaBans, listaCastigos);
			return autor ? [{ updateOne: { filter: { _id: r._id }, update: { $set: { executorID: autor.executorID, via: "bot", ...(autor.motivo ? { motivo: String(autor.motivo).slice(0, 512) } : {}) } } } }] : [];
		});
		if (trocas.length) await auditoriaregistro.bulkWrite(trocas, { ordered: false });
	}
	corrigidoAte = inicio;
}

const recentes = new Map();
async function atualizar(guild, userID = "") {
	await descarregar();
	if (podeLer(guild) && Date.now() - (recentes.get(userID) || 0) >= 60_000) await importarRecentes(guild, userID);
	await corrigirAutores(guild).catch((e) => console.error("[AUDITORIA] Corrigir autores:", e.message));
}

async function importarRecentes(guild, userID) {
	recentes.set(userID, Date.now());
	if (recentes.size > 500) recentes.delete(recentes.keys().next().value);
	await Promise.all([userID && importar(guild, { user: userID }), importar(guild, {})]).catch((e) => console.error("[AUDITORIA] Importar:", e.message));
}

function buscaTexto(texto, guild) {
	if (/^\d{17,20}$/.test(texto)) return { $or: ["alvoID", "executorID", "canalID", "outroID", "origemID", "mensagens.autorID"].map((c) => ({ [c]: texto })) };
	const re = new RegExp(texto.replace(/^[#@]/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
	const ids = [guild?.channels, guild?.roles].flatMap((g) => (g ? [...g.cache.values()].filter((x) => re.test(x.name)).map((x) => x.id) : [])).slice(0, 200);
	return { $or: [...["motivo", "alvoNome", "canalNome", "outroNome", "origemNome", "regra", "mensagens.texto"].map((c) => ({ [c]: re })), { canalID: { $in: ids } }, { origemID: { $in: ids } }, { alvoID: { $in: ids } }, { outroID: { $in: ids } }] };
}

function montarBusca(guildID, userID, filtro, categoria, dias, { texto = "", guild } = {}) {
	const sofreu = [{ alvoID: userID }, { outroID: userID }];
	const e = !userID ? [] : [filtro === "fez" ? { executorID: userID } : { $or: filtro === "sofreu" ? sofreu : [{ executorID: userID }, ...sofreu] }];
	if (categoria !== "todas") {
		const acao = { $in: Object.keys(ACOES).filter((a) => ACOES[a][2] === categoria).map(Number) };
		if (categoria === "punicoes") e.push({ $or: [{ acao }, { acao: E.MemberUpdate, "mudancas.k": CASTIGO }] });
		else if (categoria === "membros") e.push({ acao, "mudancas.k": { $ne: CASTIGO } });
		else e.push({ acao });
	}
	if (texto) e.push(buscaTexto(texto, guild));
	const busca = { guildID, ...(e.length ? { $and: e } : {}) };
	if (dias < DIAS) busca.em = { $gte: new Date(Date.now() - dias * DIA_MS) };
	return busca;
}

async function resumoPunicoes(guildID, userID, dias = DIAS) {
	const base = { guildID, alvoID: userID, em: { $gte: new Date(Date.now() - dias * DIA_MS) } };
	const [banimentos, expulsoes, castigos] = await Promise.all([
		auditoriaregistro.countDocuments({ ...base, acao: E.MemberBanAdd }),
		auditoriaregistro.countDocuments({ ...base, acao: E.MemberKick }),
		auditoriaregistro.countDocuments({
			...base,
			$or: [
				{ acao: E.AutoModerationUserCommunicationDisabled },
				{ acao: E.MemberUpdate, mudancas: { $elemMatch: { k: CASTIGO, d: { $ne: null } } }, motivo: { $not: /^Castigo reaplicado/ } },
			],
		}),
	]);
	const n = (q, um, varios) => `${q} ${q === 1 ? um : varios}`;
	return [n(castigos, "castigo", "castigos"), n(banimentos, "ban", "bans"), n(expulsoes, "expulsão", "expulsões")].join(" · ");
}

async function consultar(guildID, userID, filtro, categoria, pagina, dias = DIAS, { porPagina = POR_PAGINA, ...extras } = {}) {
	const busca = montarBusca(guildID, userID, filtro, categoria, dias, extras);
	const total = await auditoriaregistro.countDocuments(busca);
	const paginas = Math.max(1, Math.ceil(total / porPagina));
	const p = Math.min(Math.max(0, pagina), paginas - 1);
	const registros = await auditoriaregistro.find(busca).sort({ em: -1 }).skip(p * porPagina).limit(porPagina).lean();
	return { total, paginas, pagina: p, registros };
}

async function estatisticas(guildID, userID, filtro, categoria, dias, extras, fuso) {
	const [r] = await auditoriaregistro.aggregate([
		{ $match: montarBusca(guildID, userID, filtro, categoria, dias, extras) },
		{
			$facet: {
				dias: [{ $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$em", timezone: fuso } }, total: { $sum: 1 } } }],
				acoes: [{ $group: { _id: { acao: "$acao", castigo: { $in: [CASTIGO, { $ifNull: ["$mudancas.k", []] }] } }, total: { $sum: 1 } } }],
				autores: [{ $match: { executorID: { $nin: ["", null] } } }, { $group: { _id: "$executorID", total: { $sum: 1 } } }, { $sort: { total: -1, _id: 1 } }, { $limit: 5 }],
			},
		},
	]);
	const categorias = {};
	for (const { _id, total } of r?.acoes || []) {
		const c = _id.castigo && _id.acao === E.MemberUpdate ? "punicoes" : ACOES[_id.acao]?.[2];
		if (c) categorias[c] = (categorias[c] || 0) + total;
	}
	const porDia = new Map((r?.dias || []).map((d) => [d._id, d.total]));
	const formato = new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" });
	const quantos = Math.max(2, Math.min(dias, 30));
	return {
		dias: Array.from({ length: quantos }, (_, i) => formato.format(new Date(Date.now() - (quantos - 1 - i) * DIA_MS))).map((dia) => ({ dia, acoes: porDia.get(dia) || 0 })),
		categorias,
		autores: (r?.autores || []).map((a) => ({ id: a._id, total: a.total })),
	};
}

module.exports = { registrarApagada, ligarApagadas, registrarApagadasEmMassa, estatisticas, ACOES, CATEGORIAS, PERIODOS, montarBusca, acharAutor, corrigirAutores, resumoPunicoes, registrar, registrarVoz, sincronizar, atualizar, consultar, normalizar, comNomes, AGREGADAS, CASTIGO, CAMPOS };
