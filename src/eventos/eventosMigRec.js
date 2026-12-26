const textoBot = require("../utils/textos").registrar("Mig & Rec", {
	eventosmigrec__migracao: "## {emoji:transfer} Migração #{numero}\n{e} **{texto}**",
	eventosmigrec__origem_pessoas_lider: "{emoji:home} **Origem:** {origem}\n{emoji:users} **Pessoas:** {quantidade}\n{emoji:staff} **Líder:** <@{lider_id}>{valor}",
	eventosmigrec__convite_https_discord: "\n{emoji:link} **Convite:** https://discord.gg/{convite}{expira}",
	eventosmigrec__aprovada_por: "\n-# Aprovada por <@{aprovado_por}>",
	eventosmigrec__entraram: "**Entraram:** {n}/{quantidade}  {barra}{convite}{aprovou}",
	eventosmigrec__nao_consigo_criar_convites: "{emoji:erro} Não consigo criar convites. Configure o canal do convite e dê ao bot \"Criar convite\".",
	eventosmigrec__nao_consegui_criar_convite: "{emoji:erro} Não consegui criar o convite. Verifique as permissões do bot.",
	eventosmigrec__migracao_nao_encontrada: "{emoji:erro} Migração não encontrada.",
	eventosmigrec__suporte_pode_fazer_isso: "{emoji:lock} Só o suporte pode fazer isso.",
	eventosmigrec__essa_acao_nao_vale: "{emoji:alerta} Essa ação não vale mais para esta migração.",
	eventosmigrec__migracao_desligada: "{emoji:erro} A migração está desligada.",
	eventosmigrec__sem_categoria: "{emoji:erro} Falta criar a categoria de migração nos tickets. Avise a staff.",
	eventosmigrec__voce_nao_tem_migracao: "{emoji:alerta} Você ainda não pediu nenhuma migração.",
	eventosmigrec__sua_migracao: "## {emoji:transfer} Sua migração #{numero}\n{status}\n\n**Entraram:** {entraram}/{quantidade}\n{barra}\n-# Ticket: <#{ticket}>",
	eventosmigrec__algo_deu_errado: "{emoji:erro} Algo deu errado.",
});
const textoRec = require("../utils/textos").registrar("Recrutamento", {
	recrutamento_slash__recrutamento_esta_desligado: "{emoji:erro} O recrutamento está desligado.",
	recrutamento_slash__recrutamento_total_ainda_servidor: "## {emoji:users} Recrutamento de <@{alvo_id}>\n**Total:** {lista_length} · **Ainda no servidor:** {ativos}{valor}",
	recrutamento_slash__proxima_meta: "\n{emoji:trofeu} **Próxima meta:** {total}/{meta} → <@&{cargo}>\n{barra}",
	recrutamento_slash__ranking_recrutamento: "## {emoji:trofeu} Ranking de recrutamento\n{linhas}",
	recrutamento_slash__ninguem_recrutou: "-# Ninguém recrutou ainda.",
});

const { Events, MessageFlags, PermissionFlagsBits } = require("discord.js");
const { migrecconfig, migracoes, recrutadores } = require("../database/models/migrec");
const { containerLog, payloadV2 } = require("../utils/componentesV2");
const { corLog } = require("../utils/coresLog");
const cache = require("../utils/cache");
const V2 = require("../utils/mensagensV2");

const { publicarPainel } = require("../utils/painelFixo");

const { T, SEP, ROW, BTN, SELECT, CONTAINER, THUMB } = V2.montar;
const e = (n) => cache.getEmoji(n);
const SEM_MENCAO = { parse: [] };

const P_GERAL = [
	["migrados", "Quantas pessoas já vieram por migração", "340"],
	["migracoes_abertas", "Migrações em andamento", "2"],
	["recrutados", "Quantas pessoas já foram recrutadas", "128"],
	["top_recrutadores", "Os 5 que mais recrutaram", "**1.** <@1> · 32\n**2.** <@2> · 18"],
	["metas", "Metas de recrutamento e seus cargos", "10 recrutados → <@&1>\n30 recrutados → <@&2>"],
	...V2.P_SERVIDOR,
];
const P_PROGRESSO = [
	["entraram", "Quantos já entraram por esta migração", "12"],
	["quantidade", "Quantas pessoas eram esperadas", "25"],
	["barra", "Barra de progresso", "`█████░░░░░`"],
];
const ACOES_MIG = { migrar: "Pedir migração (abre o ticket)", minha: "Ver a minha migração" };
const ACOES_REC = { link: "Pegar meu link", progresso: "Meu progresso", ranking: "Ranking de recrutadores" };

