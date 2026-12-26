const textoBot = require("../utils/textos").registrar("Tempo em call", {
	tempocall__meta_dm: "{emoji:trofeu} Você bateu a meta **{meta}** em {servidor} e ganhou o cargo **{cargo_nome}**!",
	tempocall__sem_metas: "-# Nenhuma meta configurada.",
	tempocall__metas_concluidas: "{emoji:trofeu} Você já alcançou todas as metas!",
	tempocall__ja_subiu: "{emoji:certo} Você já subiu de cargo neste período. Continue no próximo!",
	tempocall__proxima_meta: "{emoji:trofeu} **Próxima meta:** {meta} → {cargo}\n`{barra}` {pct}% · faltam **{falta}**",
	tempocall__ninguem_ranking: "-# Ninguém marcou tempo ainda.",
	tempocall__ninguem_em_call: "-# Ninguém em call agora.",
});

const { AttachmentBuilder, Events } = require("discord.js");
const { tempocall, tempocallconfig, tempocallperiodo } = require("../database/models/tempocall");
const { fuso } = require("../utils/configBot");
const cache = require("../utils/cache");
const V2 = require("../utils/mensagensV2");
const R = require("../utils/tempoCallMetas");
const { cardTempoCall } = require("../utils/cardsCanvas");
const { limparVisualTempo } = require("../utils/visualCard");

const { T, SEP, CONTAINER, THUMB } = V2.montar;
const MINUTO = 60_000;
const LIMITE_RETOMADA = 15 * MINUTO;
const SEM_MENCAO = { parse: [] };

const P_TEMPO = [
	["tempo", "Tempo total em call", "42h 10m"],
	["tempo_periodo", "Tempo no período das metas", "18h 30m"],
	["periodo", "Nome do período das metas", "esta semana"],
];
const DEFS = {
	ranking: {
		nome: "Painel de ranking",
		descricao: "Mensagem fixa que o bot atualiza sozinho.",
		acoes: {},
		selects: {},
		placeholders: [
			...V2.P_SERVIDOR,
			["ranking", "Top 10 de tempo total", "🥇 <@1> · 42h 10m\n🥈 <@2> · 30h 5m"],
			["ranking_periodo", "Top 10 do período das metas", "🥇 <@1> · 18h 30m"],
			["em_call", "Quem está em call há mais tempo", "🟢 <@1> · 2h 5m"],
			["total_em_call", "Quantas pessoas estão em call contando tempo", "7"],
			["periodo", "Nome do período das metas", "esta semana"],
			["atualizado", "Quando foi atualizado (relativo)", "<t:1700000000:R>"],
		],
		padrao: [
			CONTAINER([
				THUMB("## {emoji:relogio} Tempo em Call\nQuem mais passa tempo nas calls de {servidor}.", "{servidor_icone}"),
				SEP(),
				T("### {emoji:trofeu} Top 10\n{ranking}"),
				SEP(),
				T("### {emoji:online} Em call agora ({total_em_call})\n{em_call}"),
				SEP(),
				T("-# Atualizado {atualizado}"),
			]),
		],
	},
	perfil: {
		nome: "Meu tempo em call",
		descricao: "Resposta do /tempocall. Com o card desligado, um resumo em texto entra no lugar da imagem.",
		imagem: true,
		acoes: {},
		selects: {},
		placeholders: [
			...V2.P_USUARIO,
			...P_TEMPO,
			["imagem", "Card gerado pelo bot (use numa galeria)", "attachment://imagem.png"],
			["posicao", "Posição no ranking", "3"],
			["hoje", "Tempo de hoje", "2h 5m"],
			["semana", "Tempo desta semana", "18h 30m"],
			["mes", "Tempo deste mês", "61h 12m"],
			["media", "Média por dia (últimos 14 dias)", "2h 40m"],
			["sequencia", "Dias seguidos com tempo em call", "6"],
			["acima", "Quanto falta para passar quem está acima (vazio se for o primeiro)", "Faltam 3h 5m para passar Bia"],
			["mutado", "Tempo com o microfone mutado", "2h 1m"],
			["ensurdecido", "Tempo com o fone desligado", "12m 4s"],
			["call_atual", "Call em andamento (vazio se não estiver em call)", "🟢 Em call há **1h 20m**"],
			["meta", "Próxima meta com barra de progresso", "🏆 **Próxima meta:** 30h → <@&1>\n`███████░░░░░` 61% · faltam **11h 30m**"],
			...V2.P_SERVIDOR,
		],
		padrao: [
			CONTAINER([
				V2.montar.IMG(),
				T("{call_atual}"),
				T("{meta}"),
			]),
		],
	},
	meta: {
		nome: "Meta batida",
		descricao: "Anúncio no canal escolhido quando alguém ganha um cargo de meta.",
		acoes: {},
		selects: {},
		placeholders: [
			...V2.P_USUARIO,
			...P_TEMPO,
			["meta", "Nome da meta batida", "30 horas"],
			["horas", "Horas da meta batida", "30"],
			["cargo", "Cargo ganho (menção)", "<@&1>"],
			["cargo_nome", "Nome do cargo ganho", "Viciado em call"],
			["proxima", "Próxima meta (vazio se for a última)", "Próxima meta: 50 horas"],
			...V2.P_SERVIDOR,
		],
		padrao: [
			CONTAINER([THUMB("## {emoji:trofeu} Meta batida!\n{usuario} fez **{tempo_periodo}** em call e ganhou {cargo}.\n-# {proxima}", "{usuario_avatar}")]),
		],
	},
};

