const textoBot = require("../utils/textos").registrar("Primeira Dama", {
	eventosprimeiradama__sistema_primeira_dama_esta: "{emoji:erro} O sistema de Primeira Dama está desligado.",
	eventosprimeiradama__cargo_primeira_dama_nao: "{emoji:erro} O cargo de Primeira Dama não foi configurado.",
	eventosprimeiradama__nao_consigo_dar_ele: "{emoji:erro} Não consigo dar {cargo}: ele está acima do meu cargo.",
	eventosprimeiradama__voce_nao_tem_permissao: "{emoji:lock} Você não tem permissão para ter primeiras damas.",
	eventosprimeiradama__membro_nao_encontrado_servidor: "{emoji:erro} Membro não encontrado no servidor.",
	eventosprimeiradama__bots_nao_podem_ser: "{emoji:erro} Bots não podem ser primeira dama.",
	eventosprimeiradama__voce_nao_pode_ser: "{emoji:erro} Você não pode ser sua própria primeira dama.",
	eventosprimeiradama__nao_pode_ser_primeira: "{emoji:block} {alvo} não pode ser primeira dama.",
	eventosprimeiradama__sua_primeira_dama: "{emoji:alerta} {alvo} já é sua primeira dama.",
	eventosprimeiradama__voce_atingiu_seu_limite: "{emoji:erro} Você já atingiu seu limite de **{limite}**.",
	eventosprimeiradama__primeira_dama: "{emoji:erro} {alvo} já é primeira dama de <@{executor_id}>.",
	eventosprimeiradama__agora_sua_primeira_dama: "{emoji:certo} {alvo} agora é sua primeira dama.",
	eventosprimeiradama__nao_consegui_dar_cargo: "{emoji:erro} Não consegui dar o cargo. Verifique minhas permissões.",
	eventosprimeiradama__esse_registro_nao_existe: "{emoji:erro} Esse registro não existe mais.",
	eventosprimeiradama__isso_nao_seu: "{emoji:erro} Isso não é seu.",
	eventosprimeiradama__pronto_foi_desvinculado: "{emoji:certo} Pronto, <@{valor}> não é mais.",
	eventosprimeiradama__escolha_alguem: "{emoji:alerta} Escolha uma pessoa ou cole um ID válido.",
	eventosprimeiradama__item_lista: "**{posicao}.** {dama} · desde {desde}",
	eventosprimeiradama__lista_vazia: "-# Você ainda não tem nenhuma primeira dama.",
	eventosprimeiradama__form_titulo: "Adicionar primeira dama",
	eventosprimeiradama__form_mencionar: "Mencionar a pessoa",
	eventosprimeiradama__form_id: "Ou cole o ID dela",
});

const { Events, LabelBuilder, MessageFlags, ModalBuilder, PermissionFlagsBits, TextInputBuilder, TextInputStyle, UserSelectMenuBuilder } = require("discord.js");
const { primeiradamaconfig, primeiradamamembros } = require("../database/models/primeiradama");
const { containerLog, payloadV2 } = require("../utils/componentesV2");
const { corLog } = require("../utils/coresLog");
const cache = require("../utils/cache");
const V2 = require("../utils/mensagensV2");
const { publicarPainel } = require("../utils/painelFixo");

const { T, SEP, CONTAINER, BTN, ROW, THUMB } = V2.montar;
const POR_PAGINA = 5;
const quando = (d) => `<t:${Math.floor(new Date(d).getTime() / 1000)}:R>`;

const P_CASAL = [
	["executor", "Quem deu a primeira dama (menção)", "<@1>"],
	["executor_nome", "Nome de quem deu", "Fulano"],
	["executor_avatar", "Avatar de quem deu", "https://cdn.discordapp.com/embed/avatars/0.png"],
	["usuario", "A primeira dama (menção)", "<@2>"],
	["usuario_nome", "Nome da primeira dama", "Ciclana"],
	["usuario_avatar", "Avatar da primeira dama", "https://cdn.discordapp.com/embed/avatars/1.png"],
	["cargo", "Cargo de Primeira Dama (menção)", "<@&3>"],
	["total", "Quantas damas quem deu tem agora", "2"],
	["limite", "Limite de quem deu", "3"],
];

