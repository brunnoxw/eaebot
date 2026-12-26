const textoBot = require("../utils/textos").registrar("Tellonym", {
	eventostellonym__tellonym_esta_desligado: "{emoji:erro} O Tellonym está desligado.",
	eventostellonym__voce_nao_pode_enviar: "{emoji:block} Você não pode enviar tells.",
	eventostellonym__aguarde_para_mandar_outro: "{emoji:relogio} Aguarde **{falta}s** para mandar outro tell.",
	eventostellonym__sua_mensagem_tem_uma: "{emoji:block} Sua mensagem tem uma palavra bloqueada.",
	eventostellonym__nao_para_marcar_bots: "{emoji:erro} Não dá para marcar bots.",
	eventostellonym__nao_pode_ser_marcado: "{emoji:block} {m} não pode ser marcado(a).",
	eventostellonym__canal_tells_nao_existe: "{emoji:erro} O canal de tells não existe mais.",
	eventostellonym__tell_publicado: "{emoji:certo} Tell #{numero} publicado! {url}",
	eventostellonym__enviado_para_aprovacao: "{emoji:relogio} Tell #{numero} enviado! Ele aparece assim que a equipe aprovar.",
	eventostellonym__canal_aprovacao_nao_existe: "{emoji:erro} O canal de aprovação não existe mais. Avise a staff.",
	eventostellonym__voce_nao_pode_avaliar: "{emoji:block} Você não pode aprovar nem negar tells.",
	eventostellonym__tell_ja_avaliado: "{emoji:alerta} Esse tell já foi avaliado.",
	eventostellonym__curtidas_desligadas: "{emoji:lock} As curtidas estão desligadas.",
	eventostellonym__voce_curtiu: "{emoji:heart} Você curtiu o tell #{numero}.",
	eventostellonym__voce_descurtiu: "Você tirou a curtida do tell #{numero}.",
	eventostellonym__comentarios_estao_desligados: "{emoji:lock} Os comentários estão desligados.",
	eventostellonym__voce_nao_pode_comentar: "{emoji:block} Você não pode comentar.",
	eventostellonym__esse_tell_nao_existe: "{emoji:erro} Esse tell não existe mais.",
	eventostellonym__seu_comentario_tem_uma: "{emoji:block} Seu comentário tem uma palavra bloqueada.",
	eventostellonym__aguarde_para_comentar_novo: "{emoji:relogio} Aguarde **{falta}s** para comentar de novo.",
	eventostellonym__comentario_publicado: "{emoji:certo} Comentário publicado!",
	eventostellonym__comentario_item: "**{autor}** · {quando}\n{texto}",
	eventostellonym__sem_comentarios: "-# Ninguém comentou ainda. Seja o primeiro!",
	eventostellonym__voce_denunciou_este_tell: "{emoji:alerta} Você já denunciou este tell.",
	eventostellonym__denuncia_enviada_para_staff: "{emoji:certo} Denúncia enviada para a staff. Obrigado!",
	eventostellonym__algo_deu_errado: "{emoji:erro} Algo deu errado.",
});

const {
	Events,
	MessageFlags,
	PermissionFlagsBits,
	AttachmentBuilder,
	ModalBuilder,
	LabelBuilder,
	TextInputBuilder,
	TextInputStyle,
	UserSelectMenuBuilder,
	StringSelectMenuBuilder,
} = require("discord.js");
const { tellonymconfig, tells } = require("../database/models/tellonym");
const { containerLog, payloadV2 } = require("../utils/componentesV2");
const { corLog } = require("../utils/coresLog");
const { cardTellonym, TEMA } = require("../utils/cardsCanvas");
const V2 = require("../utils/mensagensV2");
const { visualTellDoBanco } = require("../utils/visualCard");

const { T, SEP, IMG, CONTAINER, BTN, ROW, LINK } = V2.montar;
const POR_PAGINA = 8;

const P_TELL = [
	["imagem", "Card gerado pelo bot (use numa galeria)", "attachment://imagem.png"],
	["numero", "Número do tell", "42"],
	["marcados", "Quem foi marcado (menções) ou vazio", "<@1>"],
	["autor", "Quem mandou (menção) ou 'Anônimo'", "Anônimo"],
	["texto", "Texto do tell", "sua voz é muito bonita"],
	["comentarios", "Quantidade de comentários", "3"],
	["curtidas", "Quantidade de curtidas", "12"],
];
const P_DECISAO = [
	["numero", "Número do tell", "42"],
	["texto", "Texto do tell", "sua voz é muito bonita"],
	["marcados", "Quem foi marcado ou 'Ninguém'", "<@1>"],
	["autor", "Quem mandou, ou 'Oculto' se você escolheu não mostrar", "Oculto"],
	["modo", "Anônimo ou Identificado", "Anônimo"],
	["avaliador", "Quem aprovou ou negou (menção)", "<@2>"],
	["motivo", "Motivo da recusa ('Não informado' se vazio)", "Ofensivo"],
	["link", "Link do tell publicado (vazio se negado)", "https://discord.com/channels/1/2/3"],
	["quando", "Quando foi avaliado (relativo)", "<t:1700000000:R>"],
];
const P_DM = [["numero", "Número do tell", "42"], ["texto", "Texto do tell", "sua voz é muito bonita"], ["link", "Link do tell", "https://discord.com/channels/1/2/3"]];