const PERIODOS = { semanal: { chave: "semana", nome: "Esta semana" }, mensal: { chave: "mes", nome: "Este mês" }, total: { chave: null, nome: "No total" } };
const periodoDe = (cfg) => PERIODOS[cfg?.metas?.periodo] || PERIODOS.semanal;
const chaves = (cfg, data = new Date()) => R.chavesPeriodo(data, fuso(), cfg?.metas?.inicio_semana ?? 1);

let cfgCache = { valor: null, em: 0 };
async function obterConfig() {
	if (Date.now() - cfgCache.em < MINUTO) return cfgCache.valor;
	const valor = await tempocallconfig.findOne({ guildID: process.env.ID_SERVIDOR }).lean();
	cfgCache = { valor, em: Date.now() };
	return valor;
}

const sessoes = new Map();
let pendentes = new Map();

function canalVale(cfg, estado) {
	const canal = estado?.channel;
	if (!cfg?.ativo || !canal || !estado.member || estado.member.user.bot) return false;
	if ((cfg.canais_ignorados || []).includes(canal.id)) return false;
	if (cfg.ignorar_afk && canal.id === canal.guild.afkChannelId) return false;
	const cats = cfg.categorias_que_contam_tempo || [];
	if (cats.length && !cats.includes(canal.parentId)) return false;
	const cargos = cfg.cargos_que_contam_tempo || [];
	return !cargos.length || cargos.some((id) => estado.member.roles.cache.has(id));
}

function somando(cfg, estado) {
	if (cfg.contar_mutado === false && estado.mute) return false;
	if (cfg.contar_ensurdecido === false && estado.deaf) return false;
	const minimo = Number(cfg.minimo_pessoas) || 1;
	return minimo <= 1 || estado.channel.members.filter((m) => !m.user.bot).size >= minimo;
}

const pendenteDe = (id) => {
	if (!pendentes.has(id)) pendentes.set(id, { total: 0, mutado: 0, surdo: 0, set: {} });
	return pendentes.get(id);
};

function acumular(s, agora) {
	const delta = Math.max(0, agora - s.ultimo);
	s.ultimo = agora;
	const p = pendenteDe(s.id);
	if (s.soma) {
		p.total += delta;
		s.total += delta;
	}
	if (s.mutado) {
		p.mutado += delta;
		s.tMutado += delta;
	}
	if (s.surdo) {
		p.surdo += delta;
		s.tSurdo += delta;
	}
	p.set.call_atual = { callID: s.callID, entrou_em: new Date(s.entrou), atualizado_em: new Date(agora), tempo_muted: s.tMutado, tempo_deafened: s.tSurdo };
}

function encerrar(id, agora) {
	const s = sessoes.get(id);
	if (!s) return;
	acumular(s, agora);
	sessoes.delete(id);
	const p = pendenteDe(id);
	p.set.call_atual = { callID: null, entrou_em: null, atualizado_em: null, tempo_muted: 0, tempo_deafened: 0 };
	p.set.ultima_call = { callID: s.callID, entrou_em: new Date(s.entrou), saiu_em: new Date(agora), tempo_na_call: s.total, tempo_muted: s.tMutado, tempo_deafened: s.tSurdo };
}

function sincronizar(cfg, estado, agora) {
	const id = estado.id;
	const s = sessoes.get(id);
	if (!canalVale(cfg, estado)) return encerrar(id, agora);
	if (s && s.canal !== estado.channelId) encerrar(id, agora);
	let atual = sessoes.get(id);
	if (atual) acumular(atual, agora);
	else {
		atual = { id, canal: estado.channelId, callID: `${estado.channelId}-${agora}`, entrou: agora, ultimo: agora, total: 0, tMutado: 0, tSurdo: 0 };
		sessoes.set(id, atual);
	}
	atual.mutado = !!estado.mute;
	atual.surdo = !!estado.deaf;
	atual.soma = somando(cfg, estado);
}