const DEFS = {
	painel: {
		nome: "Painel no canal",
		descricao: "Mensagem fixa com o botão que abre a sua lista (a mesma do /primeiradama).",
		acoes: { abrir: "Minhas primeiras damas" },
		selects: {},
		placeholders: [["cargo", "Cargo de Primeira Dama (menção)", "<@&3>"], ["total", "Quantas primeiras damas existem no servidor", "12"], ...V2.P_SERVIDOR],
		padrao: [
			CONTAINER([
				THUMB("## {emoji:coroa} Primeira Dama\nEscolha quem vai receber o cargo {cargo}. Clique no botão para adicionar, ver ou remover.", "{servidor_icone}"),
				SEP(),
				ROW(BTN(3, "Minhas primeiras damas", null, "abrir")),
			]),
		],
	},
	minhas: {
		nome: "Minhas primeiras damas",
		descricao: "Resposta do /primeiradama: a lista de quem usou o comando, com os botões de adicionar e remover.",
		acoes: { adicionar: "Adicionar (menção ou ID)", remover: "Abrir a lista para remover" },
		listas: { sair: "Deixar de ser · repete para cada pessoa de quem você é dama" },
		selects: {},
		placeholders: [
			["lista", "As primeiras damas de quem usou", "**1.** <@2> · desde <t:1700000000:R>\n**2.** <@3> · desde <t:1710000000:R>"],
			["total", "Quantas tem agora", "2"],
			["limite", "Quantas pode ter", "3"],
			["restantes", "Quantas ainda pode adicionar", "1"],
			["cargo", "Cargo de Primeira Dama (menção)", "<@&3>"],
			["aviso", "Resultado da última ação (vazio ao abrir)", ""],
			["dono", "De quem você é dama (só ao lado do botão Deixar de ser)", "<@4>"],
			["dono_desde", "Desde quando (só ao lado do botão Deixar de ser)", "<t:1700000000:R>"],
			...V2.P_USUARIO,
			...V2.P_SERVIDOR,
		],
		padrao: [
			CONTAINER([
				THUMB("## {emoji:coroa} Suas primeiras damas\nVocê está usando **{total}** de **{limite}**.", "{usuario_avatar}"),
				SEP(),
				T("{lista}"),
				SEP(),
				ROW(BTN(3, "Adicionar", null, "adicionar"), BTN(4, "Remover", null, "remover")),
				{ type: 9, components: [T("Você é primeira dama de {dono}\n-# desde {dono_desde}")], accessory: BTN(2, "Deixar de ser", null, "sair") },
				T("{aviso}"),
			]),
		],
	},
	remover: {
		nome: "Remover primeira dama",
		descricao: "Lista com páginas. A linha da lixeira se repete para cada primeira dama.",
		acoes: { anterior: "Página anterior", pagina: "Número da página (não clicável)", proxima: "Próxima página", voltar: "Voltar para a lista" },
		listas: { excluir: "Lixeira · repete para cada primeira dama" },
		selects: {},
		placeholders: [
			["dama", "A primeira dama da linha (menção)", "<@2>"],
			["dama_nome", "Nome da primeira dama da linha", "Ciclana"],
			["dama_id", "ID da primeira dama da linha", "123456789012345678"],
			["desde", "Desde quando é primeira dama", "<t:1700000000:R>"],
			["posicao", "Número da linha", "1"],
			["pagina", "Página atual", "1"],
			["paginas", "Total de páginas", "2"],
			["total", "Quantas tem agora", "7"],
			["limite", "Quantas pode ter", "10"],
			["aviso", "Resultado da última ação (vazio ao abrir)", ""],
			...V2.P_USUARIO,
			...V2.P_SERVIDOR,
		],
		padrao: [
			CONTAINER([
				T("## {emoji:trash} Remover primeira dama\nClique na lixeira ao lado de quem deve perder o cargo."),
				SEP(),
				{ type: 9, components: [T("**{posicao}.** {dama}\n-# desde {desde}")], accessory: BTN(4, "", "{emoji:trash}", "excluir") },
				SEP(),
				ROW(BTN(2, "Anterior", null, "anterior"), BTN(2, "{pagina}/{paginas}", null, "pagina"), BTN(2, "Próxima", null, "proxima"), BTN(2, "Voltar", null, "voltar")),
				T("{aviso}"),
			]),
		],
	},
	anuncio: {
		nome: "Anúncio",
		descricao: "Enviado no canal de anúncio quando alguém vira primeira dama.",
		acoes: {},
		selects: {},
		placeholders: [...P_CASAL, ...V2.P_SERVIDOR],
		padrao: [CONTAINER([THUMB("## {emoji:coroa} Nova Primeira Dama!\n{usuario} agora é a primeira dama de {executor} {emoji:heart}", "{usuario_avatar}")])],
	},
};