const DEFS = {
	painel: {
		nome: "Painel do Tellonym",
		descricao: "Mensagem fixa com o botão para enviar tells.",
		imagem: false,
		acoes: { enviar: "Enviar tell" },
		selects: {},
		placeholders: [...V2.P_SERVIDOR, ["canal_tells", "Canal onde os tells aparecem", "#tellonym"]],
		padrao: [
			CONTAINER([
				T("## {emoji:msg} Tellonym\nMande uma mensagem **anônima** e, se quiser, **marque alguém**. Ela aparece como um card em {canal_tells} e todo mundo pode comentar."),
				SEP(),
				ROW(BTN(3, "Enviar tell", null, "enviar")),
				T("-# Use com respeito."),
			]),
		],
	},
	tell: {
		nome: "Tell publicado",
		descricao: "Mensagem com o card que vai para o canal de tells.",
		imagem: true,
		acoes: { curtir: "Curtir", comentar: "Comentar", ver_comentarios: "Ver comentários", denunciar: "Denunciar" },
		selects: {},
		placeholders: [...P_TELL, ...V2.P_SERVIDOR],
		padrao: [
			CONTAINER([
				IMG(),
				ROW(
					BTN(2, "{curtidas}", "{emoji:heart}", "curtir"),
					BTN(2, "Comentar", null, "comentar"),
					BTN(2, "Ver comentários ({comentarios})", null, "ver_comentarios"),
					BTN(2, "Denunciar", null, "denunciar")
				),
			]),
		],
	},
	aprovacao: {
		nome: "Pedido de aprovação",
		descricao: "Vai para o canal de aprovação quando alguém manda um tell.",
		imagem: false,
		acoes: { aprovar: "Aprovar e publicar", negar: "Negar (pede o motivo)" },
		selects: {},
		placeholders: [
			["numero", "Número do tell", "42"],
			["texto", "Texto do tell", "sua voz é muito bonita"],
			["marcados", "Quem foi marcado ou 'Ninguém'", "<@1>"],
			["autor", "Quem mandou, ou 'Oculto' se você escolheu não mostrar", "Oculto"],
			["modo", "Anônimo ou Identificado", "Anônimo"],
			...V2.P_SERVIDOR,
		],
		padrao: [
			CONTAINER([
				T("## {emoji:msg} Tell #{numero} para aprovar"),
				T(">>> {texto}"),
				SEP(),
				T("**Marcados:** {marcados}\n**Autor:** {autor}\n**Envio:** {modo}"),
				ROW(BTN(3, "Aprovar", null, "aprovar"), BTN(4, "Negar", null, "negar")),
			]),
		],
	},
	aprovado: {
		nome: "Depois de aprovar",
		descricao: "Fica no lugar do pedido, no canal de aprovação, quando alguém aprova.",
		acoes: {},
		selects: {},
		placeholders: [...P_DECISAO, ...V2.P_SERVIDOR],
		padrao: [
			CONTAINER([T("## {emoji:certo} Tell #{numero} aprovado"), T(">>> {texto}"), SEP(), T("**Marcados:** {marcados}\n**Autor:** {autor}\n-# Aprovado por {avaliador} {quando}"), ROW(LINK("Ver tell", "{link}"))], "#FFFFFF"),
		],
	},
	negado: {
		nome: "Depois de negar",
		descricao: "Fica no lugar do pedido, no canal de aprovação, quando alguém nega.",
		acoes: {},
		selects: {},
		placeholders: [...P_DECISAO, ...V2.P_SERVIDOR],
		padrao: [
			CONTAINER([T("## {emoji:block} Tell #{numero} negado"), T(">>> {texto}"), SEP(), T("**Marcados:** {marcados}\n**Autor:** {autor}\n**Motivo:** {motivo}\n-# Negado por {avaliador} {quando}")], "#FF7A7A"),
		],
	},
	dm_aprovado: {
		nome: "DM: tell aprovado",
		descricao: "Vai para a DM de quem mandou quando o tell é aprovado.",
		acoes: {},
		selects: {},
		placeholders: [...P_DM, ...V2.P_SERVIDOR],
		padrao: [CONTAINER([T("### {emoji:certo} Seu tell #{numero} foi aprovado!\nEle já está publicado em **{servidor}**."), ROW(LINK("Ver tell", "{link}"))])],
	},
	dm_negado: {
		nome: "DM: tell negado",
		descricao: "Vai para a DM de quem mandou quando o tell é negado.",
		acoes: {},
		selects: {},
		placeholders: [...P_DM.slice(0, 2), ["motivo", "Motivo da recusa ('Não informado' se vazio)", "Ofensivo"], ...V2.P_SERVIDOR],
		padrao: [CONTAINER([T("### {emoji:block} Seu tell #{numero} não foi aprovado\nEm **{servidor}**.\n**Motivo:** {motivo}")])],
	},
	dm_marcado: {
		nome: "DM: você foi marcado",
		descricao: "Vai para a DM de quem foi marcado num tell publicado.",
		acoes: {},
		selects: {},
		placeholders: [...P_DM, ...V2.P_SERVIDOR],
		padrao: [CONTAINER([T("### {emoji:msg} Marcaram você num tell\nEm **{servidor}**."), ROW(LINK("Ver tell", "{link}"))])],
	},
	dm_comentario: {
		nome: "DM: novo comentário",
		descricao: "Vai para a DM de quem mandou o tell quando alguém comenta (sem dizer quem comentou).",
		acoes: {},
		selects: {},
		placeholders: [...P_DM, ["comentario", "Texto do comentário", "que fofo!"], ...V2.P_SERVIDOR],
		padrao: [CONTAINER([T("### {emoji:comment} Seu tell #{numero} recebeu um comentário\nEm **{servidor}**."), ROW(LINK("Ver tell", "{link}"))])],
	},
	comentarios: {
		nome: "Lista de comentários",
		descricao: "Aparece só para quem clica em Ver comentários.",
		acoes: { anterior: "Página anterior", pagina: "Número da página (não clicável)", proxima: "Próxima página", comentar: "Comentar" },
		selects: {},
		placeholders: [
			["numero", "Número do tell", "42"],
			["total", "Quantidade de comentários", "2"],
			["lista", "Comentários da página", "**<@1>** · <t:1700000000:R>\nque fofo!\n**Anônimo** · <t:1700000000:R>\nconcordo"],
			["pagina", "Página atual", "1"],
			["paginas", "Total de páginas", "2"],
			...V2.P_SERVIDOR,
		],
		padrao: [
			CONTAINER([
				T("### {emoji:comment} Comentários do tell #{numero} · {total}"),
				SEP(),
				T("{lista}"),
				SEP(),
				ROW(BTN(2, "Anterior", null, "anterior"), BTN(2, "{pagina}/{paginas}", null, "pagina"), BTN(2, "Próxima", null, "proxima"), BTN(3, "Comentar", null, "comentar")),
			]),
		],
	},
};