const OPCOES = {
	migrar: { sistema: "migracao", label: "Quero migrar", description: "Trazer o meu grupo para cá" },
	minha: { sistema: "migracao", label: "Minha migração", description: "Ver quantos já entraram" },
	link: { sistema: "recrutamento", label: "Pegar meu link", description: "Link pessoal de recrutamento" },
	progresso: { sistema: "recrutamento", label: "Meu progresso", description: "Quem eu já recrutei e a próxima meta" },
	ranking: { sistema: "recrutamento", label: "Ranking", description: "Quem mais recrutou" },
};
const OPCOES_MENU = Object.entries(OPCOES).map(([value, { label, description }]) => ({ value, label, description }));

const DEFS = {
	junto: {
		nome: "Painel único",
		descricao: "Migração e recrutamento na mesma mensagem, com um menu. Dá para trocar o menu por botões.",
		acoes: { ...ACOES_MIG, ...ACOES_REC },
		selects: { opcoes: "Menu com as opções de migração e recrutamento" },
		opcoes: { opcoes: OPCOES_MENU },
		placeholders: P_GERAL,
		padrao: [
			CONTAINER([
				THUMB("## {emoji:transfer} Migração e Recrutamento\nTraga o seu grupo para o **{servidor}** ou ajude a gente a crescer com o seu link pessoal.", "{servidor_icone}"),
				SEP(),
				T("{emoji:users} **{migrados}** pessoas já migraram\n{emoji:link} **{recrutados}** pessoas recrutadas"),
				SEP(),
				SELECT("opcoes", "O que você quer fazer?"),
			]),
		],
	},
	migracao: {
		nome: "Painel de migração",
		descricao: "Mensagem só da migração, com botões.",
		acoes: ACOES_MIG,
		selects: {},
		placeholders: P_GERAL,
		padrao: [
			CONTAINER([
				THUMB("## {emoji:transfer} Migração\nTem um grupo em outro servidor? Venha para o **{servidor}** com todo mundo.\n\n**1.** Clique em Quero migrar e conte de onde vocês vêm.\n**2.** A equipe aprova e manda um convite só do seu grupo.\n**3.** Todos que entrarem por ele recebem os cargos.", "{servidor_icone}"),
				SEP(),
				T("{emoji:users} **{migrados}** pessoas já migraram"),
				ROW(BTN(3, "Quero migrar", null, "migrar"), BTN(2, "Minha migração", null, "minha")),
			]),
		],
	},
	recrutamento: {
		nome: "Painel de recrutamento",
		descricao: "Mensagem só do recrutamento, com botões.",
		acoes: ACOES_REC,
		selects: {},
		placeholders: P_GERAL,
		padrao: [
			CONTAINER([
				THUMB("## {emoji:link} Recrutamento\nPegue o seu link pessoal e convide pessoas. Quem entrar por ele conta para você.\n\n{metas}", "{servidor_icone}"),
				SEP(),
				T("### Quem mais recrutou\n{top_recrutadores}"),
				ROW(BTN(3, "Pegar meu link", null, "link"), BTN(2, "Meu progresso", null, "progresso"), BTN(2, "Ranking", null, "ranking")),
			]),
		],
	},
	aprovada: {
		nome: "Migração aprovada",
		descricao: "Vai no ticket para o líder quando a staff aprova.",
		acoes: {},
		selects: {},
		placeholders: [...V2.P_USUARIO, ["convite", "Link do convite", "https://discord.gg/abc123"], ["expira", "Quando o convite vence (relativo)", "<t:1700000000:R>"], ["origem", "Servidor de origem", "Servidor X"], ["quantidade", "Quantas pessoas eram esperadas", "25"], ["numero", "Número da migração", "128"], ...V2.P_SERVIDOR],
		padrao: [CONTAINER([T("## {emoji:certo} Migração aprovada!\n{usuario}, mande este convite para o seu pessoal:\n{convite}"), SEP(), T("-# Para {quantidade} pessoas · expira {expira}")])],
	},
	boas_migrado: {
		nome: "Chegada de migrado",
		descricao: "Vai no canal escolhido quando alguém entra por uma migração.",
		acoes: {},
		selects: {},
		placeholders: [...V2.P_USUARIO, ["lider", "Quem trouxe o grupo (menção)", "<@2>"], ["origem", "Servidor de origem", "Servidor X"], ...P_PROGRESSO, ...V2.P_SERVIDOR],
		padrao: [CONTAINER([THUMB("### {emoji:transfer} {usuario} chegou de {origem}\nVeio com o grupo de {lider}.\n{barra} {entraram}/{quantidade}", "{usuario_avatar}")])],
	},
	link: {
		nome: "Link do recrutador",
		descricao: "Resposta (só a pessoa vê) ao pedir o link de recrutamento.",
		acoes: {},
		selects: {},
		placeholders: [...V2.P_USUARIO, ["link", "Link pessoal", "https://discord.gg/abc123"], ["total", "Quantos já recrutou", "7"], ["meta", "Próxima meta (vazio se não houver)", "🏆 **Próxima meta:** 7/10 → <@&1>"], ...V2.P_SERVIDOR],
		padrao: [CONTAINER([T("## {emoji:link} Seu link de recrutamento\n{link}\n\n{emoji:users} **Recrutados:** {total}\n{meta}\n-# Quem entrar por este link conta para você.")])],
	},
	boas_recrutado: {
		nome: "Chegada de recrutado",
		descricao: "Vai no canal escolhido quando alguém entra por um link de recrutador.",
		acoes: {},
		selects: {},
		placeholders: [...V2.P_USUARIO, ["recrutador", "Quem recrutou (menção)", "<@2>"], ["total", "Total de recrutados dessa pessoa", "8"], ...V2.P_SERVIDOR],
		padrao: [CONTAINER([THUMB("### {emoji:users} {usuario} entrou\nRecrutado(a) por {recrutador}, que já trouxe **{total}**.", "{usuario_avatar}")])],
	},
};

