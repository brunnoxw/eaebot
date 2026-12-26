const textoBot = require("../utils/textos").registrar("Tickets", {
	eventostickets__sistema_tickets_esta_desligado: "{emoji:erro} O sistema de tickets está desligado.",
	eventostickets__voce_tem_ticket_aberto: "{emoji:alerta} Você já tem {abertos_length} ticket(s) aberto(s): {links}",
	eventostickets__essa_categoria_nao_existe: "{emoji:erro} Essa categoria não existe mais.",
	eventostickets__canal_dos_tickets_nao: "{emoji:erro} O canal dos tickets não está configurado. Avise a staff.",
	eventostickets__nao_consegui_criar_ticket: "{emoji:erro} Não consegui criar o ticket. O bot precisa de \"Criar tópicos privados\" e \"Gerenciar tópicos\".",
	eventostickets__ticket_criado: "{emoji:certo} Ticket criado: <#{thread_id}>",
	eventostickets__ticket_nao_encontrado: "{emoji:erro} Ticket não encontrado.",
	eventostickets__suporte_pode_assumir: "{emoji:lock} Só o suporte pode assumir.",
	eventostickets__este_ticket_foi_fechado: "{emoji:erro} Este ticket já foi fechado.",
	eventostickets__voce_assumiu_este_ticket: "{emoji:alerta} Você já assumiu este ticket.",
	eventostickets__suporte_pode_adicionar_pessoas: "{emoji:lock} Só o suporte pode adicionar pessoas.",
	eventostickets__suporte_pode_remover_pessoas: "{emoji:lock} Só o suporte pode remover pessoas.",
	eventostickets__quem_voce_quer_adicionar: "{emoji:add} Quem você quer **adicionar** ao ticket?",
	eventostickets__quem_voce_quer_remover: "{emoji:rem} Quem você quer **remover** do ticket?",
	eventostickets__sem_permissao: "{emoji:lock} Sem permissão.",
	eventostickets__pronto: "{emoji:certo} Pronto: {feitos}.",
	eventostickets__ninguem_foi_alterado: "{emoji:alerta} Ninguém foi alterado.",
	eventostickets__suporte_pode_gerar_transcript: "{emoji:lock} Só o suporte pode gerar o transcript.",
	eventostickets__thread_nao_encontrada: "{emoji:erro} Thread não encontrada.",
	eventostickets__transcript_ticket: "{emoji:texto} Transcript do ticket #{numero}:",
	eventostickets__voce_nao_pode_fechar: "{emoji:lock} Você não pode fechar este ticket.",
	eventostickets__ticket_fechado: "{emoji:certo} Ticket fechado.",
	eventostickets__ticket_fechado_por: "{emoji:lock} Ticket fechado por <@{por_id}>{valor}",
	eventostickets__avaliacao_invalida: "{emoji:erro} Avaliação inválida.",
	eventostickets__voce_avaliou_este_atendimento: "Você já avaliou este atendimento. Obrigado!",
	eventostickets__obrigado_voce_deu_para: "{emoji:heart} Obrigado! Você deu **{repeat}** para o atendimento do ticket #{numero}.",
	eventostickets__categoria_nao_encontrada: "{emoji:erro} Categoria não encontrada.",
	eventostickets__sem_cargo_para_abrir: "{emoji:lock} Você precisa de um destes cargos para abrir um ticket: {cargos}",
	eventostickets__bloqueado_para_abrir: "{emoji:lock} Você não pode abrir tickets.",
	eventostickets__fora_do_horario: "{emoji:relogio} O atendimento funciona das **{inicio}** às **{fim}** ({dias}).",
	eventostickets__aviso_fora_horario: "{emoji:relogio} Estamos fora do horário de atendimento ({inicio} às {fim}, {dias}). Deixe sua mensagem: a equipe responde assim que voltar.",
	eventostickets__suporte_pode_mudar: "{emoji:lock} Só o suporte pode mudar isso.",
	eventostickets__escolha_departamento: "{emoji:transfer} Para qual **departamento** vai este ticket?",
	eventostickets__transferido: "{emoji:transfer} {autor} transferiu este ticket para **{departamento}**. {cargos}",
	eventostickets__escolha_prioridade: "{emoji:alerta} Qual a **prioridade** deste ticket?",
	eventostickets__prioridade_mudou: "{icone} {autor} mudou a prioridade para **{prioridade}**.",
	eventostickets__aviso_inatividade: "{emoji:relogio} <@{usuario_id}>, este ticket fecha {quando} se ninguém responder.",
	eventostickets__ranking_vazio: "-# Ninguém atendeu neste período.",
	eventostickets__pergunta_avaliacao: "Como foi o atendimento?",
	eventostickets__autor_saiu: "{emoji:alerta} <@{usuario_id}>, que abriu este ticket, saiu do servidor. Se não precisar mais, pode fechar.",
	eventostickets__atendente_saiu: "{emoji:alerta} <@{usuario_id}>, que atendia este ticket, saiu do servidor. O ticket está livre para outra pessoa assumir.",
	eventostickets__algo_deu_errado: "{emoji:erro} Algo deu errado.",
});

const {
	Events,
	ChannelType,
	MessageFlags,
	PermissionFlagsBits,
	ThreadAutoArchiveDuration,
	AttachmentBuilder,
	ModalBuilder,
	LabelBuilder,
	TextInputBuilder,
	TextInputStyle,
} = require("discord.js");
const { ticketconfig, tickets } = require("../database/models/tickets");
const { containerLog, payloadV2 } = require("../utils/componentesV2");
const { corLog } = require("../utils/coresLog");
const { gerarTranscript } = require("../utils/transcript");
const cache = require("../utils/cache");
const V2 = require("../utils/mensagensV2");
const { fuso } = require("../utils/configBot");
const { publicarPainel: publicarFixo } = require("../utils/painelFixo");
const A = require("../utils/atendimentoTickets");

const { T, SEP, CONTAINER, BTN, ROW, SELECT, THUMB } = V2.montar;
const e = (n) => cache.getEmoji(n);
const SEM_MENCAO = { parse: [] };

const P_TICKET = [
	["numero", "Número do ticket", "128"],
	["categoria", "Nome da categoria", "Suporte geral"],
	["respostas", "Respostas do formulário (pergunta e resposta)", "**Qual o problema?**\nNão consigo entrar na call"],
	["suporte", "Menção de quem vai atender", "<@&1>"],
	["departamento", "Departamento do ticket (vazio se desligado)", "Financeiro"],
	["aberto_em", "Quando foi aberto (relativo)", "<t:1700000000:R>"],
];