const TELL_EM_TEXTO = [T("### {emoji:msg} {autor} mandou um tell"), T("{marcados}"), T(">>> {texto}"), T("-# #{numero} · {servidor}")];

const ultimoEnvio = new Map();
setInterval(() => {
	const limite = Date.now() - 24 * 3600_000;
	for (const [k, t] of ultimoEnvio) if (t < limite) ultimoEnvio.delete(k);
}, 3600_000).unref?.();

const obterConfig = (guildID) => tellonymconfig.findOne({ guildID }).lean();
const efemero = (texto, extra = []) => ({
	components: [{ type: 17, components: [T(texto), ...extra] }],
	flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
	allowedMentions: { parse: [] },
});
const montar = (guild, cfg, chave, vars, runtime) =>
	V2.payload(V2.escolher(cfg?.mensagens?.[chave], DEFS[chave].padrao, DEFS[chave]), { ...V2.varsServidor(guild, visualTellDoBanco(cfg || {}).cor || TEMA.destaque), ...vars }, runtime, { mencoes: { parse: [] } });
const nomeDe = (m, u) => m?.displayName || u?.globalName || u?.username || "alguém";
const tempo = (d) => `<t:${Math.floor(new Date(d).getTime() / 1000)}:R>`;

function espera(cfg, chave, segundos) {
	const falta = Math.ceil((segundos * 1000 - (Date.now() - (ultimoEnvio.get(chave) || 0))) / 1000);
	return falta > 0 ? falta : 0;
}
function palavraBloqueada(cfg, texto) {
	const baixo = texto.toLowerCase();
	return (cfg.palavras_bloqueadas || []).some((p) => p && baixo.includes(p.toLowerCase()));
}

async function payloadPainel(guild, cfg) {
	const tpl = V2.escolher(cfg.painel?.mensagem, DEFS.painel.padrao, DEFS.painel);
	const vars = { ...V2.varsServidor(guild, visualTellDoBanco(cfg).cor || TEMA.destaque), canal_tells: cfg.canal ? `<#${cfg.canal}>` : "#tellonym" };
	return V2.payload(tpl, vars, { acoes: { enviar: { customId: "tell:abrir" } } });
}

async function publicarPainel(guild) {
	const cfg = await obterConfig(guild.id);
	const canal = guild.channels.cache.get(cfg?.painel?.canal);
	if (!canal?.isTextBased()) throw new Error("Escolha e salve o canal do painel primeiro.");
	const payload = await payloadPainel(guild, cfg);
	const antiga = cfg.painel.message_id ? await canal.messages.fetch(cfg.painel.message_id).catch(() => null) : null;
	const msg = antiga ? await antiga.edit(payload) : await canal.send(payload);
	await tellonymconfig.updateOne({ guildID: guild.id }, { $set: { "painel.message_id": msg.id } });
	return msg;
}

function seletorModo(rotulo, descAnonimo) {
	return new LabelBuilder()
		.setLabel(rotulo)
		.setStringSelectMenuComponent(
			new StringSelectMenuBuilder()
				.setCustomId("modo")
				.setMinValues(1)
				.setMaxValues(1)
				.addOptions(
					{ label: "Anônimo", value: "anonimo", description: descAnonimo, default: true },
					{ label: "Com meu nome", value: "identificado", description: "Seu nome aparece para todos." }
				)
		);
}