async function aoMudarVoz(antes, depois) {
	const guild = depois.guild;
	if (guild?.id !== process.env.ID_SERVIDOR) return;
	const cfg = await obterConfig();
	if (!cfg?.ativo && !sessoes.size) return;
	const agora = Date.now();
	const atual = guild.voiceStates.cache.get(depois.id);
	if (!atual?.channelId) encerrar(depois.id, agora);
	else sincronizar(cfg, atual, agora);
	if (Number(cfg?.minimo_pessoas) > 1 && antes.channelId !== depois.channelId) {
		for (const canal of [antes.channel, depois.channel]) {
			for (const m of canal?.members?.values() ?? []) if (m.id !== depois.id) sincronizar(cfg, m.voice, agora);
		}
	}
	if (antes.channelId && !depois.channelId) gravarLogo();
}

function conferir(guild, cfg, agora = Date.now()) {
	for (const id of [...sessoes.keys()]) if (!guild.voiceStates.cache.get(id)?.channelId) encerrar(id, agora);
	for (const estado of guild.voiceStates.cache.values()) if (estado.channelId) sincronizar(cfg, estado, agora);
}

let cliente = null;
let fila = Promise.resolve();
let logoTimer = null;

function gravarLogo() {
	if (logoTimer) return;
	logoTimer = setTimeout(() => {
		logoTimer = null;
		gravar().catch((e) => console.error("[TEMPOCALL]", e.message));
	}, 3000);
	logoTimer.unref?.();
}

function gravar() {
	const vez = fila.then(gravarAgora);
	fila = vez.catch(() => {});
	return vez;
}

const DIAS_GUARDADOS = { dia: 90, semana: 400, mes: 800 };

async function gravarAgora() {
	const guildID = process.env.ID_SERVIDOR;
	const agora = Date.now();
	for (const s of sessoes.values()) acumular(s, agora);
	if (!pendentes.size) return;
	const lote = pendentes;
	pendentes = new Map();
	const cfg = await obterConfig();
	try {
		await tempocall.bulkWrite(
			[...lote].map(([userID, p]) => ({
				updateOne: {
					filter: { guildID, userID },
					update: { $inc: { tempo_total_call: p.total, tempo_muted: p.mutado, tempo_deafened: p.surdo }, $set: p.set },
					upsert: true,
				},
			})),
			{ ordered: false }
		);
	} catch (e) {
		for (const [id, p] of lote) {
			const q = pendenteDe(id);
			q.total += p.total;
			q.mutado += p.mutado;
			q.surdo += p.surdo;
			q.set = { ...p.set, ...q.set };
		}
		throw e;
	}
	const comTempo = [...lote].filter(([, p]) => p.total > 0 || p.mutado > 0 || p.surdo > 0);
	if (!comTempo.length) return;
	const k = chaves(cfg, new Date(agora));
	await tempocallperiodo
		.bulkWrite(
			comTempo.flatMap(([userID, p]) =>
				Object.entries(k).map(([tipo, periodo]) => ({
					updateOne: {
						filter: { guildID, periodo, userID },
						update: { $inc: { tempo: p.total, mutado: p.mutado, surdo: p.surdo }, $setOnInsert: { expiraEm: new Date(agora + DIAS_GUARDADOS[tipo] * R.DIA) } },
						upsert: true,
					},
				}))
			),
			{ ordered: false }
		)
		.catch((e) => console.error("[TEMPOCALL] Períodos:", e.message));
	await aplicarMetas(comTempo.filter(([, p]) => p.total > 0).map(([id]) => id)).catch((e) => console.error("[TEMPOCALL] Metas:", e.message));
}

async function temposDaMeta(cfg, ids, chave = periodoDe(cfg).chave ? chaves(cfg)[periodoDe(cfg).chave] : null) {
	const guildID = process.env.ID_SERVIDOR;
	const filtro = ids ? { userID: { $in: ids } } : {};
	if (!chave) {
		const docs = await tempocall.find({ guildID, ...filtro }, { userID: 1, tempo_total_call: 1 }).lean();
		return new Map(docs.map((d) => [d.userID, { tempo: d.tempo_total_call || 0, subiu: false }]));
	}
	const docs = await tempocallperiodo.find({ guildID, periodo: chave, ...filtro }, { userID: 1, tempo: 1, subiu: 1 }).lean();
	return new Map(docs.map((d) => [d.userID, { tempo: d.tempo || 0, subiu: !!d.subiu }]));
}