const barraDe = (n, total) => {
	const cheio = Math.min(10, Math.round((n / Math.max(total, 1)) * 10));
	return `\`${"█".repeat(cheio)}${"░".repeat(10 - cheio)}\``;
};
const mensagemDe = (cfg, chave) => {
	const salva = ["junto", "migracao", "recrutamento"].includes(chave) ? cfg?.painel?.[chave]?.mensagem : cfg?.mensagens?.[chave];
	return V2.escolher(salva, DEFS[chave].padrao, DEFS[chave]);
};

function metasDe(cfg) {
	const r = cfg?.recrutamento || {};
	const lista = r.metas?.length ? r.metas : r.meta > 0 && r.cargo_meta ? [{ quantidade: r.meta, cargo: r.cargo_meta }] : [];
	return lista.filter((m) => m.quantidade > 0 && m.cargo).sort((a, b) => a.quantidade - b.quantidade);
}

const obterConfig = (guildID) => migrecconfig.findOne({ guildID }).lean();
const efemero = (texto) => ({ components: [{ type: 17, components: [T(texto)] }], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral, allowedMentions: SEM_MENCAO });

async function log(guild, cfg, titulo, acao, campos) {
	const canal = guild.channels.cache.get(cfg?.canal_logs);
	if (!canal?.isTextBased()) return;
	await canal.send(payloadV2(containerLog({ cor: corLog(acao), titulo, campos, rodape: guild.name, timestamp: true }))).catch(() => {});
}

const lerQuantidade = (texto) => Math.min(500, Math.max(0, Number.parseInt(String(texto || "").match(/\d+/)?.[0] || "0", 10)));

function canalConvite(guild, id, reserva) {
	const c = guild.channels.cache.get(id) || guild.systemChannel || guild.rulesChannel || reserva;
	return c?.permissionsFor(guild.members.me)?.has(PermissionFlagsBits.CreateInstantInvite) ? c : null;
}

const STATUS = {
	pendente: { texto: "Aguardando aprovação da staff", emoji: "relogio" },
	aprovada: { texto: "Aprovada · convite ativo", emoji: "certo" },
	concluida: { texto: "Concluída", emoji: "trofeu" },
	recusada: { texto: "Recusada", emoji: "erro" },
};