const obterConfig = (guildID) => primeiradamaconfig.findOne({ guildID }).lean();

function limiteDe(cfg, member) {
	const meus = (cfg?.permissoes || []).filter((p) => member?.roles?.cache?.has(p.roleID));
	return meus.length ? Math.max(...meus.map((p) => Number(p.max) || 0)) : 0;
}

const SEM_MENCAO = { parse: [] };
const efemero = (components) => ({ components, flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral, allowedMentions: SEM_MENCAO });
const aviso = (texto) => efemero([{ type: 17, components: [T(texto)] }]);

async function enviarLog(guild, cfg, { titulo, acao, executor, membro, extra }) {
	if (!cfg.canal_logs) return;
	const canal = guild.channels.cache.get(cfg.canal_logs);
	if (!canal?.isTextBased()) return;
	const container = containerLog({
		cor: corLog(acao),
		titulo,
		campos: [
			{ nome: "Quem deu:", valor: executor ? `<@${executor}>` : "—" },
			{ nome: "Primeira dama:", valor: membro ? `<@${membro}>` : "—" },
			...(extra ? [{ nome: "Detalhe:", valor: extra }] : []),
		],
		rodape: guild.name,
		timestamp: true,
	});
	await canal.send(payloadV2(container)).catch(() => {});
}

function varsCasal(guild, cfg, executor, alvo, total, limite) {
	return {
		...V2.varsServidor(guild),
		executor: `<@${executor.id}>`,
		executor_nome: executor.displayName ?? executor.user?.username,
		executor_avatar: executor.displayAvatarURL({ size: 256, extension: "png" }),
		usuario: `<@${alvo.id}>`,
		usuario_nome: alvo.displayName ?? alvo.user?.username,
		usuario_avatar: alvo.displayAvatarURL({ size: 256, extension: "png" }),
		cargo: cfg.cargo ? `<@&${cfg.cargo}>` : "",
		total: String(total),
		limite: String(limite),
	};
}

async function validar(guild, cfg, executor, alvo, pelaStaff = false) {
	if (!cfg?.ativo) return textoBot("eventosprimeiradama__sistema_primeira_dama_esta");
	const cargo = guild.roles.cache.get(cfg.cargo);
	if (!cargo) return textoBot("eventosprimeiradama__cargo_primeira_dama_nao");
	if (!cargo.editable) return textoBot("eventosprimeiradama__nao_consigo_dar_ele", { cargo });
	const limite = limiteDe(cfg, executor);
	if (!limite && !pelaStaff) return textoBot("eventosprimeiradama__voce_nao_tem_permissao");
	if (!alvo) return textoBot("eventosprimeiradama__membro_nao_encontrado_servidor");
	if (alvo.user.bot) return textoBot("eventosprimeiradama__bots_nao_podem_ser");
	if (alvo.id === executor.id) return textoBot("eventosprimeiradama__voce_nao_pode_ser");
	if ((cfg.bloqueados || []).includes(alvo.id)) return textoBot("eventosprimeiradama__nao_pode_ser_primeira", { alvo });
	const minhas = await primeiradamamembros.find({ guildID: guild.id, executorID: executor.id }).lean();
	if (minhas.some((m) => m.membroID === alvo.id)) return textoBot("eventosprimeiradama__sua_primeira_dama", { alvo });
	if (!pelaStaff && minhas.length >= limite) return textoBot("eventosprimeiradama__voce_atingiu_seu_limite", { limite });
	if (cfg.uma_por_pessoa !== false) {
		const deOutro = await primeiradamamembros.findOne({ guildID: guild.id, membroID: alvo.id }).lean();
		if (deOutro) return textoBot("eventosprimeiradama__primeira_dama", { alvo, executor_id: deOutro.executorID });
	}
	return null;
}