const DEFS = {
	painel: {
		nome: "Painel de tickets",
		descricao: "Mensagem fixa para abrir tickets. O menu ou os botões das categorias aparecem conforme o estilo escolhido.",
		acoes: { abrir: "Abrir ticket (vira um botão por categoria no estilo Botões)" },
		selects: { categoria: "Menu de categorias (quando há várias)" },
		placeholders: [...V2.P_SERVIDOR, ["categorias", "Lista das categorias", "• Suporte\n• Denúncias"], ["departamentos", "Lista dos departamentos (vazio se desligado)", "• Financeiro\n• Moderação"], ["horario", "Horário de atendimento (vazio se desligado)", "09:00 às 18:00 (seg a sex)"]],
		padrao: [
			CONTAINER([
				THUMB("## {emoji:ticket} Central de Atendimento\nPrecisa de ajuda? Abra um ticket e fale com a equipe em uma conversa **privada**.\n\n{categorias}", "{servidor_icone}"),
				SEP(),
				SELECT("categoria", "Escolha o tipo de atendimento…"),
				ROW(BTN(1, "Abrir ticket", null, "abrir")),
				T("-# Abra apenas um ticket por assunto. Tickets sem resposta fecham sozinhos."),
			]),
		],
	},
	abertura: {
		nome: "Mensagem de abertura",
		descricao: "Primeira mensagem dentro do ticket, com os botões de controle.",
		acoes: {
			assumir: "Assumir (suporte)",
			adicionar: "Adicionar pessoa",
			remover: "Remover pessoa (suporte)",
			departamento: "Transferir de departamento (suporte)",
			prioridade: "Mudar prioridade (suporte)",
			transcript: "Transcript (suporte)",
			fechar: "Fechar ticket",
		},
		selects: {},
		placeholders: [...V2.P_USUARIO, ...P_TICKET, ...V2.P_SERVIDOR],
		padrao: [
			CONTAINER([
				THUMB("## {emoji:ticket} Ticket #{numero} · {categoria}\nOlá {usuario}! Explique com detalhes o que precisa; {suporte} já foi avisado.", "{usuario_avatar}"),
				SEP(),
				T("{respostas}"),
				SEP(),
				ROW(BTN(3, "Assumir", null, "assumir"), BTN(2, "Adicionar", null, "adicionar"), BTN(2, "Remover", null, "remover")),
				ROW(BTN(2, "Departamento", null, "departamento"), BTN(2, "Prioridade", null, "prioridade"), BTN(2, "Transcript", null, "transcript"), BTN(4, "Fechar", null, "fechar")),
				T("-# Aberto {aberto_em}"),
			]),
		],
	},
	assumido: {
		nome: "Ticket assumido",
		descricao: "Aviso dentro do ticket quando alguém da equipe assume.",
		acoes: {},
		selects: {},
		placeholders: [
			["atendente", "Quem assumiu (menção)", "<@1>"],
			["atendente_nome", "Nome de quem assumiu", "Fulano"],
			["atendente_avatar", "Avatar de quem assumiu", "https://cdn.discordapp.com/embed/avatars/0.png"],
			["anterior", "Quem atendia antes (vazio se ninguém)", "Antes: <@2>"],
			["numero", "Número do ticket", "128"],
			["categoria", "Nome da categoria", "Suporte geral"],
			...V2.P_SERVIDOR,
		],
		padrao: [CONTAINER([T("{emoji:staff} {atendente} assumiu este ticket.\n-# {anterior}")])],
	},
	fechado: {
		nome: "Ticket fechado (DM)",
		descricao: "Vai na DM de quem abriu, com o transcript e a avaliação se estiverem ligados.",
		acoes: { avaliar: "Botões de 1 a 5 estrelas (some se a avaliação estiver desligada)" },
		selects: {},
		placeholders: [
			...V2.P_USUARIO,
			["numero", "Número do ticket", "128"],
			["categoria", "Nome da categoria", "Suporte geral"],
			["atendente", "Quem atendeu (menção)", "<@1>"],
			["motivo", "Motivo do fechamento", "Resolvido"],
			["duracao", "Quanto tempo ficou aberto", "2h 15min"],
			["avaliacao", "Pergunta da avaliação (vazio se desligada)", "Como foi o atendimento?"],
			...V2.P_SERVIDOR,
		],
		padrao: [
			CONTAINER([
				T("## {emoji:lock} Seu ticket #{numero} em {servidor} foi fechado\n**Atendido por:** {atendente}\n**Motivo:** {motivo}\n**Duração:** {duracao}"),
				SEP(),
				T("{avaliacao}"),
				ROW(BTN(2, "Avaliar", null, "avaliar")),
			]),
		],
	},
	ranking: {
		nome: "Ranking da equipe",
		descricao: "Usado no painel fixo e no /ticket ranking.",
		acoes: {},
		selects: {},
		placeholders: [
			["ranking", "Lista de quem mais atendeu", "🥇 <@1> · **42** tickets · 4.8★ · responde em 6 min"],
			["periodo", "Período do ranking", "Últimos 30 dias"],
			["total", "Tickets atendidos no período", "128"],
			["atualizado", "Quando foi atualizado (relativo)", "<t:1700000000:R>"],
			...V2.P_SERVIDOR,
		],
		padrao: [CONTAINER([T("## {emoji:trofeu} Ranking da equipe\n-# {periodo} · {total} tickets atendidos"), SEP(), T("{ranking}"), SEP(), T("-# Atualizado {atualizado}")])],
	},
};

const threadsAbertas = new Set();
const obterConfig = (guildID) => ticketconfig.findOne({ guildID }).lean();
const efemero = (texto, extra = []) => ({
	components: [{ type: 17, components: [T(texto), ...extra] }],
	flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
	allowedMentions: SEM_MENCAO,
});
const semEfemero = (p) => ({ ...p, flags: MessageFlags.IsComponentsV2 });
const responder = (i, payload) => (i.deferred || i.replied ? i.followUp(payload) : i.reply(payload));

const { categoriaDe, departamentoDe } = A;

const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const varsHorario = (h = {}) => ({ inicio: h.inicio, fim: h.fim, dias: [...(h.dias || [])].sort().map((d) => DIAS[d]).join(", ") });

function ehSuporte(cfg, member, alvo) {
	if (!member) return false;
	if (member.permissions.has(PermissionFlagsBits.Administrator) || member.permissions.has(PermissionFlagsBits.ManageThreads)) return true;
	return A.equipeDe(cfg, alvo).podem.some((r) => member.roles.cache.has(r));
}