async function aplicarNivel(member, lista, nivel, acumular, motivo) {
	const { dar, tirar } = R.mudancasDeCargo({ lista, nivel, acumular, temCargo: (id) => member.roles.cache.has(id) });
	const editavel = (id) => member.guild.roles.cache.get(id)?.editable;
	let deu = false;
	for (const id of dar.filter(editavel)) {
		const ok = await member.roles.add(id, motivo).then(() => true, () => false);
		if (ok && id === lista[nivel]?.cargo) deu = true;
	}
	if (nivel < 0 || deu || member.roles.cache.has(lista[nivel]?.cargo)) {
		for (const id of tirar.filter(editavel)) await member.roles.remove(id, motivo).catch(() => {});
	}
	return deu;
}

async function aplicarMetas(ids) {
	const cfg = await obterConfig();
	const m = cfg?.metas;
	const guild = cliente?.guilds.cache.get(process.env.ID_SERVIDOR);
	if (!cfg?.ativo || !m?.ativo || !guild) return;
	const lista = R.ordenarMetas(m.lista);
	if (!lista.length) return;
	const tempos = await temposDaMeta(cfg, ids);
	for (const [id, { tempo, subiu }] of tempos) {
		if (tempo < lista[0].horas * R.HORA) continue;
		const member = guild.members.cache.get(id) || (await guild.members.fetch(id).catch(() => null));
		if (!member) continue;
		const atual = R.nivelDosCargos(lista, (c) => member.roles.cache.has(c));
		const nivel = R.nivelNoPeriodo({ lista, modo: m.modo, atual, tempoMs: tempo, jaSubiu: subiu });
		if (nivel <= atual) continue;
		const deu = await aplicarNivel(member, lista, nivel, m.acumular, `Tempo em call: meta de ${lista[nivel].horas}h`);
		if (!deu) continue;
		const chave = periodoDe(cfg).chave;
		if (m.modo === "degraus" && chave) await tempocallperiodo.updateOne({ guildID: guild.id, periodo: chaves(cfg)[chave], userID: id }, { $set: { subiu: true } });
		await anunciarMeta(guild, cfg, member, lista, nivel, tempo);
	}
}

const nomeMeta = (meta) => meta.nome || `${meta.horas} horas`;

async function anunciarMeta(guild, cfg, member, lista, nivel, tempo) {
	const meta = lista[nivel];
	const cargo = guild.roles.cache.get(meta.cargo);
	const total = await tempocall.findOne({ guildID: guild.id, userID: member.id }, { tempo_total_call: 1 }).lean();
	const canal = guild.channels.cache.get(cfg.metas.canal);
	if (canal?.isTextBased()) {
		const vars = {
			...V2.varsServidor(guild, await cache.getEmbedColor()),
			...V2.varsUsuario(member.user, member),
			tempo: R.formatarTempo(total?.tempo_total_call),
			tempo_periodo: R.formatarTempo(tempo),
			periodo: periodoDe(cfg).nome.toLowerCase(),
			meta: nomeMeta(meta),
			horas: String(meta.horas),
			cargo: `<@&${meta.cargo}>`,
			cargo_nome: cargo?.name || "",
			proxima: lista[nivel + 1] ? `Próxima meta: ${nomeMeta(lista[nivel + 1])}` : "",
		};
		const tpl = V2.escolher(cfg.metas.mensagem, DEFS.meta.padrao, DEFS.meta);
		await canal.send(V2.payload(tpl, vars, {}, { mencoes: { users: [member.id] } })).catch((e) => console.error("[TEMPOCALL] Anúncio:", e.message));
	}
	if (cfg.metas.avisar_dm) await member.send({ content: textoBot("tempocall__meta_dm", { meta: nomeMeta(meta), servidor: guild.name, cargo_nome: cargo?.name || "" }) }).catch(() => {});
}

async function verificarVirada(guild, cfg) {
	const m = cfg?.metas;
	const tipo = periodoDe(cfg).chave;
	if (!cfg?.ativo || !m?.ativo || !tipo) return;
	const chave = chaves(cfg)[tipo];
	if (m.periodo_atual === chave) return;
	const anterior = m.periodo_atual;
	const ok = await tempocallconfig.updateOne({ guildID: guild.id, "metas.periodo_atual": anterior || { $in: ["", null] } }, { $set: { "metas.periodo_atual": chave } });
	invalidar();
	if (!ok.modifiedCount || !anterior?.startsWith(`${tipo}:`) || m.ao_virar === "manter") return;
	const lista = R.ordenarMetas(m.lista);
	const tempos = await temposDaMeta(cfg, null, anterior);
	const membros = new Map(lista.flatMap((x) => [...(guild.roles.cache.get(x.cargo)?.members.values() ?? [])]).map((x) => [x.id, x]));
	for (const member of membros.values()) {
		const atual = R.nivelDosCargos(lista, (c) => member.roles.cache.has(c));
		const nivel = R.nivelNaVirada({ lista, modo: m.modo, aoVirar: m.ao_virar, atual, tempoMs: tempos.get(member.id)?.tempo || 0 });
		if (nivel < atual) await aplicarNivel(member, lista, nivel, m.acumular, "Tempo em call: virada do período");
	}
}