async function payloadPainel(mig) {
	const cor = V2.hexToInt(await cache.getEmbedColor());
	const s = STATUS[mig.status];
	const comps = [
		T(textoBot("eventosmigrec__migracao", { numero: mig.numero, e: e(s.emoji), texto: s.texto })),
		SEP(),
		T(textoBot("eventosmigrec__origem_pessoas_lider", { origem: mig.origem || "-", quantidade: mig.quantidade || "?", lider_id: mig.liderID, valor: mig.motivo ? `\n${e("motivo")} **Motivo:** ${mig.motivo.slice(0, 400)}` : "" })),
	];
	if (mig.status === "aprovada" || mig.status === "concluida") {
		const total = Math.max(mig.quantidade, 1);
		const n = mig.entraram.length;
		const barra = barraDe(n, total);
		const expira = mig.expiraEm ? ` · expira <t:${Math.floor(new Date(mig.expiraEm).getTime() / 1000)}:R>` : "";
		const convite = mig.status === "aprovada" && mig.convite ? textoBot("eventosmigrec__convite_https_discord", { convite: mig.convite, expira }) : "";
		const aprovou = mig.aprovadoPor ? textoBot("eventosmigrec__aprovada_por", { aprovado_por: mig.aprovadoPor }) : "";
		comps.push(SEP(), T(textoBot("eventosmigrec__entraram", { n, quantidade: mig.quantidade || "?", barra, convite, aprovou })));
	}
	const id = String(mig._id);
	if (mig.status === "pendente") {
		comps.push(SEP(), ROW({ type: 2, style: 3, label: "Aprovar e gerar convite", custom_id: `mr:aprovar:${id}` }, { type: 2, style: 4, label: "Recusar", custom_id: `mr:recusar:${id}` }));
	} else if (mig.status === "aprovada") {
		comps.push(SEP(), ROW({ type: 2, style: 2, label: "Encerrar migração", custom_id: `mr:encerrar:${id}` }));
	}
	return { components: [{ type: 17, accent_color: cor, components: comps }], flags: MessageFlags.IsComponentsV2, allowedMentions: SEM_MENCAO };
}

async function atualizarPainel(guild, mig) {
	const thread = await guild.channels.fetch(mig.threadId).catch(() => null);
	if (!thread) return;
	const msg = mig.painelId ? await thread.messages.fetch(mig.painelId).catch(() => null) : null;
	const payload = await payloadPainel(mig);
	if (msg) await msg.edit(payload).catch(() => {});
	else {
		const nova = await thread.send(payload).catch(() => null);
		if (nova) await migracoes.updateOne({ _id: mig._id }, { $set: { painelId: nova.id } });
	}
}

async function aoAbrirMigracao(guild, ticket, thread, respostas, membro) {
	const cfg = await obterConfig(guild.id);
	if (!cfg?.migracao?.ativo) return;
	const resp = (id, indice) => respostas.find((r) => r.id === id)?.resposta ?? respostas[indice]?.resposta ?? "";
	const mig = await migracoes.create({
		guildID: guild.id,
		numero: ticket.numero,
		ticketId: String(ticket._id),
		threadId: thread.id,
		liderID: membro.id,
		origem: resp("origem", 0).slice(0, 200),
		quantidade: lerQuantidade(resp("quantidade", 1)),
		motivo: resp("motivo", 2).slice(0, 1000),
	});
	await atualizarPainel(guild, mig);
	await log(guild, cfg, `Pedido de migração #${mig.numero}`, "adicionou", [
		{ nome: "Líder:", valor: `<@${membro.id}>` },
		{ nome: "Origem:", valor: mig.origem || "-" },
		{ nome: "Pessoas:", valor: String(mig.quantidade || "?") },
		{ nome: "Ticket:", valor: `<#${thread.id}>` },
	]);
}

async function aprovar(interaction, mig, cfg) {
	const guild = interaction.guild;
	const canal = canalConvite(guild, cfg.migracao.canal_convite, interaction.channel?.parent);
	if (!canal) return interaction.reply(efemero(textoBot("eventosmigrec__nao_consigo_criar_convites")));
	const horas = Math.max(1, Number(cfg.migracao.validade_horas) || 24);
	const usos = Math.min(100, Math.max(1, (mig.quantidade || 10) + Math.max(0, Number(cfg.migracao.margem) || 0)));
	const convite = await canal.createInvite({ maxAge: Math.min(604800, horas * 3600), maxUses: usos, unique: true, reason: `Migração #${mig.numero}` }).catch(() => null);
	if (!convite) return interaction.reply(efemero(textoBot("eventosmigrec__nao_consegui_criar_convite")));
	mig.status = "aprovada";
	mig.convite = convite.code;
	mig.usos = convite.uses || 0;
	mig.aprovadoPor = interaction.user.id;
	mig.expiraEm = new Date(Date.now() + horas * 3600_000);
	await mig.save();
	await interaction.update(await payloadPainel(mig));
	const lider = await guild.members.fetch(mig.liderID).catch(() => null);
	const vars = {
		...V2.varsServidor(guild, await cache.getEmbedColor()),
		...(lider ? V2.varsUsuario(lider.user, lider) : { usuario: `<@${mig.liderID}>` }),
		convite: `https://discord.gg/${convite.code}`,
		expira: `<t:${Math.floor(mig.expiraEm.getTime() / 1000)}:R>`,
		origem: mig.origem || "-",
		quantidade: String(mig.quantidade || "?"),
		numero: String(mig.numero),
	};
	await interaction.channel?.send(V2.payload(mensagemDe(cfg, "aprovada"), vars, {}, { mencoes: { users: [mig.liderID] } })).catch(() => {});
	await log(guild, cfg, `Migração #${mig.numero} aprovada`, "editou", [
		{ nome: "Por:", valor: `<@${interaction.user.id}>` },
		{ nome: "Convite:", valor: `discord.gg/${convite.code} (${usos} usos, ${horas}h)` },
	]);
}