async function log(guild, cfg, titulo, acao, campos) {
	const canal = guild.channels.cache.get(cfg.canal_logs);
	if (!canal?.isTextBased()) return;
	await canal.send(payloadV2(containerLog({ cor: corLog(acao), titulo, campos, rodape: guild.name, timestamp: true }))).catch(() => {});
}

async function payloadPainel(guild, cfg) {
	const cats = cfg.categorias || [];
	const tpl = V2.escolher(cfg.painel?.mensagem, DEFS.painel.padrao, DEFS.painel);
	const vars = {
		...V2.varsServidor(guild, await cache.getEmbedColor()),
		categorias: cats.map((c) => `${c.emoji ? `${c.emoji} ` : "• "}**${c.nome}**${c.descricao ? ` — ${c.descricao}` : ""}`).join("\n"),
		departamentos: cfg.usar_departamentos ? (cfg.departamentos || []).map((d) => `${d.emoji ? `${d.emoji} ` : "• "}**${d.nome}**${d.descricao ? ` — ${d.descricao}` : ""}`).join("\n") : "",
		horario: cfg.horario?.ativo ? `${varsHorario(cfg.horario).inicio} às ${varsHorario(cfg.horario).fim} (${varsHorario(cfg.horario).dias})` : "",
	};
	const runtime = { acoes: {}, selects: {}, slots: {} };
	if (cfg.painel?.estilo === "botoes" && cats.length > 1) {
		const botoes = cats.slice(0, 25).map((c) => ({ type: 2, style: 2, label: c.nome.slice(0, 80), emoji: V2.parseEmoji(V2.fill(c.emoji || "", {})), custom_id: `tk:abrir:${c.id}` }));
		runtime.slots.abrir = Array.from({ length: Math.ceil(botoes.length / 5) }, (_, i) => ROW(...botoes.slice(i * 5, i * 5 + 5)));
	} else if (cats.length === 1) runtime.acoes.abrir = { customId: `tk:abrir:${cats[0].id}` };
	else if (cats.length > 1) {
		runtime.selects.categoria = {
			customId: "tk:cat",
			options: cats.slice(0, 25).map((c) => ({
				label: c.nome.slice(0, 100),
				value: c.id,
				description: c.descricao ? c.descricao.slice(0, 100) : undefined,
				emoji: V2.parseEmoji(V2.fill(c.emoji || "", {})),
			})),
		};
	}
	return V2.payload(tpl, vars, runtime);
}

async function publicarPainel(guild) {
	const cfg = await obterConfig(guild.id);
	if (!cfg?.categorias?.length) throw new Error("Crie pelo menos uma categoria antes de publicar o painel.");
	const msg = await publicarFixo(guild, cfg.painel, await payloadPainel(guild, cfg));
	await ticketconfig.updateOne({ guildID: guild.id }, { $set: { "painel.message_id": msg.id } });
	return msg;
}

const avisar = (thread, texto, mencoes = SEM_MENCAO) =>
	thread.send({ components: [{ type: 17, components: [T(texto)] }], flags: MessageFlags.IsComponentsV2, allowedMentions: mencoes }).catch(() => {});

async function chamarEquipe(guild, thread, cargos) {
	const ids = new Set(cargos.flatMap((id) => [...(guild.roles.cache.get(id)?.members.values() ?? [])]).filter((m) => !m.user.bot).map((m) => m.id));
	for (const id of [...ids].slice(0, 40)) await thread.members.add(id).catch(() => {});
}

async function podeAbrir(guild, cfg, userId) {
	if (!cfg?.ativo) return textoBot("eventostickets__sistema_tickets_esta_desligado");
	const membro = await guild.members.fetch(userId);
	if ((cfg.cargos_bloqueados || []).some((r) => membro.roles.cache.has(r))) return textoBot("eventostickets__bloqueado_para_abrir");
	const permitidos = cfg.cargos_permitidos || [];
	if (permitidos.length && !permitidos.some((r) => membro.roles.cache.has(r))) return textoBot("eventostickets__sem_cargo_para_abrir", { cargos: permitidos.map((r) => `<@&${r}>`).join(" ") });
	if (cfg.horario?.fora === "bloquear" && !A.dentroDoHorario(cfg.horario, new Date(), fuso())) return cfg.horario.aviso || textoBot("eventostickets__fora_do_horario", varsHorario(cfg.horario));
	const abertos = await tickets.find({ guildID: guild.id, userID: userId, status: "aberto" }).lean();
	const limite = Math.max(1, Number(cfg.limite_por_usuario) || 1);
	if (abertos.length >= limite) {
		const links = abertos.map((t) => `<#${t.threadId}>`).join(", ");
		return textoBot("eventostickets__voce_tem_ticket_aberto", { abertos_length: abertos.length, links });
	}
	return null;
}

async function iniciarAbertura(interaction, catId) {
	const guild = interaction.guild;
	const cfg = await obterConfig(guild.id);
	const cat = categoriaDe(cfg, catId);
	if (!cat) return responder(interaction, efemero(textoBot("eventostickets__essa_categoria_nao_existe")));
	const bloqueio = await podeAbrir(guild, cfg, interaction.user.id);
	if (bloqueio) return responder(interaction, efemero(bloqueio));
	if (cat.perguntas?.length) {
		const modal = new ModalBuilder().setCustomId(`tk:form:${cat.id}`).setTitle(cat.nome.slice(0, 45));
		for (const p of cat.perguntas.slice(0, 5)) {
			const input = new TextInputBuilder()
				.setCustomId(p.id)
				.setStyle(p.paragrafo ? TextInputStyle.Paragraph : TextInputStyle.Short)
				.setRequired(p.obrigatorio !== false)
				.setMaxLength(Math.min(p.paragrafo ? 2000 : 300, Math.max(10, p.max || 300)));
			if (p.placeholder) input.setPlaceholder(p.placeholder.slice(0, 100));
			modal.addLabelComponents(new LabelBuilder().setLabel(p.label.slice(0, 45)).setTextInputComponent(input));
		}
		return interaction.showModal(modal);
	}
	await interaction.deferReply({ flags: MessageFlags.Ephemeral });
	return criarTicket(interaction, cfg, cat, []);
}