async function concretizar(guild, cfg, executor, alvo) {
	await alvo.roles.add(cfg.cargo, `[Primeira Dama] Dada por ${executor.user.username}`);
	await primeiradamamembros.create({ guildID: guild.id, executorID: executor.id, membroID: alvo.id, roleID: cfg.cargo });
	const total = await primeiradamamembros.countDocuments({ guildID: guild.id, executorID: executor.id });
	await enviarLog(guild, cfg, { titulo: "Primeira Dama adicionada", acao: "adicionou", executor: executor.id, membro: alvo.id });
	if (cfg.anuncio?.ativo && cfg.anuncio.canal) {
		const canal = guild.channels.cache.get(cfg.anuncio.canal);
		if (canal?.isTextBased()) {
			const tpl = V2.escolher(cfg.anuncio.mensagem, DEFS.anuncio.padrao, DEFS.anuncio);
			const vars = { ...varsCasal(guild, cfg, executor, alvo, total, limiteDe(cfg, executor)), cor: await cache.getEmbedColor() };
			await canal.send(V2.payload(tpl, vars)).catch(() => {});
		}
	}
}

async function removerRegistro(guild, cfg, registro, motivo) {
	await primeiradamamembros.deleteOne({ _id: registro._id });
	const outro = await primeiradamamembros.exists({ guildID: guild.id, membroID: registro.membroID, roleID: registro.roleID });
	if (!outro) {
		const membro = await guild.members.fetch(registro.membroID).catch(() => null);
		if (membro?.roles.cache.has(registro.roleID)) await membro.roles.remove(registro.roleID, `[Primeira Dama] ${motivo}`).catch(() => {});
	}
	await enviarLog(guild, cfg || {}, { titulo: "Primeira Dama removida", acao: "removeu", executor: registro.executorID, membro: registro.membroID, extra: motivo });
}

async function publicar(guild) {
	const cfg = (await obterConfig(guild.id)) || {};
	const tpl = V2.escolher(cfg.painel?.mensagem, DEFS.painel.padrao, DEFS.painel);
	const vars = {
		...V2.varsServidor(guild),
		cor: await cache.getEmbedColor(),
		cargo: cfg.cargo ? `<@&${cfg.cargo}>` : "Primeira Dama",
		total: String(await primeiradamamembros.countDocuments({ guildID: guild.id })),
	};
	const msg = await publicarPainel(guild, cfg.painel, V2.payload(tpl, vars, { acoes: { abrir: { customId: "pd:abrir" } } }));
	await primeiradamaconfig.updateOne({ guildID: guild.id }, { $set: { "painel.message_id": msg.id } });
	return msg;
}

const damasDe = (guild, member) => primeiradamamembros.find({ guildID: guild.id, executorID: member.id }).sort({ data: 1 }).lean();

async function varsTela(guild, cfg, member, minhas, nota) {
	const limite = limiteDe(cfg, member);
	return {
		...V2.varsServidor(guild, await cache.getEmbedColor()),
		...V2.varsUsuario(member.user, member),
		cargo: cfg.cargo ? `<@&${cfg.cargo}>` : "",
		total: String(minhas.length),
		limite: String(limite),
		restantes: String(Math.max(0, limite - minhas.length)),
		aviso: nota || "",
	};
}

async function telaMinhas(guild, cfg, member, nota) {
	const minhas = await damasDe(guild, member);
	const souDama = await primeiradamamembros.find({ guildID: guild.id, membroID: member.id }).limit(5).lean();
	const limite = limiteDe(cfg, member);
	const vars = {
		...(await varsTela(guild, cfg, member, minhas, nota)),
		lista:
			minhas
				.slice(0, 50)
				.map((m, i) => textoBot("eventosprimeiradama__item_lista", { posicao: i + 1, dama: `<@${m.membroID}>`, dama_id: m.membroID, desde: quando(m.data) }))
				.join("\n") || textoBot("eventosprimeiradama__lista_vazia"),
	};
	const runtime = {
		acoes: { adicionar: { customId: "pd:add", disabled: minhas.length >= limite }, remover: { customId: "pd:pag:0", disabled: !minhas.length } },
		listas: { sair: souDama.map((s) => ({ customId: `pd:sair:${s._id}`, vars: { dono: `<@${s.executorID}>`, dono_desde: quando(s.data) } })) },
	};
	return V2.payload(V2.escolher(cfg.mensagem_minhas, DEFS.minhas.padrao, DEFS.minhas), vars, runtime, { mencoes: SEM_MENCAO });
}