function modalEnvio(cfg) {
	const max = Math.min(3, Math.max(0, Number(cfg.max_marcados ?? 1)));
	const modal = new ModalBuilder()
		.setCustomId("tell:modal")
		.setTitle("Enviar tell")
		.addLabelComponents(
			new LabelBuilder()
				.setLabel("Mensagem")
				.setTextInputComponent(
					new TextInputBuilder()
						.setCustomId("texto")
						.setStyle(TextInputStyle.Paragraph)
						.setMinLength(3)
						.setMaxLength(Math.min(1000, Math.max(20, cfg.tamanho_max || 400)))
						.setPlaceholder("Escreva com respeito…")
						.setRequired(true)
				)
		);
	if (max > 0) {
		modal.addLabelComponents(
			new LabelBuilder()
				.setLabel(max > 1 ? `Marcar alguém (opcional, até ${max})` : "Marcar alguém (opcional)")
				.setUserSelectMenuComponent(
					new UserSelectMenuBuilder().setCustomId("marcados").setPlaceholder("Ninguém").setMinValues(0).setMaxValues(max).setRequired(false)
				)
		);
	}
	if (cfg.permitir_anonimo !== false && cfg.permitir_identificado !== false) {
		modal.addLabelComponents(seletorModo("Como enviar?", "Ninguém vê quem mandou (só a staff)."));
	}
	return modal;
}

async function abrirModal(interaction) {
	const cfg = await obterConfig(interaction.guild.id);
	if (!cfg?.ativo || !cfg.canal) return interaction.reply(efemero(textoBot("eventostellonym__tellonym_esta_desligado")));
	if ((cfg.bloqueados || []).includes(interaction.user.id)) return interaction.reply(efemero(textoBot("eventostellonym__voce_nao_pode_enviar")));
	const falta = espera(cfg, `tell:${interaction.guild.id}:${interaction.user.id}`, Number(cfg.cooldown_seg) || 0);
	if (falta) return interaction.reply(efemero(textoBot("eventostellonym__aguarde_para_mandar_outro", { falta })));
	return interaction.showModal(modalEnvio(cfg));
}

function lerModo(interaction, cfg, permitirAnonimoPadrao) {
	let anonimo = permitirAnonimoPadrao;
	try {
		const modo = interaction.fields.getField("modo")?.values?.[0];
		if (modo) anonimo = modo === "anonimo";
	} catch {
	}
	return anonimo;
}

async function gerarImagem(guild, visual, tell) {
	const autor = tell.anonimo ? null : await guild.members.fetch(tell.autorID).catch(() => null);
	const marcados = await Promise.all(
		(tell.marcados || []).map(async (id) => {
			const m = await guild.members.fetch(id).catch(() => null);
			return { nome: m?.user.username || "alguém", avatar: m?.displayAvatarURL({ size: 64, extension: "png" }) || null };
		})
	);
	const buffer = await cardTellonym({
		texto: tell.texto,
		autor: tell.anonimo ? null : { nome: nomeDe(autor, autor?.user), avatar: autor?.displayAvatarURL({ size: 128, extension: "png" }) },
		marcados,
		comentarios: (tell.comentarios || []).length,
		data: tell.createdAt || new Date(),
		numero: tell.numero,
		servidor: guild.name,
		visual,
	});
	return new AttachmentBuilder(buffer, { name: "imagem.png" });
}

function semCard(tpl) {
	if (JSON.stringify(tpl).includes("{texto}")) return tpl;
	const trocar = (c) => {
		if (c.type === 12 && JSON.stringify(c).includes("{imagem}")) return TELL_EM_TEXTO;
		return c.components && c.type === 17 ? { ...c, components: c.components.flatMap(trocar) } : c;
	};
	return tpl.flatMap(trocar);
}

async function payloadTell(guild, cfg, tell) {
	const visual = visualTellDoBanco(cfg);
	const modelo = V2.escolher(cfg.mensagem_tell, DEFS.tell.padrao, DEFS.tell);
	const tpl = visual.ativo ? modelo : semCard(modelo);
	const vars = {
		...V2.varsServidor(guild, visual.cor || TEMA.destaque),
		imagem: visual.ativo ? "attachment://imagem.png" : "",
		numero: String(tell.numero),
		marcados: (tell.marcados || []).map((id) => `<@${id}>`).join(" "),
		autor: tell.anonimo ? "Anônimo" : `<@${tell.autorID}>`,
		texto: tell.texto,
		comentarios: String((tell.comentarios || []).length),
		curtidas: String((tell.curtidas || []).length),
	};
	const id = String(tell._id);
	const acoes = { denunciar: { customId: `tell:denunciar:${id}` } };
	if (cfg.permitir_curtidas !== false) acoes.curtir = { customId: `tell:curtir:${id}` };
	if (cfg.permitir_comentarios !== false) {
		acoes.comentar = { customId: `tell:comentar:${id}` };
		acoes.ver_comentarios = { customId: `tell:ver:${id}:0` };
	}
	return V2.payload(tpl, vars, { acoes }, { arquivos: visual.ativo ? [await gerarImagem(guild, visual, tell)] : [], mencoes: { users: tell.marcados || [] } });
}