async function criarTicket(interaction, cfg, cat, respostas) {
	const guild = interaction.guild;
	const bloqueio = await podeAbrir(guild, cfg, interaction.user.id);
	if (bloqueio) return interaction.editReply(efemero(bloqueio));
	const pai = guild.channels.cache.get(cfg.canal_threads || cfg.painel?.canal);
	if (!pai || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(pai.type)) {
		return interaction.editReply(efemero(textoBot("eventostickets__canal_dos_tickets_nao")));
	}
	const atualizado = await ticketconfig.findOneAndUpdate({ guildID: guild.id }, { $inc: { contador: 1 } }, { new: true }).lean();
	const numero = atualizado.contador;
	const membro = await guild.members.fetch(interaction.user.id);
	const varsNome = { numero: String(numero).padStart(4, "0"), usuario_tag: membro.user.username, usuario_nome: membro.displayName, categoria: cat.nome };
	const nome = V2.fill(cfg.nome_thread || "🎫・{numero}・{usuario_tag}", varsNome).slice(0, 100) || `ticket-${numero}`;

	let thread;
	try {
		thread = await pai.threads.create({
			name: nome,
			type: ChannelType.PrivateThread,
			invitable: false,
			autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
			reason: `Ticket #${numero} de ${membro.user.username}`,
		});
	} catch (err) {
		console.error("[TICKETS] Criar thread:", err);
		return interaction.editReply(efemero(textoBot("eventostickets__nao_consegui_criar_ticket")));
	}
	await thread.members.add(membro.id).catch(() => {});

	const ticket = await tickets.create({
		guildID: guild.id,
		numero,
		threadId: thread.id,
		userID: membro.id,
		categoria: cat.id,
		categoriaNome: cat.nome,
		departamento: departamentoDe(cfg, cat.departamento)?.id || "",
		respostas,
	});
	threadsAbertas.add(thread.id);

	const depto = departamentoDe(cfg, ticket.departamento);
	const { chamar: cargos } = A.equipeDe(cfg, ticket);
	await chamarEquipe(guild, thread, cargos);

	const tpl = V2.escolher(cat.mensagem_abertura || cfg.mensagem_abertura, DEFS.abertura.padrao, DEFS.abertura);
	const vars = {
		...V2.varsServidor(guild, await cache.getEmbedColor()),
		...V2.varsUsuario(membro.user, membro),
		numero: String(numero),
		categoria: cat.nome,
		respostas: respostas.length ? respostas.map((r) => `**${r.pergunta}**\n${r.resposta || "-"}`).join("\n\n") : "-# Sem formulário.",
		suporte: cargos.length ? cargos.map((r) => `<@&${r}>`).join(" ") : "a equipe",
		departamento: depto?.nome || "",
		aberto_em: `<t:${Math.floor(Date.now() / 1000)}:R>`,
	};
	const id = String(ticket._id);
	const acoes = {
		assumir: { customId: `tk:assumir:${id}` },
		adicionar: { customId: `tk:add:${id}` },
		remover: { customId: `tk:rem:${id}` },
		...(cfg.usar_departamentos && cfg.departamentos?.length > 1 ? { departamento: { customId: `tk:depto:${id}` } } : {}),
		prioridade: { customId: `tk:prio:${id}` },
		transcript: { customId: `tk:transcript:${id}` },
		fechar: { customId: `tk:fechar:${id}` },
	};
	await thread
		.send({ ...V2.payload(tpl, vars, { acoes }), allowedMentions: { users: [membro.id], roles: cfg.mencionar_suporte !== false ? cargos : [] } })
		.then((m) => m.pin().catch(() => {}))
		.catch((err) => console.error("[TICKETS] Abertura:", err.message));

	if (cfg.horario?.fora !== "bloquear" && !A.dentroDoHorario(cfg.horario, new Date(), fuso())) {
		await avisar(thread, cfg.horario.aviso || textoBot("eventostickets__aviso_fora_horario", varsHorario(cfg.horario)));
	}

	if (cat.tipo === "migracao") {
		await require("./eventosMigRec")
			.aoAbrirMigracao(guild, ticket, thread, respostas, membro)
			.catch((err) => console.error("[TICKETS] Migração:", err.message));
	}

	await log(guild, cfg, `Ticket #${numero} aberto`, "adicionou", [
		{ nome: "Autor:", valor: `<@${membro.id}>` },
		{ nome: "Categoria:", valor: cat.nome },
		...(depto ? [{ nome: "Departamento:", valor: depto.nome }] : []),
		{ nome: "Ticket:", valor: `<#${thread.id}>` },
	]);
	return interaction.editReply(efemero(textoBot("eventostickets__ticket_criado", { thread_id: thread.id })));
}

async function carregarTicket(interaction, id) {
	const ticket = await tickets.findById(id).catch(() => null);
	if (!ticket || ticket.guildID !== interaction.guild.id) {
		await responder(interaction, efemero(textoBot("eventostickets__ticket_nao_encontrado")));
		return {};
	}
	const cfg = await obterConfig(interaction.guild.id);
	const member = await interaction.guild.members.fetch(interaction.user.id);
	return { ticket, cfg, member, suporte: ehSuporte(cfg, member, ticket) };
}

async function assumir(interaction, id) {
	const { ticket, member, suporte } = await carregarTicket(interaction, id);
	if (!ticket) return;
	if (!suporte) return responder(interaction, efemero(textoBot("eventostickets__suporte_pode_assumir")));
	if (ticket.status !== "aberto") return responder(interaction, efemero(textoBot("eventostickets__este_ticket_foi_fechado")));
	if (ticket.assumidoPor === member.id) return responder(interaction, efemero(textoBot("eventostickets__voce_assumiu_este_ticket")));
	await interaction.deferUpdate().catch(() => {});
	await definirAtendente(interaction.guild, ticket, member, member.id);
}

async function definirAtendente(guild, ticket, member, porId) {
	const cfg = await obterConfig(guild.id);
	const anterior = ticket.assumidoPor;
	await tickets.updateOne({ _id: ticket._id }, { $set: { assumidoPor: member.id, assumidoEm: new Date() } });
	const thread = await guild.channels.fetch(ticket.threadId).catch(() => null);
	if (thread) {
		await thread.members.add(member.id).catch(() => {});
		const vars = {
			...V2.varsServidor(guild, await cache.getEmbedColor()),
			atendente: `<@${member.id}>`,
			atendente_nome: member.displayName,
			atendente_avatar: member.displayAvatarURL({ size: 256, extension: "png" }),
			anterior: anterior && anterior !== member.id ? `Antes: <@${anterior}>` : "",
			numero: String(ticket.numero),
			categoria: ticket.categoriaNome || "",
		};
		await thread.send(V2.payload(V2.escolher(cfg.mensagem_assumido, DEFS.assumido.padrao, DEFS.assumido), vars, {}, { mencoes: SEM_MENCAO })).catch(() => {});
	}
	await log(guild, cfg, `Ticket #${ticket.numero} assumido`, "editou", [
		{ nome: "Atendente:", valor: `<@${member.id}>` },
		...(porId !== member.id ? [{ nome: "Definido por:", valor: `<@${porId}>` }] : []),
	]);
}