async function encerrarMigracao(guild, mig, porId, status = "concluida") {
	if (mig.convite) {
		const inv = await guild.invites.fetch(mig.convite).catch(() => null);
		await inv?.delete(`Migração #${mig.numero} encerrada`).catch(() => {});
	}
	mig.status = status;
	await mig.save();
	await atualizarPainel(guild, mig);
	await log(guild, await obterConfig(guild.id), `Migração #${mig.numero} ${status === "recusada" ? "recusada" : "encerrada"}`, "removeu", [
		{ nome: "Por:", valor: porId ? `<@${porId}>` : "Sistema" },
		{ nome: "Entraram:", valor: `${mig.entraram.length}/${mig.quantidade || "?"}` },
	]);
}

async function aoInteragir(interaction) {
	const id = interaction.customId || "";
	if (!id.startsWith("mr:") || !interaction.inGuild()) return;
	const [, acao, migId] = id.split(":");
	if (acao === "menu" && interaction.isStringSelectMenu()) {
		await aoUsarPainel(interaction, interaction.values[0]);
		return interaction.message.edit(await payloadPainelFixo(interaction.guild, await obterConfig(interaction.guild.id), "junto")).catch(() => {});
	}
	if (!interaction.isButton()) return;
	if (!migId) return aoUsarPainel(interaction, acao);
	const mig = await migracoes.findById(migId).catch(() => null);
	if (!mig) return interaction.reply(efemero(textoBot("eventosmigrec__migracao_nao_encontrada")));
	const { obterConfig: cfgTickets, ehSuporte } = require("./eventosTickets");
	const [cfgT, member, cfg] = await Promise.all([cfgTickets(interaction.guild.id), interaction.guild.members.fetch(interaction.user.id), obterConfig(interaction.guild.id)]);
	const ticket = await require("../database/models/tickets").tickets.findById(mig.ticketId).lean().catch(() => null);
	if (!ehSuporte(cfgT || {}, member, ticket)) return interaction.reply(efemero(textoBot("eventosmigrec__suporte_pode_fazer_isso")));
	if (acao === "aprovar" && mig.status === "pendente") return aprovar(interaction, mig, cfg || { migracao: {} });
	if (acao === "recusar" && mig.status === "pendente") {
		await interaction.deferUpdate();
		return encerrarMigracao(interaction.guild, mig, interaction.user.id, "recusada");
	}
	if (acao === "encerrar" && mig.status === "aprovada") {
		await interaction.deferUpdate();
		return encerrarMigracao(interaction.guild, mig, interaction.user.id, "concluida");
	}
	return interaction.reply(efemero(textoBot("eventosmigrec__essa_acao_nao_vale")));
}


async function topRecrutadores(guildID, limite) {
	return recrutadores.aggregate([
		{ $match: { guildID } },
		{ $project: { userID: 1, total: { $size: "$recrutados" } } },
		{ $match: { total: { $gt: 0 } } },
		{ $sort: { total: -1 } },
		{ $limit: limite },
	]);
}
const linhasTop = (lista) => lista.map((r, i) => `**${i + 1}.** <@${r.userID}> · ${r.total}`).join("\n") || textoRec("recrutamento_slash__ninguem_recrutou");

async function payloadPainelFixo(guild, cfg, tipo) {
	const [top, abertas, [mig], [rec]] = await Promise.all([
		topRecrutadores(guild.id, 5),
		migracoes.countDocuments({ guildID: guild.id, status: { $in: ["pendente", "aprovada"] } }),
		migracoes.aggregate([{ $match: { guildID: guild.id } }, { $group: { _id: null, total: { $sum: { $size: "$entraram" } } } }]),
		recrutadores.aggregate([{ $match: { guildID: guild.id } }, { $group: { _id: null, total: { $sum: { $size: "$recrutados" } } } }]),
	]);
	const vars = {
		...V2.varsServidor(guild, await cache.getEmbedColor()),
		migrados: String(mig?.total || 0),
		migracoes_abertas: String(abertas),
		recrutados: String(rec?.total || 0),
		top_recrutadores: linhasTop(top),
		metas: metasDe(cfg).map((m) => `${m.quantidade} recrutados → <@&${m.cargo}>`).join("\n"),
	};
	const ligadas = Object.entries(OPCOES).filter(([, o]) => cfg?.[o.sistema]?.ativo);
	return V2.payload(
		mensagemDe(cfg, tipo),
		vars,
		{
			acoes: Object.fromEntries(ligadas.map(([k]) => [k, { customId: `mr:${k}` }])),
			selects: { opcoes: { customId: "mr:menu", options: ligadas.map(([value, o]) => ({ value, label: o.label, description: o.description })) } },
		},
		{ mencoes: SEM_MENCAO }
	);
}