const medalha = (i) => (i < 3 ? cache.getEmoji(`rank_${i + 1}`) : `**${i + 1}.**`);

async function top(cfg, limite = 10, doPeriodo = false) {
	const guildID = process.env.ID_SERVIDOR;
	const chave = periodoDe(cfg).chave;
	if (doPeriodo && chave) {
		const docs = await tempocallperiodo.find({ guildID, periodo: chaves(cfg)[chave], tempo: { $gt: 0 } }).sort({ tempo: -1 }).limit(limite).lean();
		return docs.map((d) => ({ userID: d.userID, tempo: d.tempo }));
	}
	const docs = await tempocall.find({ guildID, tempo_total_call: { $gt: 0 } }, { userID: 1, tempo_total_call: 1 }).sort({ tempo_total_call: -1 }).limit(limite).lean();
	return docs.map((d) => ({ userID: d.userID, tempo: d.tempo_total_call }));
}

async function payloadRanking(guild, cfg) {
	const agora = Date.now();
	const linhas = (l) => l.map((u, i) => `${medalha(i)} <@${u.userID}> · ${R.formatarTempo(u.tempo)}`).join("\n") || textoBot("tempocall__ninguem_ranking");
	const [geral, periodo] = await Promise.all([top(cfg), top(cfg, 10, true)]);
	const emCall = [...sessoes.values()].sort((a, b) => a.entrou - b.entrou);
	const vars = {
		...V2.varsServidor(guild, await cache.getEmbedColor()),
		ranking: linhas(geral),
		ranking_periodo: linhas(periodo),
		em_call: emCall.slice(0, 5).map((s) => `${cache.getEmoji("online")} <@${s.id}> · ${R.formatarTempo(agora - s.entrou)}`).join("\n") || textoBot("tempocall__ninguem_em_call"),
		total_em_call: String(emCall.length),
		periodo: periodoDe(cfg).nome.toLowerCase(),
		atualizado: `<t:${Math.floor(agora / 1000)}:R>`,
	};
	return V2.payload(V2.escolher(cfg?.ranking_mensagem, DEFS.ranking.padrao, DEFS.ranking), vars, {}, { mencoes: SEM_MENCAO });
}

const PERFIL_EM_TEXTO = () => [
	THUMB("## {emoji:relogio} {usuario_nome}\n**{tempo}** em call · **#{posicao}** no ranking\n-# {acima}", "{usuario_avatar}"),
	SEP(),
	T("**Hoje:** {hoje}\n**Esta semana:** {semana}\n**Este mês:** {mes}\n**Mutado:** {mutado}\n**Fone desligado:** {ensurdecido}"),
	SEP(),
];
const semCard = (tpl) => {
	const nova = (l) => l.flatMap((c) => (c.type === 12 && JSON.stringify(c).includes("{imagem}") ? PERFIL_EM_TEXTO() : [c.components ? { ...c, components: nova(c.components) } : c]));
	return nova(tpl);
};

function dataDoPeriodo(tipo, voltas) {
	const agora = new Date();
	if (!voltas) return agora;
	if (tipo !== "mes") return new Date(agora.getTime() - (tipo === "semana" ? 7 : 1) * R.DIA);
	const [ano, mes] = R.diaLocal(agora, fuso()).split("-").map(Number);
	return new Date(Date.UTC(ano, mes - 2, 15, 12));
}

function datasDe(tipo, voltas, cfg = cfgCache.valor) {
	const chave = chaves(cfg, dataDoPeriodo(tipo, voltas))[tipo].split(":")[1];
	const curta = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
	if (tipo === "mes") return `${chave.slice(5)}/${chave.slice(0, 4)}`;
	if (tipo === "dia") return curta(chave);
	return `${curta(chave)} - ${curta(new Date(Date.parse(`${chave}T12:00:00Z`) + 6 * R.DIA).toISOString())}`;
}

async function compararPeriodos(guildID, userID, cfg, tipo, extra) {
	const ks = [0, 1].map((v) => chaves(cfg, dataDoPeriodo(tipo, v))[tipo]);
	const docs = await tempocallperiodo.find({ guildID, userID, periodo: { $in: ks } }).lean();
	return ks.map((k, i) => {
		const d = docs.find((x) => x.periodo === k) || {};
		const soma = (campo) => (d[campo] || 0) + (i ? 0 : extra[campo]);
		return { datas: datasDe(tipo, i, cfg), tempo: soma("tempo"), mutado: soma("mutado"), surdo: soma("surdo") };
	});
}