async function transferir(guild, ticket, deptoId, porId) {
	const cfg = await obterConfig(guild.id);
	const depto = departamentoDe(cfg, deptoId);
	if (!depto) throw new Error("Esse departamento não existe mais.");
	if (ticket.departamento === depto.id) return;
	await tickets.updateOne({ _id: ticket._id }, { $set: { departamento: depto.id, assumidoPor: null, assumidoEm: null } });
	const thread = await guild.channels.fetch(ticket.threadId).catch(() => null);
	if (thread) {
		const { chamar } = A.equipeDe(cfg, { categoria: "", departamento: depto.id });
		await chamarEquipe(guild, thread, chamar);
		await avisar(thread, textoBot("eventostickets__transferido", { autor: `<@${porId}>`, departamento: depto.nome, cargos: chamar.map((r) => `<@&${r}>`).join(" ") }), { roles: cfg.mencionar_suporte !== false ? chamar : [] });
	}
	await log(guild, cfg, `Ticket #${ticket.numero} transferido`, "editou", [
		{ nome: "Para:", valor: depto.nome },
		{ nome: "Por:", valor: `<@${porId}>` },
	]);
}

async function mudarPrioridade(guild, ticket, prioridade, porId) {
	const p = A.PRIORIDADES[prioridade];
	if (!p) throw new Error("Prioridade inválida.");
	if (ticket.prioridade === prioridade) return;
	await tickets.updateOne({ _id: ticket._id }, { $set: { prioridade } });
	const thread = await guild.channels.fetch(ticket.threadId).catch(() => null);
	if (thread) await avisar(thread, textoBot("eventostickets__prioridade_mudou", { icone: p.emoji, autor: `<@${porId}>`, prioridade: p.nome }));
}

async function pedirEscolha(interaction, id, tipo) {
	const { ticket, cfg, suporte } = await carregarTicket(interaction, id);
	if (!ticket) return;
	if (!suporte) return responder(interaction, efemero(textoBot("eventostickets__suporte_pode_mudar")));
	if (ticket.status !== "aberto") return responder(interaction, efemero(textoBot("eventostickets__este_ticket_foi_fechado")));
	const ehDepto = tipo === "depto";
	const options = ehDepto
		? (cfg.departamentos || []).slice(0, 25).map((d) => ({ label: d.nome.slice(0, 100), value: d.id, description: d.descricao?.slice(0, 100) || undefined, emoji: V2.parseEmoji(V2.fill(d.emoji || "", {})), default: d.id === ticket.departamento }))
		: Object.entries(A.PRIORIDADES).map(([value, p]) => ({ label: p.nome, value, emoji: { name: p.emoji }, default: value === (ticket.prioridade || "normal") }));
	return interaction.reply(efemero(textoBot(ehDepto ? "eventostickets__escolha_departamento" : "eventostickets__escolha_prioridade"), [ROW({ type: 3, custom_id: `tk:${tipo}sel:${id}`, options })]));
}

async function aoEscolher(interaction, id, tipo) {
	const { ticket, member, suporte } = await carregarTicket(interaction, id);
	if (!ticket) return;
	if (!suporte) return interaction.update(semEfemero(efemero(textoBot("eventostickets__suporte_pode_mudar"))));
	await interaction.deferUpdate();
	const valor = interaction.values[0];
	const erro = await (tipo === "depto" ? transferir : mudarPrioridade)(interaction.guild, ticket, valor, member.id).then(() => null, (err) => err.message);
	return interaction.editReply(semEfemero(efemero(erro ? `${e("erro")} ${erro}` : textoBot("eventostickets__pronto", { feitos: tipo === "depto" ? "ticket transferido" : "prioridade alterada" }))));
}

async function payloadRanking(guild, periodo) {
	const cfg = (await obterConfig(guild.id)) || {};
	const tipo = A.PERIODOS[periodo] ? periodo : cfg.ranking?.periodo || "mes";
	const lista = await A.rankingEquipe(guild.id, tipo);
	const posicao = (i) => (i < 3 ? cache.getEmoji(`rank_${i + 1}`) : `**${i + 1}.**`);
	const vars = {
		...V2.varsServidor(guild, await cache.getEmbedColor()),
		periodo: A.PERIODOS[tipo].nome,
		total: String(lista.reduce((s, p) => s + p.assumidos, 0)),
		ranking:
			lista
				.slice(0, 10)
				.map((p, i) => [`${posicao(i)} <@${p.id}>`, `**${p.assumidos}** ${p.assumidos === 1 ? "ticket" : "tickets"}`, p.nota ? `${p.nota}★` : "", p.resposta_ms ? `responde em ${A.duracao(p.resposta_ms)}` : ""].filter(Boolean).join(" · "))
				.join("\n") || textoBot("eventostickets__ranking_vazio"),
		atualizado: `<t:${Math.floor(Date.now() / 1000)}:R>`,
	};
	return V2.payload(V2.escolher(cfg.ranking?.mensagem, DEFS.ranking.padrao, DEFS.ranking), vars, {}, { mencoes: SEM_MENCAO });
}

async function publicarRanking(guild) {
	const cfg = (await obterConfig(guild.id)) || {};
	const msg = await publicarFixo(guild, cfg.ranking, await payloadRanking(guild));
	await ticketconfig.updateOne({ guildID: guild.id }, { $set: { "ranking.message_id": msg.id } });
	return msg;
}

async function pedirMembros(interaction, id, modo) {
	const { ticket, cfg, member, suporte } = await carregarTicket(interaction, id);
	if (!ticket) return;
	const dono = ticket.userID === member.id;
	if (ticket.status !== "aberto") return responder(interaction, efemero(textoBot("eventostickets__este_ticket_foi_fechado")));
	if (modo === "add" && !suporte && !(dono && cfg.dono_pode_adicionar)) return responder(interaction, efemero(textoBot("eventostickets__suporte_pode_adicionar_pessoas")));
	if (modo === "rem" && !suporte) return responder(interaction, efemero(textoBot("eventostickets__suporte_pode_remover_pessoas")));
	return interaction.reply(
		efemero(modo === "add" ? textoBot("eventostickets__quem_voce_quer_adicionar") : textoBot("eventostickets__quem_voce_quer_remover"), [
			ROW({ type: 5, custom_id: `tk:${modo}sel:${id}`, placeholder: "Escolha até 10 pessoas", min_values: 1, max_values: 10 }),
		])
	);
}