async function telaRemover(guild, cfg, member, pagina, nota) {
	const minhas = await damasDe(guild, member);
	if (!minhas.length) return telaMinhas(guild, cfg, member, nota);
	const paginas = Math.ceil(minhas.length / POR_PAGINA);
	const p = Math.min(Math.max(0, pagina), paginas - 1);
	const itens = minhas.slice(p * POR_PAGINA, (p + 1) * POR_PAGINA);
	const vars = { ...(await varsTela(guild, cfg, member, minhas, nota)), pagina: String(p + 1), paginas: String(paginas) };
	const acoes = { voltar: { customId: "pd:voltar" } };
	if (paginas > 1) {
		acoes.anterior = { customId: `pd:pag:${p - 1}`, disabled: p === 0 };
		acoes.pagina = { customId: "pd:nada", disabled: true };
		acoes.proxima = { customId: `pd:pag:${p + 1}`, disabled: p >= paginas - 1 };
	}
	const excluir = await Promise.all(
		itens.map(async (m, i) => {
			const dama = guild.members.cache.get(m.membroID) || (await guild.members.fetch(m.membroID).catch(() => null));
			return {
				customId: `pd:rem:${m._id}:${p}`,
				vars: { dama: `<@${m.membroID}>`, dama_nome: dama?.displayName || m.membroID, dama_id: m.membroID, desde: quando(m.data), posicao: String(p * POR_PAGINA + i + 1) },
			};
		})
	);
	return V2.payload(V2.escolher(cfg.mensagem_remover, DEFS.remover.padrao, DEFS.remover), vars, { acoes, listas: { excluir } }, { mencoes: SEM_MENCAO });
}

async function abrirPainel(interaction) {
	const cfg = await obterConfig(interaction.guild.id);
	if (!cfg?.ativo) return interaction.reply(aviso(textoBot("eventosprimeiradama__sistema_primeira_dama_esta")));
	const member = await interaction.guild.members.fetch(interaction.user.id);
	const ehDama = await primeiradamamembros.exists({ guildID: interaction.guild.id, membroID: member.id });
	if (!limiteDe(cfg, member) && !ehDama) return interaction.reply(aviso(textoBot("eventosprimeiradama__voce_nao_tem_permissao")));
	const tela = await telaMinhas(interaction.guild, cfg, member);
	return interaction.reply({ ...tela, flags: tela.flags | MessageFlags.Ephemeral });
}

const formulario = () =>
	new ModalBuilder()
		.setCustomId("pd:novo")
		.setTitle(textoBot("eventosprimeiradama__form_titulo").slice(0, 45))
		.addLabelComponents(
			new LabelBuilder()
				.setLabel(textoBot("eventosprimeiradama__form_mencionar").slice(0, 45))
				.setUserSelectMenuComponent(new UserSelectMenuBuilder().setCustomId("pessoa").setMinValues(0).setMaxValues(1).setRequired(false)),
			new LabelBuilder()
				.setLabel(textoBot("eventosprimeiradama__form_id").slice(0, 45))
				.setTextInputComponent(new TextInputBuilder().setCustomId("id").setStyle(TextInputStyle.Short).setMaxLength(30).setPlaceholder("123456789012345678").setRequired(false))
		);