async function atualizarMensagem(guild, cfg, tell) {
	const canal = guild.channels.cache.get(tell.channelId);
	const msg = canal ? await canal.messages.fetch(tell.messageId).catch(() => null) : null;
	if (!msg) return;
	const payload = await payloadTell(guild, cfg, tell);
	await msg.edit({ ...payload, allowedMentions: { parse: [] }, attachments: [] }).catch((err) => console.error("[TELLONYM] Editar:", err.message));
}

const autorNaLog = (cfg, id, anonimo) => (anonimo && cfg?.logs?.mostrar_autor === false ? "Oculto" : `<@${id}>`);

async function logStaff(guild, cfg, { titulo, acao, campos }) {
	if (cfg?.logs?.ativo === false) return;
	const canal = guild.channels.cache.get(cfg?.canal_logs);
	if (!canal?.isTextBased()) return;
	await canal.send(payloadV2(containerLog({ cor: corLog(acao), titulo, campos, rodape: guild.name, timestamp: true }))).catch(() => {});
}

async function aoEnviarModal(interaction) {
	const guild = interaction.guild;
	const cfg = await obterConfig(guild.id);
	if (!cfg?.ativo || !cfg.canal) return interaction.reply(efemero(textoBot("eventostellonym__tellonym_esta_desligado")));
	const texto = interaction.fields.getTextInputValue("texto").trim();
	let marcadosIds = [];
	try {
		marcadosIds = interaction.fields.getField("marcados")?.values || [];
	} catch {
	}
	const anonimo = lerModo(interaction, cfg, cfg.permitir_anonimo !== false);

	const chave = `tell:${guild.id}:${interaction.user.id}`;
	const falta = espera(cfg, chave, Number(cfg.cooldown_seg) || 0);
	if (falta) return interaction.reply(efemero(textoBot("eventostellonym__aguarde_para_mandar_outro", { falta })));
	if (palavraBloqueada(cfg, texto)) return interaction.reply(efemero(textoBot("eventostellonym__sua_mensagem_tem_uma")));

	const marcados = [];
	for (const id of [...new Set(marcadosIds)].slice(0, 3)) {
		const m = await guild.members.fetch(id).catch(() => null);
		if (!m) continue;
		if (m.user.bot) return interaction.reply(efemero(textoBot("eventostellonym__nao_para_marcar_bots")));
		if ((cfg.bloqueados || []).includes(m.id)) return interaction.reply(efemero(textoBot("eventostellonym__nao_pode_ser_marcado", { m })));
		marcados.push(m.id);
	}

	await interaction.deferReply({ flags: MessageFlags.Ephemeral });
	if (!guild.channels.cache.get(cfg.canal)?.isTextBased()) return interaction.editReply({ content: textoBot("eventostellonym__canal_tells_nao_existe") });
	const revisar = !!cfg.aprovacao?.ativo;
	const canalRevisao = revisar ? guild.channels.cache.get(cfg.aprovacao.canal) : null;
	if (revisar && !canalRevisao?.isTextBased()) return interaction.editReply({ content: textoBot("eventostellonym__canal_aprovacao_nao_existe") });

	const atualizado = await tellonymconfig.findOneAndUpdate({ guildID: guild.id }, { $inc: { contador: 1 } }, { new: true }).lean();
	const tell = await tells.create({ guildID: guild.id, numero: atualizado.contador, autorID: interaction.user.id, marcados, anonimo, texto, status: revisar ? "pendente" : "aprovado" });
	let msg;
	try {
		msg = revisar ? await canalRevisao.send(await payloadRevisao(guild, cfg, tell)) : await publicarTell(guild, cfg, tell);
	} catch (err) {
		await tells.updateOne({ _id: tell._id }, { $set: { removido: true } });
		throw err;
	}
	if (revisar) await tells.updateOne({ _id: tell._id }, { $set: { "revisao.canal": canalRevisao.id, "revisao.mensagem": msg.id } });
	ultimoEnvio.set(chave, Date.now());

	await logStaff(guild, cfg, {
		titulo: `Tell #${tell.numero} ${revisar ? "aguardando aprovação" : "enviado"}`,
		acao: "adicionou",
		campos: [
			{ nome: "Autor:", valor: autorNaLog(cfg, interaction.user.id, anonimo) },
			{ nome: "Marcados:", valor: marcados.map((id) => `<@${id}>`).join(", ") || "Ninguém" },
			{ nome: "Modo:", valor: anonimo ? "Anônimo" : "Identificado" },
			{ nome: "Texto:", valor: texto.slice(0, 1000) },
			{ nome: "Mensagem:", valor: msg.url },
		],
	});
	return interaction.editReply({
		content: revisar ? textoBot("eventostellonym__enviado_para_aprovacao", { numero: tell.numero }) : textoBot("eventostellonym__tell_publicado", { numero: tell.numero, url: msg.url }),
	});
}