async function alterarMembros(guild, ticket, ids, modo, porId) {
	const thread = await guild.channels.fetch(ticket.threadId).catch(() => null);
	if (!thread) throw new Error("A thread do ticket não existe mais.");
	const feitos = [];
	for (const uid of ids) {
		if (modo === "rem" && uid === ticket.userID) continue;
		const ok = modo === "add" ? await thread.members.add(uid).then(() => true, () => false) : await thread.members.remove(uid).then(() => true, () => false);
		if (ok) feitos.push(uid);
	}
	if (!feitos.length) return [];
	await tickets.updateOne(
		{ _id: ticket._id },
		modo === "add" ? { $addToSet: { membros: { $each: feitos } } } : { $pull: { membros: { $in: feitos } } }
	);
	await thread.send({
		components: [{ type: 17, components: [T(`${modo === "add" ? e("add") : e("rem")} <@${porId}> ${modo === "add" ? "adicionou" : "removeu"} ${feitos.map((u) => `<@${u}>`).join(", ")}.`)] }],
		flags: MessageFlags.IsComponentsV2,
		allowedMentions: modo === "add" ? { users: feitos } : SEM_MENCAO,
	});
	return feitos;
}

async function aoSelecionarMembros(interaction, id, modo) {
	const { ticket, cfg, member, suporte } = await carregarTicket(interaction, id);
	if (!ticket) return;
	if (!suporte && !(modo === "add" && ticket.userID === member.id && cfg.dono_pode_adicionar)) return interaction.update(semEfemero(efemero(textoBot("eventostickets__sem_permissao"))));
	const ids = interaction.values.filter((u) => !interaction.users.get(u)?.bot);
	try {
		const feitos = await alterarMembros(interaction.guild, ticket, ids, modo, member.id);
		await log(interaction.guild, cfg, `Ticket #${ticket.numero}: ${modo === "add" ? "pessoas adicionadas" : "pessoas removidas"}`, modo === "add" ? "adicionou" : "removeu", [
			{ nome: "Por:", valor: `<@${member.id}>` },
			{ nome: "Quem:", valor: feitos.map((u) => `<@${u}>`).join(", ") || "-" },
		]);
		return interaction.update(semEfemero(efemero(feitos.length ? textoBot("eventostickets__pronto", { feitos: feitos.map((u) => `<@${u}>`).join(", ") }) : textoBot("eventostickets__ninguem_foi_alterado"))));
	} catch (err) {
		return interaction.update(semEfemero(efemero(`${e("erro")} ${err.message}`)));
	}
}

async function enviarTranscript(interaction, id) {
	const { ticket, member, suporte } = await carregarTicket(interaction, id);
	if (!ticket) return;
	if (!suporte) return responder(interaction, efemero(textoBot("eventostickets__suporte_pode_gerar_transcript")));
	await interaction.deferReply({ flags: MessageFlags.Ephemeral });
	const thread = await interaction.guild.channels.fetch(ticket.threadId).catch(() => null);
	if (!thread) return interaction.editReply({ content: textoBot("eventostickets__thread_nao_encontrada") });
	const { html } = await gerarTranscript(thread, { titulo: `Ticket #${ticket.numero} · ${ticket.categoriaNome}`, info: [["Gerado por", member.user.username]] });
	return interaction.editReply({ content: textoBot("eventostickets__transcript_ticket", { numero: ticket.numero }), files: [new AttachmentBuilder(Buffer.from(html), { name: `ticket-${ticket.numero}.html` })] });
}

async function pedirFechamento(interaction, id) {
	const { ticket, cfg, member, suporte } = await carregarTicket(interaction, id);
	if (!ticket) return;
	if (ticket.status !== "aberto") return responder(interaction, efemero(textoBot("eventostickets__este_ticket_foi_fechado")));
	if (!suporte && !(ticket.userID === member.id && cfg.dono_pode_fechar !== false)) return responder(interaction, efemero(textoBot("eventostickets__voce_nao_pode_fechar")));
	if (cfg.pedir_motivo !== false) {
		const modal = new ModalBuilder()
			.setCustomId(`tk:fecharm:${id}`)
			.setTitle(`Fechar ticket #${ticket.numero}`)
			.addLabelComponents(
				new LabelBuilder()
					.setLabel("Motivo")
					.setTextInputComponent(new TextInputBuilder().setCustomId("motivo").setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(500).setPlaceholder("Resolvido, dúvida respondida…"))
			);
		return interaction.showModal(modal);
	}
	await interaction.deferReply({ flags: MessageFlags.Ephemeral });
	await fecharTicket(interaction.guild, ticket, member.id, "");
	return interaction.editReply(efemero(textoBot("eventostickets__ticket_fechado"))).catch(() => {});
}

const { duracao } = A;