const paineisDe = (cfg) => (cfg?.painel?.modo === "separado" ? ["migracao", "recrutamento"] : ["junto"]);

async function publicarPaineis(guild) {
	const cfg = (await obterConfig(guild.id)) || {};
	if (!cfg.migracao?.ativo && !cfg.recrutamento?.ativo) throw new Error("Ative a migração ou o recrutamento antes de publicar.");
	const tipos = paineisDe(cfg).filter((t) => cfg.painel?.[t]?.canal && (t === "junto" || cfg[t]?.ativo));
	if (!tipos.length) throw new Error("Escolha o canal do painel e salve antes de publicar.");
	const msgs = [];
	for (const tipo of tipos) {
		const msg = await publicarPainel(guild, cfg.painel[tipo], await payloadPainelFixo(guild, cfg, tipo));
		await migrecconfig.updateOne({ guildID: guild.id }, { $set: { [`painel.${tipo}.message_id`]: msg.id } });
		msgs.push(msg);
	}
	return msgs;
}

let atualizacao = null;
function agendarPaineis(guild) {
	if (atualizacao) return;
	atualizacao = setTimeout(async () => {
		atualizacao = null;
		const cfg = await obterConfig(guild.id).catch(() => null);
		for (const tipo of paineisDe(cfg)) {
			const p = cfg?.painel?.[tipo];
			if (!p?.canal || !p.message_id) continue;
			await guild.channels.cache.get(p.canal)?.messages.edit(p.message_id, await payloadPainelFixo(guild, cfg, tipo)).catch(() => {});
		}
	}, 60_000);
	atualizacao.unref?.();
}

async function aoUsarPainel(interaction, opcao) {
	const guild = interaction.guild;
	const cfg = await obterConfig(guild.id);
	const o = OPCOES[opcao];
	if (!o) return;
	if (!cfg?.[o.sistema]?.ativo) return interaction.reply(efemero(o.sistema === "migracao" ? textoBot("eventosmigrec__migracao_desligada") : textoRec("recrutamento_slash__recrutamento_esta_desligado")));
	if (opcao === "migrar") {
		const { iniciarAbertura, obterConfig: cfgTickets } = require("./eventosTickets");
		const cat = (await cfgTickets(guild.id))?.categorias?.find((c) => c.tipo === "migracao");
		if (!cat) return interaction.reply(efemero(textoBot("eventosmigrec__sem_categoria")));
		return iniciarAbertura(interaction, cat.id);
	}
	if (opcao === "minha") {
		const mig = await migracoes.findOne({ guildID: guild.id, liderID: interaction.user.id }).sort({ createdAt: -1 }).lean();
		if (!mig) return interaction.reply(efemero(textoBot("eventosmigrec__voce_nao_tem_migracao")));
		const s = STATUS[mig.status];
		return interaction.reply(
			efemero(textoBot("eventosmigrec__sua_migracao", { numero: mig.numero, status: `${e(s.emoji)} ${s.texto}`, entraram: mig.entraram.length, quantidade: mig.quantidade || "?", barra: barraDe(mig.entraram.length, mig.quantidade), ticket: mig.threadId }))
		);
	}
	await interaction.deferReply({ flags: MessageFlags.Ephemeral });
	if (opcao === "link") return interaction.editReply(await respostaLink(guild, interaction.user.id));
	return interaction.editReply(await (opcao === "progresso" ? respostaPerfil(guild, interaction.user.id) : respostaRanking(guild)));
}

const caixa = async (texto) => ({ components: [{ type: 17, accent_color: V2.hexToInt(await cache.getEmbedColor()), components: [T(texto)] }], flags: MessageFlags.IsComponentsV2, allowedMentions: SEM_MENCAO });

const textoMeta = (cfg, total) => {
	const prox = metasDe(cfg).find((m) => m.quantidade > total);
	return prox ? textoRec("recrutamento_slash__proxima_meta", { total, meta: prox.quantidade, cargo: prox.cargo, barra: barraDe(total, prox.quantidade) }) : "";
};