async function publicarTell(guild, cfg, tell) {
	const canal = guild.channels.cache.get(cfg.canal);
	if (!canal?.isTextBased()) throw new Error("O canal de tells não existe mais.");
	const msg = await canal.send(await payloadTell(guild, cfg, tell));
	await tells.updateOne({ _id: tell._id }, { $set: { channelId: canal.id, messageId: msg.id } });
	if (cfg.avisar_alvo_dm !== false) {
		for (const id of tell.marcados || []) {
			const m = guild.members.cache.get(id) || (await guild.members.fetch(id).catch(() => null));
			m?.send(montar(guild, cfg, "dm_marcado", { numero: String(tell.numero), texto: tell.texto, link: msg.url })).catch(() => {});
		}
	}
	return msg;
}

const podeAvaliar = (cfg, member) =>
	member.permissions.has(PermissionFlagsBits.ManageGuild) || (cfg?.aprovacao?.cargos || []).some((id) => member.roles.cache.has(id));

async function payloadRevisao(guild, cfg, tell, link = "") {
	const id = String(tell._id);
	const vars = {
		...V2.varsServidor(guild, visualTellDoBanco(cfg).cor || TEMA.destaque),
		numero: String(tell.numero),
		texto: tell.texto,
		marcados: (tell.marcados || []).map((m) => `<@${m}>`).join(" ") || "Ninguém",
		autor: !tell.anonimo || cfg.aprovacao?.mostrar_autor ? `<@${tell.autorID}>` : "Oculto",
		modo: tell.anonimo ? "Anônimo" : "Identificado",
		resultado: "",
	};
	if (tell.status !== "pendente") {
		const decisao = { avaliador: `<@${tell.revisao?.por}>`, motivo: tell.revisao?.motivo || "Não informado", link, quando: tempo(tell.revisao?.em || Date.now()) };
		return montar(guild, cfg, tell.status === "aprovado" ? "aprovado" : "negado", { ...vars, ...decisao });
	}
	const acoes = { aprovar: { customId: `tell:aprovar:${id}` }, negar: { customId: `tell:negar:${id}` } };
	return V2.payload(V2.escolher(cfg.aprovacao?.mensagem, DEFS.aprovacao.padrao, DEFS.aprovacao), vars, { acoes }, { mencoes: { parse: [] } });
}

async function avaliarTell(guild, tellId, aprovar, porId, motivo = "") {
	const cfg = (await obterConfig(guild.id)) || {};
	const tell = await tells
		.findOneAndUpdate(
			{ _id: tellId, guildID: guild.id, status: "pendente", removido: { $ne: true } },
			{ $set: { status: aprovar ? "aprovado" : "negado", "revisao.por": porId, "revisao.em": new Date(), "revisao.motivo": motivo } },
			{ new: true }
		)
		.lean();
	if (!tell) return null;
	let msg = null;
	if (aprovar) {
		try {
			msg = await publicarTell(guild, cfg, tell);
		} catch (err) {
			await tells.updateOne({ _id: tell._id }, { $set: { status: "pendente", "revisao.por": "" } });
			throw err;
		}
	}
	await guild.channels.cache.get(tell.revisao?.canal)?.messages.edit(tell.revisao.mensagem, await payloadRevisao(guild, cfg, tell, msg?.url)).catch(() => {});
	if (cfg.aprovacao?.avisar_autor !== false) {
		const autor = await guild.members.fetch(tell.autorID).catch(() => null);
		const vars = { numero: String(tell.numero), texto: tell.texto, link: msg?.url || "", motivo: motivo || "Não informado" };
		autor?.send(montar(guild, cfg, aprovar ? "dm_aprovado" : "dm_negado", vars)).catch(() => {});
	}
	await logStaff(guild, cfg, {
		titulo: `Tell #${tell.numero} ${aprovar ? "aprovado" : "negado"}`,
		acao: aprovar ? "adicionou" : "removeu",
		campos: [
			{ nome: "Avaliado por:", valor: `<@${porId}>` },
			{ nome: "Autor:", valor: autorNaLog(cfg, tell.autorID, tell.anonimo) },
			{ nome: "Texto:", valor: tell.texto.slice(0, 1000) },
			...(motivo ? [{ nome: "Motivo:", valor: motivo }] : []),
			...(msg ? [{ nome: "Mensagem:", valor: msg.url }] : []),
		],
	});
	return tell;
}

async function aoAvaliar(interaction, acao, tellId) {
	const cfg = await obterConfig(interaction.guild.id);
	if (!podeAvaliar(cfg, interaction.member)) return interaction.reply(efemero(textoBot("eventostellonym__voce_nao_pode_avaliar")));
	if (acao === "negar") {
		return interaction.showModal(
			new ModalBuilder()
				.setCustomId(`tell:negado:${tellId}`)
				.setTitle("Negar tell")
				.addLabelComponents(
					new LabelBuilder()
						.setLabel("Motivo (opcional)")
						.setTextInputComponent(new TextInputBuilder().setCustomId("motivo").setStyle(TextInputStyle.Paragraph).setMaxLength(300).setRequired(false))
				)
		);
	}
	await interaction.deferUpdate();
	const motivo = acao === "negado" ? interaction.fields.getTextInputValue("motivo").trim() : "";
	const tell = await avaliarTell(interaction.guild, tellId, acao === "aprovar", interaction.user.id, motivo);
	if (!tell) return interaction.followUp(efemero(textoBot("eventostellonym__tell_ja_avaliado")));
}