async function fecharTicket(guild, ticketDoc, porId, motivo) {
	const ticket = await tickets.findOneAndUpdate(
		{ _id: ticketDoc._id, status: "aberto" },
		{ $set: { status: "fechado", fechadoEm: new Date(), fechadoPor: porId, motivo: (motivo || "").slice(0, 500) } },
		{ new: true }
	);
	if (!ticket) return null;
	threadsAbertas.delete(ticket.threadId);
	const cfg = (await obterConfig(guild.id)) || {};
	const thread = await guild.channels.fetch(ticket.threadId).catch(() => null);
	const autor = await guild.client.users.fetch(ticket.userID).catch(() => null);
	const info = [
		["Autor", autor?.username ?? ticket.userID],
		["Categoria", ticket.categoriaNome],
		["Fechado por", porId === guild.client.user.id ? "Sistema" : (guild.members.cache.get(porId)?.user.username ?? porId)],
		["Duração", duracao(Date.now() - ticket.abertoEm.getTime())],
	];
	let html = null;
	let total = 0;
	if (thread) ({ html, total } = await gerarTranscript(thread, { titulo: `Ticket #${ticket.numero} · ${ticket.categoriaNome}`, info }).catch(() => ({ html: null, total: 0 })));
	const arquivo = () => (html ? [new AttachmentBuilder(Buffer.from(html), { name: `ticket-${ticket.numero}.html` })] : []);

	const campos = [
		{ nome: "Autor:", valor: `<@${ticket.userID}>` },
		{ nome: "Categoria:", valor: ticket.categoriaNome || "-" },
		{ nome: "Assumido por:", valor: ticket.assumidoPor ? `<@${ticket.assumidoPor}>` : "Ninguém" },
		{ nome: "Fechado por:", valor: `<@${porId}>` },
		{ nome: "Motivo:", valor: ticket.motivo || "Sem motivo" },
		{ nome: "Duração / mensagens:", valor: `${duracao(Date.now() - ticket.abertoEm.getTime())} · ${total}` },
	];
	const canalT = guild.channels.cache.get(cfg.canal_transcripts);
	if (canalT?.isTextBased() && html) {
		const enviado = await canalT
			.send({ ...payloadV2(containerLog({ cor: corLog("removeu"), titulo: `Ticket #${ticket.numero} fechado`, campos, rodape: guild.name, timestamp: true })), files: arquivo() })
			.catch(() => null);
		const url = enviado?.attachments.first()?.url;
		if (url) await tickets.updateOne({ _id: ticket._id }, { $set: { transcriptUrl: url, transcriptMsg: { canal: canalT.id, id: enviado.id } } });
	}
	await log(guild, cfg, `Ticket #${ticket.numero} fechado`, "removeu", campos);

	if (autor) {
		const comNota = cfg.avaliacao !== false;
		const vars = {
			...V2.varsServidor(guild, await cache.getEmbedColor()),
			...V2.varsUsuario(autor, guild.members.cache.get(autor.id)),
			numero: String(ticket.numero),
			categoria: ticket.categoriaNome || "",
			atendente: ticket.assumidoPor ? `<@${ticket.assumidoPor}>` : "a equipe",
			motivo: ticket.motivo || "Sem motivo",
			duracao: duracao(Date.now() - ticket.abertoEm.getTime()),
			avaliacao: comNota ? textoBot("eventostickets__pergunta_avaliacao") : "",
		};
		const estrelas = ROW(...[1, 2, 3, 4, 5].map((n) => ({ type: 2, style: 2, label: "⭐".repeat(n), custom_id: `tk:nota:${ticket._id}:${n}` })));
		const dm = V2.payload(V2.escolher(cfg.mensagem_fechado, DEFS.fechado.padrao, DEFS.fechado), vars, { slots: { avaliar: comNota ? [estrelas] : [] } });
		await autor.send({ ...dm, files: cfg.transcript_dm !== false ? arquivo() : [] }).catch(() => {});
	}

	if (thread) {
		await thread
			.send({
				components: [{ type: 17, components: [T(textoBot("eventostickets__ticket_fechado_por", { por_id: porId, valor: ticket.motivo ? `\n**Motivo:** ${ticket.motivo}` : "" }))] }],
				flags: MessageFlags.IsComponentsV2,
				allowedMentions: SEM_MENCAO,
			})
			.catch(() => {});
		if (cfg.apagar_ao_fechar) setTimeout(() => thread.delete(`Ticket #${ticket.numero} fechado`).catch(() => {}), 5000);
		else {
			await thread.setLocked(true).catch(() => {});
			await thread.setArchived(true).catch(() => {});
		}
	}
	return ticket;
}

async function avaliar(interaction, id, nota) {
	const ticket = await tickets.findById(id).catch(() => null);
	if (!ticket || ticket.userID !== interaction.user.id) return interaction.reply({ content: textoBot("eventostickets__avaliacao_invalida"), ephemeral: true });
	if (ticket.avaliacao?.nota) return interaction.reply({ content: textoBot("eventostickets__voce_avaliou_este_atendimento"), ephemeral: true });
	ticket.avaliacao = { nota, em: new Date() };
	await ticket.save();
	await interaction.update({ flags: MessageFlags.IsComponentsV2, components: [{ type: 17, components: [T(textoBot("eventostickets__obrigado_voce_deu_para", { repeat: "⭐".repeat(nota), numero: ticket.numero }))] }] });
	const guild = interaction.client.guilds.cache.get(ticket.guildID);
	if (guild) {
		const cfg = (await obterConfig(guild.id)) || {};
		await log(guild, cfg, `Ticket #${ticket.numero} avaliado`, "editou", [
			{ nome: "Nota:", valor: `${"⭐".repeat(nota)} (${nota}/5)` },
			{ nome: "Atendido por:", valor: ticket.assumidoPor ? `<@${ticket.assumidoPor}>` : "-" },
		]);
	}
}

async function aoInteragir(interaction) {
	const id = interaction.customId || "";
	if (!id.startsWith("tk:")) return;
	const [, acao, arg, extra] = id.split(":");
	if (acao === "nota" && interaction.isButton()) return avaliar(interaction, arg, Number(extra));
	if (!interaction.inGuild()) return;

	if (acao === "abrir" && interaction.isButton()) return iniciarAbertura(interaction, arg);
	if (acao === "cat" && interaction.isStringSelectMenu()) {
		interaction.message.edit(await payloadPainel(interaction.guild, await obterConfig(interaction.guild.id))).catch(() => {});
		return iniciarAbertura(interaction, interaction.values[0]);
	}
	if (acao === "form" && interaction.isModalSubmit()) {
		const cfg = await obterConfig(interaction.guild.id);
		const cat = categoriaDe(cfg, arg);
		if (!cat) return interaction.reply(efemero(textoBot("eventostickets__categoria_nao_encontrada")));
		await interaction.deferReply({ flags: MessageFlags.Ephemeral });
		const respostas = cat.perguntas.slice(0, 5).map((p) => {
			let r = "";
			try {
				r = interaction.fields.getTextInputValue(p.id) || "";
			} catch {
			}
			return { id: p.id, pergunta: p.label, resposta: r.trim() };
		});
		return criarTicket(interaction, cfg, cat, respostas);
	}
	if (acao === "assumir") return assumir(interaction, arg);
	if (acao === "add" || acao === "rem") return pedirMembros(interaction, arg, acao);
	if ((acao === "addsel" || acao === "remsel") && interaction.isUserSelectMenu()) return aoSelecionarMembros(interaction, arg, acao.slice(0, 3));
	if ((acao === "depto" || acao === "prio") && interaction.isButton()) return pedirEscolha(interaction, arg, acao);
	if ((acao === "deptosel" || acao === "priosel") && interaction.isStringSelectMenu()) return aoEscolher(interaction, arg, acao.slice(0, -3));
	if (acao === "transcript") return enviarTranscript(interaction, arg);
	if (acao === "fechar") return pedirFechamento(interaction, arg);
	if (acao === "fecharm" && interaction.isModalSubmit()) {
		const { ticket, cfg, member, suporte } = await carregarTicket(interaction, arg);
		if (!ticket) return;
		if (!suporte && !(ticket.userID === member.id && cfg.dono_pode_fechar !== false)) return interaction.reply(efemero(textoBot("eventostickets__sem_permissao")));
		await interaction.deferReply({ flags: MessageFlags.Ephemeral });
		await fecharTicket(interaction.guild, ticket, member.id, interaction.fields.getTextInputValue("motivo"));
		return interaction.editReply(efemero(textoBot("eventostickets__ticket_fechado"))).catch(() => {});
	}
}