async function temposRecentes(guildID, userID, cfg, extra) {
	const agora = Date.now();
	const datas = Array.from({ length: 30 }, (_, i) => R.diaLocal(new Date(agora - (29 - i) * R.DIA), fuso()));
	const k = chaves(cfg);
	const docs = await tempocallperiodo.find({ guildID, userID, periodo: { $in: [...datas.map((d) => `dia:${d}`), k.semana, k.mes] } }).lean();
	const mapa = new Map(docs.map((d) => [d.periodo, d.tempo]));
	const dias = datas.map((dia, i) => ({ dia, tempo: (mapa.get(`dia:${dia}`) || 0) + (i === 29 ? extra : 0) }));
	let sequencia = 0;
	for (let i = dias[29].tempo ? 29 : 28; i >= 0 && dias[i].tempo > 0; i--) sequencia++;
	return { dias, hoje: dias[29].tempo, semana: (mapa.get(k.semana) || 0) + extra, mes: (mapa.get(k.mes) || 0) + extra, sequencia };
}

async function payloadPerfil(guild, user, member) {
	const cfg = await obterConfig();
	const doc = await tempocall.findOne({ guildID: guild.id, userID: user.id }).lean();
	const s = sessoes.get(user.id);
	const agora = Date.now();
	const extra = s?.soma ? agora - s.ultimo : 0;
	const total = (doc?.tempo_total_call || 0) + extra;
	const salvo = doc?.tempo_total_call || 0;
	const [acima, participantes, [vizinhoDoc], recentes] = await Promise.all([
		tempocall.countDocuments({ guildID: guild.id, tempo_total_call: { $gt: salvo } }),
		tempocall.countDocuments({ guildID: guild.id, tempo_total_call: { $gt: 0 } }),
		tempocall.find({ guildID: guild.id, tempo_total_call: { $gt: salvo } }).sort({ tempo_total_call: 1 }).limit(1).lean(),
		temposRecentes(guild.id, user.id, cfg, extra),
	]);
	const vizinho = vizinhoDoc && { nome: guild.members.cache.get(vizinhoDoc.userID)?.displayName || `o #${acima}`, falta: Math.max(0, vizinhoDoc.tempo_total_call - total) };
	const chave = periodoDe(cfg).chave;
	const t = (await temposDaMeta(cfg, [user.id])).get(user.id) || { tempo: 0, subiu: false };
	const noPeriodo = t.tempo + extra;
	let meta = "";
	let metaCard = null;
	if (cfg?.metas?.ativo) {
		const lista = R.ordenarMetas(cfg.metas.lista);
		const atual = R.nivelDosCargos(lista, (c) => !!member?.roles.cache.has(c));
		const prox = R.proximaMeta({ lista, modo: cfg.metas.modo, atual, tempoMs: noPeriodo, jaSubiu: t.subiu });
		if (!lista.length) meta = textoBot("tempocall__sem_metas");
		else if (prox) {
			const cargo = guild.roles.cache.get(prox.meta.cargo);
			metaCard = { nome: nomeMeta(prox.meta), cargo: cargo?.name || "", cor: cargo?.hexColor, pct: prox.pct, falta: prox.falta };
			meta = textoBot("tempocall__proxima_meta", { meta: nomeMeta(prox.meta), cargo: `<@&${prox.meta.cargo}>`, barra: R.barra(prox.pct), pct: prox.pct, falta: R.formatarTempo(prox.falta) });
		}
		else meta = textoBot(t.subiu && atual < lista.length - 1 ? "tempocall__ja_subiu" : "tempocall__metas_concluidas");
	}
	const vars = {
		...V2.varsServidor(guild, await cache.getEmbedColor()),
		...V2.varsUsuario(user, member),
		tempo: R.formatarTempo(total),
		tempo_periodo: R.formatarTempo(chave ? noPeriodo : total),
		periodo: periodoDe(cfg).nome,
		posicao: String(acima + 1),
		mutado: R.formatarTempo(doc?.tempo_muted),
		ensurdecido: R.formatarTempo(doc?.tempo_deafened),
		call_atual: s ? `${cache.getEmoji("online")} Em call há **${R.formatarTempo(agora - s.entrou)}**` : "",
		meta,
		hoje: R.formatarTempo(recentes.hoje),
		semana: R.formatarTempo(recentes.semana),
		mes: R.formatarTempo(recentes.mes),
		media: R.formatarTempo(recentes.dias.slice(-14).reduce((a, d) => a + d.tempo, 0) / 14),
		sequencia: String(recentes.sequencia),
		acima: vizinho ? `Faltam ${R.formatarTempo(vizinho.falta)} para passar ${vizinho.nome}` : "",
	};
	const visual = limparVisualTempo(cfg?.visual);
	let tpl = V2.escolher(cfg?.perfil_mensagem, DEFS.perfil.padrao, DEFS.perfil);
	let arquivos = [];
	if (visual.ativo && JSON.stringify(tpl).includes("{imagem}")) {
		const nomeCanal = (callID) => guild.channels.cache.get(String(callID || "").split("-")[0])?.name || "";
		const ultima = doc?.ultima_call?.saiu_em ? { canal: nomeCanal(doc.ultima_call.callID), quando: doc.ultima_call.saiu_em } : null;
		const imagem = await cardTempoCall({
			visual,
			nome: member?.displayName || user.globalName || user.username,
			usuario: user.username,
			avatar: (member || user).displayAvatarURL({ size: 256, extension: "png", forceStatic: true }),
			servidor: guild.name,
			servidorIcone: guild.iconURL({ size: 64, extension: "png", forceStatic: true }),
			total,
			...recentes,
			comparacao: visual.formato === "comparativo" ? await compararPeriodos(guild.id, user.id, cfg, visual.comparar, { tempo: extra, mutado: s?.mutado ? agora - s.ultimo : 0, surdo: s?.surdo ? agora - s.ultimo : 0 }) : [],
			posicao: total ? acima + 1 : 0,
			participantes: Math.max(participantes, acima + 1),
			vizinho: total ? vizinho : null,
			call: s ? { canal: nomeCanal(s.callID) || "call", tempo: agora - s.entrou } : null,
			ultima,
			mutado: doc?.tempo_muted || 0,
			surdo: doc?.tempo_deafened || 0,
			meta: metaCard,
			metaTexto: cfg?.metas?.ativo && !metaCard && cfg.metas.lista?.length ? "Todas as metas deste período concluídas" : "",
		}).catch((e) => console.error("[TEMPOCALL] Card:", e.message));
		if (imagem) arquivos = [new AttachmentBuilder(imagem, { name: "imagem.png" })];
	}
	if (arquivos.length) vars.imagem = "attachment://imagem.png";
	else tpl = semCard(tpl);
	return V2.payload(tpl, vars, {}, { arquivos, mencoes: SEM_MENCAO });
}