async function respostaLink(guild, userId) {
	try {
		const member = await guild.members.fetch(userId);
		const { doc, url } = await linkRecrutador(guild, member);
		const cfg = await obterConfig(guild.id);
		const vars = {
			...V2.varsServidor(guild, await cache.getEmbedColor()),
			...V2.varsUsuario(member.user, member),
			link: url,
			total: String(doc.recrutados.length),
			meta: textoMeta(cfg, doc.recrutados.length).trim(),
		};
		return V2.payload(mensagemDe(cfg, "link"), vars, {}, { mencoes: SEM_MENCAO });
	} catch (err) {
		return caixa(`${e("erro")} ${err.message}`);
	}
}

async function respostaPerfil(guild, userId) {
	const [doc, cfg] = await Promise.all([recrutadores.findOne({ guildID: guild.id, userID: userId }).lean(), obterConfig(guild.id)]);
	const lista = doc?.recrutados || [];
	const ativos = lista.filter((r) => guild.members.cache.has(r.userID)).length;
	const ultimos = lista
		.slice(-5)
		.reverse()
		.map((r) => `<@${r.userID}> · <t:${Math.floor(new Date(r.em).getTime() / 1000)}:R>`)
		.join("\n");
	const valor = `${textoMeta(cfg, lista.length)}${ultimos ? `\n\n**Últimos:**\n${ultimos}` : ""}`;
	return caixa(textoRec("recrutamento_slash__recrutamento_total_ainda_servidor", { alvo_id: userId, lista_length: lista.length, ativos, valor }));
}

const respostaRanking = async (guild) => caixa(textoRec("recrutamento_slash__ranking_recrutamento", { linhas: linhasTop(await topRecrutadores(guild.id, 10)) }));

async function anunciarChegada(member, cfg, chave, canalId, extras) {
	const canal = member.guild.channels.cache.get(canalId);
	if (!canal?.isTextBased()) return;
	const vars = { ...V2.varsServidor(member.guild, await cache.getEmbedColor()), ...V2.varsUsuario(member.user, member), ...extras };
	await canal.send(V2.payload(mensagemDe(cfg, chave), vars, {}, { mencoes: { users: [member.id] } })).catch(() => {});
}

const ehRecrutador = (cfg, member) => (cfg?.recrutamento?.cargos_recrutadores || []).some((r) => member.roles.cache.has(r));

async function linkRecrutador(guild, member) {
	const cfg = await obterConfig(guild.id);
	if (!cfg?.recrutamento?.ativo) throw new Error("O recrutamento está desligado.");
	if (!ehRecrutador(cfg, member)) throw new Error("Você não é recrutador.");
	let doc = await recrutadores.findOne({ guildID: guild.id, userID: member.id });
	const atual = doc?.convite ? await guild.invites.fetch(doc.convite).catch(() => null) : null;
	if (atual) return { doc, url: atual.url };
	const canal = canalConvite(guild, cfg.recrutamento.canal_convite, null);
	if (!canal) throw new Error("Não consigo criar convites. Configure o canal do convite.");
	const inv = await canal.createInvite({ maxAge: 0, maxUses: 0, unique: true, reason: `Link de recrutamento de ${member.user.username}` });
	doc = await recrutadores.findOneAndUpdate({ guildID: guild.id, userID: member.id }, { $set: { convite: inv.code, usos: inv.uses || 0 } }, { upsert: true, new: true });
	return { doc, url: inv.url };
}

let fila = Promise.resolve();