const atualizacoes = new Map();
function agendarAtualizacao(guild, tellId) {
	if (atualizacoes.has(tellId)) return;
	const timer = setTimeout(async () => {
		atualizacoes.delete(tellId);
		try {
			const tell = await tells.findById(tellId).lean();
			if (tell && !tell.removido) await atualizarMensagem(guild, (await obterConfig(guild.id)) || {}, tell);
		} catch (err) {
			console.error("[TELLONYM] Curtidas:", err.message);
		}
	}, 3000);
	timer.unref?.();
	atualizacoes.set(tellId, timer);
}

async function aoCurtir(interaction, tellId) {
	const cfg = await obterConfig(interaction.guild.id);
	if (cfg?.permitir_curtidas === false) return interaction.reply(efemero(textoBot("eventostellonym__curtidas_desligadas")));
	const tell = await tells.findById(tellId).lean().catch(() => null);
	if (!tell || tell.removido) return interaction.reply(efemero(textoBot("eventostellonym__esse_tell_nao_existe")));
	const tirar = (tell.curtidas || []).includes(interaction.user.id);
	await tells.updateOne({ _id: tellId }, tirar ? { $pull: { curtidas: interaction.user.id } } : { $addToSet: { curtidas: interaction.user.id } });
	agendarAtualizacao(interaction.guild, tellId);
	return interaction.reply(efemero(textoBot(tirar ? "eventostellonym__voce_descurtiu" : "eventostellonym__voce_curtiu", { numero: tell.numero })));
}

async function aoClicarComentar(interaction, tellId) {
	const cfg = await obterConfig(interaction.guild.id);
	if (cfg?.permitir_comentarios === false) return interaction.reply(efemero(textoBot("eventostellonym__comentarios_estao_desligados")));
	if ((cfg?.bloqueados || []).includes(interaction.user.id)) return interaction.reply(efemero(textoBot("eventostellonym__voce_nao_pode_comentar")));
	const tell = await tells.findById(tellId).lean().catch(() => null);
	if (!tell || tell.removido) return interaction.reply(efemero(textoBot("eventostellonym__esse_tell_nao_existe")));
	const modal = new ModalBuilder()
		.setCustomId(`tell:coment:${tellId}`)
		.setTitle(`Comentar no tell #${tell.numero}`)
		.addLabelComponents(
			new LabelBuilder()
				.setLabel("Comentário")
				.setTextInputComponent(new TextInputBuilder().setCustomId("texto").setStyle(TextInputStyle.Paragraph).setMinLength(1).setMaxLength(300).setRequired(true))
		);
	if (cfg?.comentarios_anonimos) modal.addLabelComponents(seletorModo("Como comentar?", "Seu nome não aparece (só a staff vê)."));
	return interaction.showModal(modal);
}

async function aoComentar(interaction, tellId) {
	const guild = interaction.guild;
	const cfg = await obterConfig(guild.id);
	const texto = interaction.fields.getTextInputValue("texto").trim();
	if (palavraBloqueada(cfg || {}, texto)) return interaction.reply(efemero(textoBot("eventostellonym__seu_comentario_tem_uma")));
	const chave = `coment:${guild.id}:${interaction.user.id}`;
	const falta = espera(cfg, chave, 15);
	if (falta) return interaction.reply(efemero(textoBot("eventostellonym__aguarde_para_comentar_novo", { falta })));
	const anonimo = cfg?.comentarios_anonimos ? lerModo(interaction, cfg, false) : false;
	const tell = await tells.findOneAndUpdate(
		{ _id: tellId, removido: { $ne: true } },
		{ $push: { comentarios: { userID: interaction.user.id, texto, anonimo } } },
		{ new: true }
	);
	if (!tell) return interaction.reply(efemero(textoBot("eventostellonym__esse_tell_nao_existe")));
	ultimoEnvio.set(chave, Date.now());
	await interaction.deferReply({ flags: MessageFlags.Ephemeral });
	await atualizarMensagem(guild, cfg, tell);
	await logStaff(guild, cfg, {
		titulo: `Comentário no tell #${tell.numero}`,
		acao: "editou",
		campos: [
			{ nome: "Autor:", valor: autorNaLog(cfg, interaction.user.id, anonimo) },
			{ nome: "Modo:", valor: anonimo ? "Anônimo" : "Identificado" },
			{ nome: "Comentário:", valor: texto.slice(0, 1000) },
		],
	});
	if (cfg?.avisar_autor_comentario !== false && tell.autorID !== interaction.user.id) {
		const autor = await guild.members.fetch(tell.autorID).catch(() => null);
		const link = tell.messageId ? `https://discord.com/channels/${guild.id}/${tell.channelId}/${tell.messageId}` : "";
		autor?.send(montar(guild, cfg, "dm_comentario", { numero: String(tell.numero), texto: tell.texto, comentario: texto, link })).catch(() => {});
	}
	return interaction.editReply({ content: textoBot("eventostellonym__comentario_publicado") });
}