async function aoInteragir(interaction) {
	const id = interaction.customId || "";
	if (!id.startsWith("pd:") || !interaction.inGuild()) return;
	if (id === "pd:abrir") return abrirPainel(interaction);
	const guild = interaction.guild;
	const [, acao, arg, extra] = id.split(":");
	if (acao === "add") return interaction.showModal(formulario());

	const cfg = await obterConfig(guild.id);
	if (!cfg?.ativo) return interaction.reply(aviso(textoBot("eventosprimeiradama__sistema_primeira_dama_esta")));
	const member = await guild.members.fetch(interaction.user.id);

	if (acao === "voltar") return interaction.update(await telaMinhas(guild, cfg, member));
	if (acao === "pag") return interaction.update(await telaRemover(guild, cfg, member, Number(arg) || 0));

	if (acao === "novo" && interaction.isModalSubmit()) {
		const escolhido = interaction.fields.getField("pessoa")?.values?.[0];
		const alvoId = escolhido || interaction.fields.getTextInputValue("id").match(/\d{17,20}/)?.[0];
		if (!alvoId) return interaction.update(await telaMinhas(guild, cfg, member, textoBot("eventosprimeiradama__escolha_alguem")));
		const alvo = await guild.members.fetch(alvoId).catch(() => null);
		let nota = await validar(guild, cfg, member, alvo);
		if (!nota) {
			try {
				await concretizar(guild, cfg, member, alvo);
				nota = textoBot("eventosprimeiradama__agora_sua_primeira_dama", { alvo });
			} catch (err) {
				console.error("[PRIMEIRA DAMA] Erro ao adicionar:", err);
				nota = textoBot("eventosprimeiradama__nao_consegui_dar_cargo");
			}
		}
		return interaction.update(await telaMinhas(guild, cfg, member, nota));
	}

	if (acao === "rem" || acao === "sair") {
		const tela = (nota) => (acao === "rem" ? telaRemover(guild, cfg, member, Number(extra) || 0, nota) : telaMinhas(guild, cfg, member, nota));
		const registro = await primeiradamamembros.findById(arg).catch(() => null);
		if (!registro) return interaction.update(await tela(textoBot("eventosprimeiradama__esse_registro_nao_existe")));
		const dono = acao === "rem" ? registro.executorID : registro.membroID;
		if (dono !== member.id) return interaction.reply(aviso(textoBot("eventosprimeiradama__isso_nao_seu")));
		await removerRegistro(guild, cfg, registro, acao === "rem" ? `Removida por <@${member.id}>` : "A dama saiu por conta própria");
		return interaction.update(await tela(textoBot("eventosprimeiradama__pronto_foi_desvinculado", { valor: acao === "rem" ? registro.membroID : registro.executorID })));
	}
}

async function aoSair(member) {
	const cfg = await obterConfig(member.guild.id);
	if (!cfg) return;
	await primeiradamamembros.deleteMany({ guildID: member.guild.id, membroID: member.id });
	if (cfg.remover_ao_sair === false) return;
	for (const r of await primeiradamamembros.find({ guildID: member.guild.id, executorID: member.id }).lean()) {
		await removerRegistro(member.guild, cfg, r, "Quem deu saiu do servidor");
	}
}

async function conferirAutores(client) {
	for (const guild of client.guilds.cache.values()) {
		const cfg = await obterConfig(guild.id);
		if (!cfg?.ativo || cfg.remover_ao_sair === false) continue;
		for (const id of await primeiradamamembros.distinct("executorID", { guildID: guild.id })) {
			if (!(await saiuDoServidor(guild, id))) continue;
			for (const r of await primeiradamamembros.find({ guildID: guild.id, executorID: id }).lean()) {
				await removerRegistro(guild, cfg, r, "Quem deu saiu do servidor");
			}
		}
	}
}

async function aoAtualizar(antes, depois) {
	if (antes.partial) return;
	const cfg = await obterConfig(depois.guild.id);
	if (!cfg?.ativo) return;
	if (cfg.cargo && antes.roles.cache.has(cfg.cargo) && !depois.roles.cache.has(cfg.cargo)) {
		await primeiradamamembros.deleteMany({ guildID: depois.guild.id, membroID: depois.id, roleID: cfg.cargo });
	}
	if (cfg.remover_ao_perder_permissao !== false && limiteDe(cfg, antes) > 0 && limiteDe(cfg, depois) === 0) {
		for (const r of await primeiradamamembros.find({ guildID: depois.guild.id, executorID: depois.id }).lean()) {
			await removerRegistro(depois.guild, cfg, r, "Quem deu perdeu a permissão");
		}
	}
}

const { saiuDoServidor } = require("../utils/saiuDoServidor");

let iniciado = false;
module.exports = {
	name: Events.ClientReady,
	once: true,
	DEFS,
	abrirPainel,
	publicar,
	validar,
	concretizar,
	removerRegistro,
	limiteDe,
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		const log = (err) => console.error("[PRIMEIRA DAMA]", err);
		client.on(Events.InteractionCreate, (i) => aoInteragir(i).catch(log));
		client.on(Events.GuildMemberRemove, (m) => aoSair(m).catch(log));
		client.on(Events.GuildMemberUpdate, (a, d) => aoAtualizar(a, d).catch(log));
		await conferirAutores(client).catch(log);
	},
	PERMISSOES_BOT: [PermissionFlagsBits.ManageRoles],
};