async function aoMensagem(message) {
	if (!message.channel?.isThread?.() || !threadsAbertas.has(message.channel.id) || message.author.bot) return;
	const filtro = { threadId: message.channel.id, status: "aberto" };
	const ticket = await tickets.findOneAndUpdate(filtro, { $set: { ultimaAtividade: new Date(), avisadoEm: null }, $inc: { mensagens: 1 } }, { new: true }).lean();
	if (!ticket || ticket.userID === message.author.id) return;
	const cfg = await obterConfig(message.guild.id);
	const member = message.member || (await message.guild.members.fetch(message.author.id).catch(() => null));
	if (!ehSuporte(cfg || {}, member, ticket)) return;
	const id = member.id;
	const somou = await tickets.updateOne({ _id: ticket._id, "atendentes.id": id }, { $inc: { "atendentes.$.mensagens": 1 } });
	if (!somou.matchedCount) await tickets.updateOne({ _id: ticket._id }, { $push: { atendentes: { id, mensagens: 1 } } });
	if (!ticket.primeiraRespostaEm) await tickets.updateOne({ _id: ticket._id, primeiraRespostaEm: null }, { $set: { primeiraRespostaEm: new Date(), primeiraRespostaPor: id } });
	if (cfg.assumir_ao_responder && !ticket.assumidoPor) await definirAtendente(message.guild, ticket, member, id);
}

async function verificarInatividade(client) {
	const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
	if (!guild) return;
	const cfg = await obterConfig(guild.id);
	const horas = Number(cfg?.inatividade_horas) || 0;
	if (!cfg?.ativo || horas <= 0) return;
	const limite = new Date(Date.now() - horas * 3600_000);
	const antes = Math.min(horas - 1, Number(cfg.inatividade_aviso_horas) || 0);
	if (antes > 0) {
		const quase = await tickets.find({ guildID: guild.id, status: "aberto", avisadoEm: null, ultimaAtividade: { $lt: new Date(Date.now() - (horas - antes) * 3600_000), $gte: limite } }).limit(20);
		for (const t of quase) {
			await tickets.updateOne({ _id: t._id }, { $set: { avisadoEm: new Date() } });
			const thread = await guild.channels.fetch(t.threadId).catch(() => null);
			const quando = `<t:${Math.floor((t.ultimaAtividade.getTime() + horas * 3600_000) / 1000)}:R>`;
			if (thread) await avisar(thread, textoBot("eventostickets__aviso_inatividade", { usuario_id: t.userID, quando }), { users: [t.userID] });
		}
	}
	for (const t of await tickets.find({ guildID: guild.id, status: "aberto", ultimaAtividade: { $lt: limite } }).limit(20)) {
		await fecharTicket(guild, t, client.user.id, `Fechado por inatividade (${horas}h sem mensagens)`).catch((err) => console.error("[TICKETS] Inatividade:", err.message));
	}
}

async function aoSairDoServidor(guild, userID) {
	for (const t of await tickets.find({ guildID: guild.id, status: "aberto", $or: [{ userID }, { assumidoPor: userID }] }).lean()) {
		const atendia = t.assumidoPor === userID;
		if (atendia) await tickets.updateOne({ _id: t._id, assumidoPor: userID }, { $set: { assumidoPor: null, assumidoEm: null } });
		const thread = await guild.channels.fetch(t.threadId).catch(() => null);
		if (thread) await avisar(thread, textoBot(t.userID === userID ? "eventostickets__autor_saiu" : "eventostickets__atendente_saiu", { usuario_id: userID }));
	}
}

async function aoApagarThread(thread) {
	if (!threadsAbertas.has(thread.id)) return;
	threadsAbertas.delete(thread.id);
	await tickets.updateOne({ threadId: thread.id, status: "aberto" }, { $set: { status: "fechado", fechadoEm: new Date(), motivo: "Thread apagada manualmente" } });
}

let ultimoRanking = 0;
async function atualizarRanking(client) {
	if (Date.now() - ultimoRanking < 55 * 60_000) return;
	ultimoRanking = Date.now();
	const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
	const cfg = guild && (await obterConfig(guild.id));
	if (!cfg?.ativo || !cfg.ranking?.canal || !cfg.ranking.message_id) return;
	const erro = await guild.channels.cache
		.get(cfg.ranking.canal)
		?.messages.edit(cfg.ranking.message_id, await payloadRanking(guild))
		.then(() => null, (err) => err);
	if (erro?.code === 10008) await ticketconfig.updateOne({ guildID: guild.id }, { $set: { "ranking.message_id": "" } });
}

const ticketDaThread = (threadId) => tickets.findOne({ threadId, status: "aberto" });

let iniciado = false;
module.exports = {
	name: Events.ClientReady,
	once: true,
	DEFS,
	publicarPainel,
	publicarRanking,
	payloadRanking,
	iniciarAbertura,
	definirAtendente,
	transferir,
	mudarPrioridade,
	fecharTicket,
	alterarMembros,
	aoSairDoServidor,
	ticketDaThread,
	ehSuporte,
	obterConfig,
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		const abertos = await tickets.find({ status: "aberto" }, { threadId: 1 }).lean();
		for (const t of abertos) threadsAbertas.add(t.threadId);
		const logErro = (err) => console.error("[TICKETS]", err);
		client.on(Events.InteractionCreate, (i) =>
			aoInteragir(i).catch((err) => {
				logErro(err);
				if (i.isRepliable() && !i.replied && !i.deferred) i.reply(efemero(textoBot("eventostickets__algo_deu_errado"))).catch(() => {});
				else if (i.deferred) i.editReply(efemero(textoBot("eventostickets__algo_deu_errado"))).catch(() => {});
			})
		);
		client.on(Events.MessageCreate, (m) => aoMensagem(m).catch(() => {}));
		client.on(Events.ThreadDelete, (t) => aoApagarThread(t).catch(logErro));
		setInterval(() => {
			verificarInatividade(client).catch(logErro);
			atualizarRanking(client).catch(logErro);
		}, 15 * 60_000).unref?.();
	},
};