async function telaComentarios(interaction, tellId, pagina, atualizar) {
	const tell = await tells.findById(tellId).lean().catch(() => null);
	if (!tell || tell.removido) return interaction.reply(efemero(textoBot("eventostellonym__esse_tell_nao_existe")));
	const lista = [...(tell.comentarios || [])].reverse();
	const total = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
	const p = Math.min(Math.max(0, pagina), total - 1);
	const itens = lista.slice(p * POR_PAGINA, (p + 1) * POR_PAGINA);
	const cfg = await obterConfig(interaction.guild.id);
	const vars = {
		numero: String(tell.numero),
		total: String(lista.length),
		lista:
			itens.map((c) => textoBot("eventostellonym__comentario_item", { autor: c.anonimo ? "Anônimo" : `<@${c.userID}>`, quando: tempo(c.em), texto: c.texto })).join("\n") ||
			textoBot("eventostellonym__sem_comentarios"),
		pagina: String(p + 1),
		paginas: String(total),
	};
	const acoes = {};
	if (total > 1) {
		acoes.anterior = { customId: `tell:ver:${tellId}:${p - 1}`, disabled: p === 0 };
		acoes.pagina = { customId: `tell:pag:${tellId}`, disabled: true };
		acoes.proxima = { customId: `tell:ver:${tellId}:${p + 1}`, disabled: p >= total - 1 };
	}
	if (cfg?.permitir_comentarios !== false) acoes.comentar = { customId: `tell:comentar:${tellId}` };
	const payload = montar(interaction.guild, cfg, "comentarios", vars, { acoes });
	if (!atualizar) payload.flags |= MessageFlags.Ephemeral;
	return atualizar ? interaction.update(payload) : interaction.reply(payload);
}

async function aoDenunciar(interaction, tellId) {
	const guild = interaction.guild;
	const cfg = await obterConfig(guild.id);
	const tell = await tells.findById(tellId).catch(() => null);
	if (!tell) return interaction.reply(efemero(textoBot("eventostellonym__esse_tell_nao_existe")));
	if (tell.denuncias.some((d) => d.userID === interaction.user.id)) return interaction.reply(efemero(textoBot("eventostellonym__voce_denunciou_este_tell")));
	tell.denuncias.push({ userID: interaction.user.id });
	await tell.save();
	await logStaff(guild, cfg, {
		titulo: `Denúncia no tell #${tell.numero}`,
		acao: "removeu",
		campos: [
			{ nome: "Denunciado por:", valor: autorNaLog(cfg, interaction.user.id, true) },
			{ nome: "Autor:", valor: autorNaLog(cfg, tell.autorID, tell.anonimo) },
			{ nome: "Texto:", valor: tell.texto.slice(0, 1000) },
			{ nome: "Total de denúncias:", valor: String(tell.denuncias.length) },
		],
	});
	return interaction.reply(efemero(textoBot("eventostellonym__denuncia_enviada_para_staff")));
}

async function aoInteragir(interaction) {
	const id = interaction.customId || "";
	if (!id.startsWith("tell:") || !interaction.inGuild()) return;
	const [, acao, arg, extra] = id.split(":");
	if (acao === "abrir" && interaction.isButton()) return abrirModal(interaction);
	if (acao === "modal" && interaction.isModalSubmit()) return aoEnviarModal(interaction);
	if (acao === "comentar" && interaction.isButton()) return aoClicarComentar(interaction, arg);
	if (acao === "coment" && interaction.isModalSubmit()) return aoComentar(interaction, arg);
	if (acao === "ver" && interaction.isButton()) return telaComentarios(interaction, arg, Number(extra) || 0, interaction.message?.flags?.has(MessageFlags.Ephemeral));
	if (acao === "curtir" && interaction.isButton()) return aoCurtir(interaction, arg);
	if (["aprovar", "negar", "negado"].includes(acao)) return aoAvaliar(interaction, acao, arg);
	if (acao === "denunciar" && interaction.isButton()) return aoDenunciar(interaction, arg);
}

async function apagarTell(guild, tell) {
	const canal = guild.channels.cache.get(tell.channelId);
	const msg = canal ? await canal.messages.fetch(tell.messageId).catch(() => null) : null;
	if (msg) await msg.delete().catch(() => {});
	await tells.updateOne({ _id: tell._id }, { $set: { removido: true } });
}

async function apagarComentario(guild, tellId, comentarioId) {
	const tell = await tells.findOneAndUpdate({ _id: tellId, guildID: guild.id }, { $pull: { comentarios: { _id: comentarioId } } }, { new: true });
	if (!tell) return false;
	await atualizarMensagem(guild, (await obterConfig(guild.id)) || {}, tell);
	return true;
}

let iniciado = false;
module.exports = {
	name: Events.ClientReady,
	once: true,
	DEFS,
	abrirModal,
	publicarPainel,
	apagarTell,
	apagarComentario,
	avaliarTell,
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		client.on(Events.InteractionCreate, (i) =>
			aoInteragir(i).catch((err) => {
				console.error("[TELLONYM]", err);
				if (i.isRepliable() && !i.replied && !i.deferred) i.reply(efemero(textoBot("eventostellonym__algo_deu_errado"))).catch(() => {});
			})
		);
	},
};