async function publicarRanking(guild, canalId) {
	invalidar();
	const cfg = await obterConfig();
	const canal = guild.channels.cache.get(canalId || cfg?.rankingChannelId);
	if (!canal?.isTextBased()) throw new Error("Escolha e salve o canal do ranking primeiro.");
	await gravar();
	const payload = await payloadRanking(guild, cfg);
	const antiga = cfg?.rankingMessageId && cfg.rankingChannelId === canal.id ? await canal.messages.fetch(cfg.rankingMessageId).catch(() => null) : null;
	const msg = antiga ? await antiga.edit(payload) : await canal.send(payload);
	await tempocallconfig.updateOne({ guildID: guild.id }, { $set: { rankingChannelId: canal.id, rankingMessageId: msg.id } }, { upsert: true });
	invalidar();
	return msg;
}

let ultimoRanking = 0;
async function atualizarRanking(guild, cfg) {
	if (!cfg?.ativo || !cfg.rankingChannelId || !cfg.rankingMessageId) return;
	if (Date.now() - ultimoRanking < Math.max(1, Number(cfg.ranking_intervalo_min) || 5) * MINUTO - 5000) return;
	ultimoRanking = Date.now();
	const canal = guild.channels.cache.get(cfg.rankingChannelId);
	const erro = canal ? await canal.messages.edit(cfg.rankingMessageId, await payloadRanking(guild, cfg)).then(() => null, (e) => e) : { code: 10003 };
	if ([10003, 10008].includes(erro?.code)) {
		await tempocallconfig.updateOne({ guildID: guild.id }, { $set: { rankingMessageId: null } });
		invalidar();
	} else if (erro) console.error("[TEMPOCALL] Ranking:", erro.message);
}

async function zerar(userID) {
	await gravar().catch(() => {});
	const guildID = process.env.ID_SERVIDOR;
	const agora = Date.now();
	for (const s of sessoes.values()) {
		if (userID && s.id !== userID) continue;
		Object.assign(s, { ultimo: agora, entrou: agora, total: 0, tMutado: 0, tSurdo: 0 });
	}
	if (userID) pendentes.delete(userID);
	else pendentes.clear();
	const filtro = userID ? { guildID, userID } : { guildID };
	const r = await tempocall.updateMany(filtro, { $set: { tempo_total_call: 0, tempo_muted: 0, tempo_deafened: 0 } });
	const k = Object.values(chaves(await obterConfig()));
	if (userID) await tempocallperiodo.updateMany({ guildID, userID, periodo: { $in: k } }, { $set: { tempo: 0, subiu: false } });
	return r.modifiedCount || 0;
}