async function aoEntrar(member) {
	if (member.user.bot || member.guild.id !== process.env.ID_SERVIDOR) return;
	const guild = member.guild;
	const [migs, recs] = await Promise.all([
		migracoes.find({ guildID: guild.id, status: "aprovada", convite: { $ne: "" } }),
		recrutadores.find({ guildID: guild.id, convite: { $ne: "" } }),
	]);
	if (!migs.length && !recs.length) return;
	const convites = await guild.invites.fetch({ cache: false }).catch(() => null);
	if (!convites) return;
	const cfg = await obterConfig(guild.id);

	for (const mig of migs) {
		const inv = convites.get(mig.convite);
		const usos = inv?.uses ?? mig.usos;
		if (usos <= mig.usos) continue;
		mig.usos = usos;
		if (!mig.entraram.includes(member.id)) mig.entraram.push(member.id);
		await mig.save();
		for (const id of cfg?.migracao?.cargos || []) await member.roles.add(id, `Migração #${mig.numero}`).catch(() => {});
		await atualizarPainel(guild, mig);
		agendarPaineis(guild);
		await anunciarChegada(member, cfg, "boas_migrado", cfg?.migracao?.canal_boas, {
			lider: `<@${mig.liderID}>`,
			origem: mig.origem || "outro servidor",
			entraram: String(mig.entraram.length),
			quantidade: String(mig.quantidade || "?"),
			barra: barraDe(mig.entraram.length, mig.quantidade),
		});
		await log(guild, cfg, `Entrou pela migração #${mig.numero}`, "adicionou", [
			{ nome: "Membro:", valor: `<@${member.id}>` },
			{ nome: "Progresso:", valor: `${mig.entraram.length}/${mig.quantidade || "?"}` },
		]);
		return;
	}
	for (const rec of recs) {
		const inv = convites.get(rec.convite);
		const usos = inv?.uses ?? rec.usos;
		if (usos <= rec.usos) continue;
		rec.usos = usos;
		if (rec.userID === member.id || rec.recrutados.some((r) => r.userID === member.id)) {
			await rec.save();
			return;
		}
		const r = cfg?.recrutamento || {};
		const dias = Math.floor((Date.now() - member.user.createdTimestamp) / 86_400_000);
		if (r.idade_minima_dias > 0 && dias < r.idade_minima_dias) {
			await rec.save();
			await log(guild, cfg, "Recrutado não contou", "editou", [
				{ nome: "Membro:", valor: `<@${member.id}>` },
				{ nome: "Recrutador:", valor: `<@${rec.userID}>` },
				{ nome: "Motivo:", valor: `Conta criada há ${dias} dia(s); o mínimo é ${r.idade_minima_dias}` },
			]);
			return;
		}
		rec.recrutados.push({ userID: member.id });
		const batidas = metasDe(cfg).filter((m) => rec.recrutados.length >= m.quantidade);
		if (batidas.length) {
			rec.metaBatida = true;
			const recrutador = await guild.members.fetch(rec.userID).catch(() => null);
			for (const m of batidas) if (recrutador && !recrutador.roles.cache.has(m.cargo)) await recrutador.roles.add(m.cargo, `Meta de recrutamento (${m.quantidade})`).catch(() => {});
		}
		await rec.save();
		agendarPaineis(guild);
		await anunciarChegada(member, cfg, "boas_recrutado", r.canal_boas, { recrutador: `<@${rec.userID}>`, total: String(rec.recrutados.length) });
		for (const id of r.cargos_recrutado || []) await member.roles.add(id, `Recrutado por ${rec.userID}`).catch(() => {});
		await log(guild, cfg, "Novo recrutado", "adicionou", [
			{ nome: "Recrutado:", valor: `<@${member.id}>` },
			{ nome: "Recrutador:", valor: `<@${rec.userID}>` },
			{ nome: "Total do recrutador:", valor: String(rec.recrutados.length) },
		]);
		return;
	}
}

async function aoSair(member) {
	const cfg = await obterConfig(member.guild.id);
	if (!cfg?.recrutamento?.descontar_saidas) return;
	const r = await recrutadores.updateMany({ guildID: member.guild.id, "recrutados.userID": member.id }, { $pull: { recrutados: { userID: member.id } } });
	if (r.modifiedCount) agendarPaineis(member.guild);
}

async function expirar(client) {
	const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
	if (!guild) return;
	for (const mig of await migracoes.find({ guildID: guild.id, status: "aprovada", expiraEm: { $lt: new Date() } })) {
		await encerrarMigracao(guild, mig, client.user.id, "concluida").catch(() => {});
	}
}

let iniciado = false;
module.exports = {
	name: Events.ClientReady,
	once: true,
	DEFS,
	metasDe,
	paineisDe,
	publicarPaineis,
	respostaLink,
	respostaPerfil,
	respostaRanking,
	aoAbrirMigracao,
	encerrarMigracao,
	linkRecrutador,
	ehRecrutador,
	obterConfig,
	lerQuantidade,
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		const logErro = (err) => console.error("[MIG&REC]", err);
		client.on(Events.InteractionCreate, (i) =>
			aoInteragir(i).catch((err) => {
				logErro(err);
				if (i.isRepliable() && !i.replied && !i.deferred) i.reply(efemero(textoBot("eventosmigrec__algo_deu_errado"))).catch(() => {});
			})
		);
		client.on(Events.GuildMemberAdd, (m) => {
			fila = fila.then(() => aoEntrar(m)).catch(logErro);
		});
		client.on(Events.GuildMemberRemove, (m) => aoSair(m).catch(logErro));
		setInterval(() => expirar(client).catch(logErro), 10 * 60_000).unref?.();
	},
};