async function ajustar(userID, ms) {
	await gravar().catch(() => {});
	const guildID = process.env.ID_SERVIDOR;
	const doc = await tempocall.findOne({ guildID, userID }).lean();
	const delta = Math.max(-(doc?.tempo_total_call || 0), ms);
	await tempocall.updateOne({ guildID, userID }, { $inc: { tempo_total_call: delta } }, { upsert: true });
	const cfg = await obterConfig();
	const k = chaves(cfg);
	for (const tipo of ["semana", "mes"]) {
		const p = await tempocallperiodo.findOne({ guildID, userID, periodo: k[tipo] }).lean();
		await tempocallperiodo.updateOne(
			{ guildID, userID, periodo: k[tipo] },
			{ $inc: { tempo: Math.max(-(p?.tempo || 0), ms) }, $setOnInsert: { expiraEm: new Date(Date.now() + DIAS_GUARDADOS[tipo] * R.DIA) } },
			{ upsert: true }
		);
	}
	await aplicarMetas([userID]);
}

function invalidar() {
	cfgCache = { valor: null, em: 0 };
}
async function aoSalvarConfig() {
	invalidar();
	const guild = cliente?.guilds.cache.get(process.env.ID_SERVIDOR);
	if (guild) conferir(guild, await obterConfig());
}

async function prepararBanco() {
	const repetidos = await tempocall.aggregate([
		{ $group: { _id: { g: "$guildID", u: "$userID" }, ids: { $push: "$_id" }, total: { $sum: "$tempo_total_call" }, mutado: { $sum: "$tempo_muted" }, surdo: { $sum: "$tempo_deafened" }, n: { $sum: 1 } } },
		{ $match: { n: { $gt: 1 } } },
	]);
	for (const r of repetidos) {
		const [fica, ...sobram] = r.ids;
		await tempocall.updateOne({ _id: fica }, { $set: { tempo_total_call: r.total, tempo_muted: r.mutado, tempo_deafened: r.surdo } });
		await tempocall.deleteMany({ _id: { $in: sobram } });
	}
	await tempocall.collection.createIndex({ guildID: 1, userID: 1 }, { unique: true });
}

async function retomar(guild, cfg) {
	const agora = Date.now();
	const abertas = await tempocall.find({ guildID: guild.id, "call_atual.callID": { $ne: null } }).lean();
	conferir(guild, cfg, agora);
	for (const doc of abertas) {
		const c = doc.call_atual;
		const s = sessoes.get(doc.userID);
		if (!s || !String(c.callID).startsWith(`${s.canal}-`)) {
			if (!s) pendenteDe(doc.userID).set.call_atual = { callID: null, entrou_em: null, atualizado_em: null, tempo_muted: 0, tempo_deafened: 0 };
			continue;
		}
		const marco = new Date(c.atualizado_em || c.entrou_em).getTime();
		const limite = c.atualizado_em ? LIMITE_RETOMADA : R.DIA;
		if (!Number.isFinite(marco) || agora - marco > limite) continue;
		Object.assign(s, { callID: c.callID, entrou: new Date(c.entrou_em).getTime(), ultimo: marco, total: Math.max(0, marco - new Date(c.entrou_em).getTime()), tMutado: c.tempo_muted || 0, tSurdo: c.tempo_deafened || 0 });
	}
}

async function volta() {
	const guild = cliente.guilds.cache.get(process.env.ID_SERVIDOR);
	const cfg = await obterConfig();
	if (!guild || !cfg) return;
	if (!cfg.ativo && !sessoes.size) return;
	conferir(guild, cfg);
	await gravar();
	await verificarVirada(guild, cfg);
	await atualizarRanking(guild, cfg);
}

let iniciado = false;
module.exports = {
	name: Events.ClientReady,
	once: true,
	DEFS,
	PERIODOS,
	chaves,
	periodoDe,
	temposDaMeta,
	datasDe,
	sessoes,
	obterConfig,
	aoSalvarConfig,
	gravar,
	payloadPerfil,
	payloadRanking,
	publicarRanking,
	zerar,
	ajustar,
	aoMudarVoz,
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		cliente = client;
		const log = (e) => console.error("[TEMPOCALL]", e?.message || e);
		await prepararBanco().catch(log);
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (guild) await retomar(guild, await obterConfig()).catch(log);
		client.on(Events.VoiceStateUpdate, (a, d) => aoMudarVoz(a, d).catch(log));
		const agendar = () => setTimeout(() => volta().catch(log).finally(agendar), MINUTO).unref?.();
		agendar();
	},
};
