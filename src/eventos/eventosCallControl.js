const textoBot = require("../utils/textos").registrar("Call Control", {
	eventoscallcontrol__mais_use_usuarios_permitidos: "> e mais {resto} (use **Usuários Permitidos** no painel)",
	eventoscallcontrol__para_entrar_call_esta: "### {emoji:lock} {valor} para entrar\n{linhas}\n\n-# A call está trancada. Só o dono pode permitir.",
	eventoscallcontrol__esta_call_nao_esta: "Esta call não está mais ativa.",
	eventoscallcontrol__apenas_dono_call_pode: "Apenas o dono da call pode fazer isso.",
	eventoscallcontrol__canal_nao_encontrado: "Canal não encontrado.",
	eventoscallcontrol__quem_estava_call_foi: "\n-# Quem já estava na call ({presentes_length}) foi adicionado aos permitidos.",
	eventoscallcontrol__nao_ninguem_call_que: "Não há ninguém na call que você possa expulsar.",
	eventoscallcontrol__nao_outros_membros_call: "Não há outros membros na call para receber a posse.",
	eventoscallcontrol__transferir_posse_escolha_quem: "## {emoji:transfer} Transferir Posse\n-# Escolha quem vai virar o novo dono. Permitidos, bloqueados, tranca e limite voltam ao padrão.",
	eventoscallcontrol__esse_usuario_nao_esta: "Esse usuário não está mais na call.",
	eventoscallcontrol__transferindo_posse_para: "{emoji:loading} Transferindo posse para {alvo}...",
	eventoscallcontrol__posse_call_transferida_para: "{emoji:certo} Posse da call transferida para {alvo}!",
	eventoscallcontrol__digite_numero_sem_limite: "Digite um número de **0 a 99** (0 = sem limite).",
	eventoscallcontrol__nao_consegui_alterar_limite: "Não consegui alterar o limite. Verifique minhas permissões.",
	eventoscallcontrol__sem_limite: "{emoji:infinito} `Sem limite`",
	eventoscallcontrol__nao_consegui_alterar_status: "Não consegui alterar o status da call.",
	eventoscallcontrol__ocorreu_erro_processar_esta: "Ocorreu um erro ao processar esta ação.",
});

const {
	Events,
	TextDisplayBuilder,
	ThumbnailBuilder,
	SectionBuilder,
	SeparatorBuilder,
	SeparatorSpacingSize,
	StringSelectMenuBuilder,
	StringSelectMenuOptionBuilder,
	ActionRowBuilder,
	ContainerBuilder,
	MessageFlags,
	TextInputBuilder,
	TextInputStyle,
	ModalBuilder,
	ButtonBuilder,
	ButtonStyle,
	LabelBuilder,
	UserSelectMenuBuilder,
	ChannelType,
} = require("discord.js");
const cacheManager = require("../utils/cache");
const { obterConfigCallControl } = require("../utils/callcontrol");
require("../utils/functions");

const ESPERA_DONO_MOVEU_MS = 30 * 1000;
const AVISO_TRANCADA_MS = 2 * 60 * 1000;
const REPETIR_PEDIDO_MS = 5 * 60 * 1000;
const MAX_BOTOES_PEDIDO = 5;
const SINCRONIZAR_MS = 2 * 60 * 1000;
const TICK_LIMPEZA_MS = 60 * 1000;
const POR_PAGINA = 5;
const CATORZE_DIAS = 14 * 24 * 60 * 60 * 1000;

const timersDono = new Map();
const avisosTrancada = new Map();
const pedidosRecentes = new Map();
const ultimaLimpeza = new Map();
const filas = new Map();

function emFila(chave, fn) {
	const anterior = filas.get(chave) || Promise.resolve();
	const proxima = anterior.catch(() => {}).then(fn);
	filas.set(chave, proxima);
	proxima
		.catch((erro) => console.error(`[CallControl] Erro na fila ${chave}:`, erro))
		.finally(() => {
			if (filas.get(chave) === proxima) filas.delete(chave);
		});
	return proxima;
}

const e = (nome, reserva) => emoji(nome) || reserva;
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function corEmbed() {
	const hex = await cacheManager.getEmbedColor();
	return hex ? parseInt(String(hex).replace("#", ""), 16) : 0xffffff;
}

async function containerTexto(texto) {
	return new ContainerBuilder()
		.setAccentColor(await corEmbed())
		.addTextDisplayComponents((t) => t.setContent(texto))
		.toJSON();
}

async function responder(interaction, texto) {
	const payload = {
		components: [await containerTexto(texto)],
		flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
		allowedMentions: { parse: [] },
	};
	if (interaction.replied || interaction.deferred) {
		return interaction.followUp(payload).catch(() => {});
	}
	return interaction.reply(payload).catch(() => {});
}

const erro = (i, texto) => responder(i, `${e("erro", "❌")} ${texto}`);
const sucesso = (i, texto) => responder(i, `${e("certo", "✅")} ${texto}`);

const membrosReais = (canal) => canal.members.filter((m) => !m.user.bot);

const ehStaff = (member, config) =>
	!!member &&
	(config?.cargos_perms_invadir || []).length > 0 &&
	member.roles.cache.some((r) => config.cargos_perms_invadir.includes(r.id));

const buscarCall = (client, guildID, callID) =>
	client.database.callcontrol.findOne({ guildID, callID, call_ativa: true });

const ehCanalGerenciado = (canal, config) =>
	!!canal &&
	canal.type === ChannelType.GuildVoice &&
	!!config?.ativo &&
	(config.categorias_calls_publicas || []).includes(canal.parentId);

function canaisGerenciados(guild, config) {
	return guild.channels.cache.filter((c) => ehCanalGerenciado(c, config));
}

function verificarAcesso(member, callData, config) {
	if (member.user.bot) return { pode: true };
	if (member.id === callData.dono_call) return { pode: true };
	if (ehStaff(member, config)) return { pode: true };
	if ((callData.usuarios_bloqueados || []).includes(member.id)) {
		return { pode: false, bloqueado: true };
	}
	if (callData.protecao_call && !(callData.usuarios_permitidos || []).includes(member.id)) {
		return { pode: false, bloqueado: false };
	}
	return { pode: true };
}

function limparTimerDono(canalId) {
	const timer = timersDono.get(canalId);
	if (timer) clearTimeout(timer);
	timersDono.delete(canalId);
}

async function limparMensagens(client, canal, { manter = [], somenteBot = false } = {}) {
	const preservar = new Set(manter.filter(Boolean));
	const recentes = [];
	const antigas = [];
	let antes;
	for (let pagina = 0; pagina < 10; pagina++) {
		const lote = await canal.messages.fetch({ limit: 100, before: antes }).catch(() => null);
		if (!lote || lote.size === 0) break;
		for (const msg of lote.values()) {
			if (preservar.has(msg.id)) continue;
			if (somenteBot && msg.author.id !== client.user.id) continue;
			if (Date.now() - msg.createdTimestamp < CATORZE_DIAS) recentes.push(msg.id);
			else antigas.push(msg);
		}
		antes = lote.last().id;
		if (lote.size < 100) break;
	}
	for (let i = 0; i < recentes.length; i += 100) {
		const ids = recentes.slice(i, i + 100);
		if (ids.length === 1) {
			await canal.messages.delete(ids[0]).catch(() => {});
		} else {
			await canal.bulkDelete(ids, true).catch(() => {});
		}
	}
	for (const msg of antigas.slice(0, 30)) {
		await msg.delete().catch(() => {});
		await esperar(300);
	}
	return recentes.length + Math.min(antigas.length, 30);
}

function nomeDaCall(canal) {
	const partes = canal.name.split("・");
	return (partes.length > 1 ? partes.slice(1).join("・") : canal.name).trim();
}

async function painelCallControl(guild, canal, callData) {
	const trancada = !!callData.protecao_call;
	const limite = canal.userLimit ? `\`${canal.userLimit}\` usuários` : "`Sem limite`";
	const status = callData.status_call ? ` ・ ${callData.status_call}` : "";
	const corpo =
		`> Olá, <@${callData.dono_call}>! Este é o painel de controle da sua call.\n\n` +
		`${trancada ? e("lock", "🔒") : e("unlock", "🔓")} **Situação:** ${trancada ? "Trancada" : "Aberta"}\n` +
		`${e("users", "👥")} **Limite:** ${limite}\n` +
		`${e("users_ok", "✅")} **Permitidos:** \`${(callData.usuarios_permitidos || []).length}\`` +
		` ・ ${e("bloqueado", "⛔")} **Bloqueados:** \`${(callData.usuarios_bloqueados || []).length}\`\n\n` +
		`-# Use o menu abaixo para configurar a call.`;

	const container = new ContainerBuilder()
		.setAccentColor(await corEmbed())
		.addTextDisplayComponents(
			new TextDisplayBuilder().setContent(
				`## ${trancada ? e("lock", "🔒") : e("unlock", "🔓")} ${nomeDaCall(canal)}${status}`
			)
		)
		.addSeparatorComponents(
			new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
		);

	const icone = guild.iconURL({ size: 256 });
	if (icone) {
		container.addSectionComponents(
			new SectionBuilder()
				.setThumbnailAccessory(new ThumbnailBuilder().setURL(icone))
				.addTextDisplayComponents(new TextDisplayBuilder().setContent(corpo))
		);
	} else {
		container.addTextDisplayComponents(new TextDisplayBuilder().setContent(corpo));
	}

	const opcoes = [
		["limite", "Limite da Call", "Alterar o limite de usuários", "users"],
		["status", "Status da Call", "Alterar o status da call", "edit"],
		trancada
			? ["trancar", "Destrancar Call", "Deixar qualquer um entrar", "unlock"]
			: ["trancar", "Trancar Call", "Só você, permitidos e staff entram", "lock"],
		["permitidos", "Usuários Permitidos", "Quem pode entrar com a call trancada", "users_ok"],
		["expulsar", "Expulsar / Bloquear", "Tirar alguém da call", "bloqueado"],
		["bloqueados", "Usuários Bloqueados", "Ver e gerenciar quem está bloqueado", "protecao"],
		["transferir", "Transferir Dono", "Passar a posse da call", "transfer"],
	].map(([value, label, description, nomeEmoji]) => {
		const opcao = new StringSelectMenuOptionBuilder()
			.setValue(value)
			.setLabel(label)
			.setDescription(description);
		const em = emoji(nomeEmoji);
		if (em) opcao.setEmoji(em);
		return opcao;
	});

	container.addActionRowComponents(
		new ActionRowBuilder().addComponents(
			new StringSelectMenuBuilder()
				.setCustomId(`cc_menu_${canal.id}`)
				.setPlaceholder("Configure a call")
				.addOptions(opcoes)
		)
	);
	return container.toJSON();
}

async function enviarPainel(client, canal, callData) {
	const painel = await painelCallControl(canal.guild, canal, callData);
	const msg = await canal
		.send({ components: [painel], flags: MessageFlags.IsComponentsV2 })
		.catch(() => null);
	if (msg) {
		await client.database.callcontrol.updateOne(
			{ _id: callData._id },
			{ painel_msg_id: msg.id }
		);
	}
	return msg;
}

function atualizarPainel(client, guildId, canalId) {
	return emFila(canalId, async () => {
		const callData = await buscarCall(client, guildId, canalId);
		if (!callData) return;
		const canal = await client.channels.fetch(canalId).catch(() => null);
		if (!canal) return;
		const msg = callData.painel_msg_id
			? await canal.messages.fetch(callData.painel_msg_id).catch(() => null)
			: null;
		if (!msg) {
			await enviarPainel(client, canal, callData);
			return;
		}
		const painel = await painelCallControl(canal.guild, canal, callData);
		await msg
			.edit({ components: [painel], flags: MessageFlags.IsComponentsV2 })
			.catch(() => {});
	});
}

async function criarCall(client, canal, dono) {
	const callData = await client.database.callcontrol.create({
		guildID: canal.guild.id,
		callID: canal.id,
		dono_call: dono.id,
		criada: new Date(),
		call_ativa: true,
	});
	await limparMensagens(client, canal, { somenteBot: true });
	await enviarPainel(client, canal, callData);
	return callData;
}

async function finalizarCall(client, canal, callData, config) {
	limparTimerDono(canal.id);
	esquecerPedidos(canal.id);
	await client.database.callcontrol.deleteOne({ _id: callData._id });
	if (config?.limite_call_padrao !== undefined) {
		await canal.setUserLimit(config.limite_call_padrao).catch(() => {});
	}
	if (callData.status_call) {
		await client.rest
			.put(`/channels/${canal.id}/voice-status`, { body: { status: "" } })
			.catch(() => {});
	}
	await limparMensagens(client, canal, { somenteBot: true });
}

async function transferirDono(client, canal, callData, novoDonoId, config) {
	limparTimerDono(canal.id);
	esquecerPedidos(canal.id);
	await client.database.callcontrol.updateOne(
		{ _id: callData._id },
		{
			dono_call: novoDonoId,
			usuarios_permitidos: [],
			usuarios_bloqueados: [],
			protecao_call: false,
			painel_msg_id: null,
			criada: new Date(),
		}
	);
	if (config?.limite_call_padrao !== undefined) {
		await canal.setUserLimit(config.limite_call_padrao).catch(() => {});
	}
	await limparMensagens(client, canal, { somenteBot: true });
	const atualizada = await client.database.callcontrol.findById(callData._id);
	if (atualizada) await enviarPainel(client, canal, atualizada);
}

function sortearMembro(canal, excluir) {
	const lista = [...membrosReais(canal).values()].filter((m) => m.id !== excluir);
	return lista.length ? lista[Math.floor(Math.random() * lista.length)] : null;
}

async function mensagemPedidos(canalId, pessoas) {
	const visiveis = [...pessoas].slice(-MAX_BOTOES_PEDIDO);
	const resto = pessoas.size - visiveis.length;
	const botoes = visiveis.map(([id, nome]) => {
		const botao = new ButtonBuilder()
			.setCustomId(`cc_liberar_${canalId}_${id}`)
			.setStyle(ButtonStyle.Secondary)
			.setLabel(`Permitir ${[...nome].slice(0, 24).join("")}`);
		const em = emoji("unlock");
		if (em) botao.setEmoji(em);
		return botao;
	});
	const linhas = visiveis.map(([id]) => `> <@${id}>`);
	if (resto > 0) linhas.push(textoBot("eventoscallcontrol__mais_use_usuarios_permitidos", { resto }));
	const container = new ContainerBuilder()
		.setAccentColor(await corEmbed())
		.addTextDisplayComponents((t) =>
			t.setContent(
				textoBot("eventoscallcontrol__para_entrar_call_esta", { valor: pessoas.size === 1 ? "Pedido" : "Pedidos", linhas: linhas.join("\n") })
			)
		)
		.addActionRowComponents(new ActionRowBuilder().addComponents(...botoes));
	return {
		components: [container.toJSON()],
		flags: MessageFlags.IsComponentsV2,
		allowedMentions: { parse: [] },
	};
}

function esquecerPedidos(canalId) {
	clearTimeout(avisosTrancada.get(canalId)?.timer);
	avisosTrancada.delete(canalId);
	pedidosRecentes.delete(canalId);
}

async function avisarCallTrancada(canal, member) {
	const agora = Date.now();
	const recentes = pedidosRecentes.get(canal.id) || new Map();
	pedidosRecentes.set(canal.id, recentes);
	for (const [id, quando] of recentes) {
		if (agora - quando >= REPETIR_PEDIDO_MS) recentes.delete(id);
	}
	if (recentes.has(member.id)) return;
	recentes.set(member.id, agora);

	const atual = avisosTrancada.get(canal.id);
	clearTimeout(atual?.timer);
	const pessoas = new Map(atual?.pessoas);
	pessoas.delete(member.id);
	pessoas.set(member.id, member.displayName || member.user.username);

	const payload = await mensagemPedidos(canal.id, pessoas);
	let msg = atual ? await atual.msg.edit(payload).catch(() => null) : null;
	if (!msg) msg = await canal.send(payload).catch(() => null);
	if (!msg) {
		avisosTrancada.delete(canal.id);
		recentes.delete(member.id);
		return;
	}
	const timer = setTimeout(() => {
		if (avisosTrancada.get(canal.id)?.timer !== timer) return;
		avisosTrancada.delete(canal.id);
		msg.delete().catch(() => {});
	}, AVISO_TRANCADA_MS);
	avisosTrancada.set(canal.id, { msg, pessoas, timer });
}

async function resolverPedido(canalId, userId, mensagem) {
	pedidosRecentes.get(canalId)?.delete(userId);
	const atual = avisosTrancada.get(canalId);
	if (atual?.msg.id !== mensagem.id) return mensagem.delete().catch(() => {});
	atual.pessoas.delete(userId);
	if (atual.pessoas.size === 0) {
		clearTimeout(atual.timer);
		avisosTrancada.delete(canalId);
		return mensagem.delete().catch(() => {});
	}
	return atual.msg.edit(await mensagemPedidos(canalId, atual.pessoas)).catch(() => {});
}

function apagarPedidos(canalId) {
	const atual = avisosTrancada.get(canalId);
	esquecerPedidos(canalId);
	return atual?.msg.delete().catch(() => {});
}

async function aoEntrar(client, canal, member, config) {
	const callData = await buscarCall(client, canal.guild.id, canal.id);
	if (callData) {
		if (member.id === callData.dono_call) {
			limparTimerDono(canal.id);
			return;
		}
		const acesso = verificarAcesso(member, callData, config);
		if (!acesso.pode) {
			await member.voice.disconnect("Call Control: acesso negado").catch(() => {});
			if (!acesso.bloqueado) await avisarCallTrancada(canal, member);
		}
		return;
	}
	if (member.user.bot) return;
	const reais = membrosReais(canal);
	const dono = reais.find((m) => m.id !== member.id) || member;
	if (!reais.has(dono.id)) return;
	await criarCall(client, canal, dono);
}

async function aoSair(client, canal, member, config, moveuPara) {
	const callData = await buscarCall(client, canal.guild.id, canal.id);
	if (!callData) return;
	if (membrosReais(canal).size === 0) {
		await finalizarCall(client, canal, callData, config);
		return;
	}
	if (member.id !== callData.dono_call) return;
	if (!moveuPara) {
		const novo = sortearMembro(canal, member.id);
		if (novo) await transferirDono(client, canal, callData, novo.id, config);
		return;
	}
	limparTimerDono(canal.id);
	const timer = setTimeout(() => {
		timersDono.delete(canal.id);
		emFila(canal.id, async () => {
			const atual = await buscarCall(client, canal.guild.id, canal.id);
			if (!atual || atual.dono_call !== member.id) return;
			if (canal.members.has(member.id)) return;
			const novo = sortearMembro(canal, member.id);
			const cfg = await obterConfigCallControl(canal.guild.id);
			if (novo) await transferirDono(client, canal, atual, novo.id, cfg);
		});
	}, ESPERA_DONO_MOVEU_MS);
	timersDono.set(canal.id, timer);
}

async function sincronizarCalls(client, { rerenderizar = false } = {}) {
	const configs = await client.database.callcontrolconfig.find({ ativo: true }).lean();
	const guildsAtivas = new Set();
	for (const config of configs) {
		const guild = client.guilds.cache.get(config.guildID);
		if (!guild) continue;
		guildsAtivas.add(guild.id);
		for (const canal of canaisGerenciados(guild, config).values()) {
			emFila(canal.id, async () => {
				const callData = await buscarCall(client, guild.id, canal.id);
				const reais = membrosReais(canal);
				if (reais.size === 0) {
					if (callData) await finalizarCall(client, canal, callData, config);
					return;
				}
				if (!callData) {
					await criarCall(client, canal, reais.first());
					return;
				}
				if (!reais.has(callData.dono_call) && !timersDono.has(canal.id)) {
					const novo = sortearMembro(canal, callData.dono_call);
					if (novo) await transferirDono(client, canal, callData, novo.id, config);
					return;
				}
				const painel = callData.painel_msg_id
					? await canal.messages.fetch(callData.painel_msg_id).catch(() => null)
					: null;
				if (!painel) {
					await enviarPainel(client, canal, callData);
				} else if (rerenderizar) {
					const novo = await painelCallControl(guild, canal, callData);
					await painel
						.edit({ components: [novo], flags: MessageFlags.IsComponentsV2 })
						.catch(() => {});
				}
			}).catch(() => {});
		}
	}
	const registros = await client.database.callcontrol.find({ call_ativa: true }).lean();
	for (const reg of registros) {
		const guild = client.guilds.cache.get(reg.guildID);
		const config = configs.find((c) => c.guildID === reg.guildID);
		const canal = guild?.channels.cache.get(reg.callID);
		if (guild && guildsAtivas.has(guild.id) && ehCanalGerenciado(canal, config)) continue;
		await client.database.callcontrol.deleteOne({ _id: reg._id });
		if (canal && reg.painel_msg_id) {
			await canal.messages.delete(reg.painel_msg_id).catch(() => {});
		}
	}
}

async function limpezaPeriodica(client) {
	const configs = await client.database.callcontrolconfig
		.find({ ativo: true, intervalo_limpeza_min: { $gt: 0 } })
		.lean();
	for (const config of configs) {
		const guild = client.guilds.cache.get(config.guildID);
		if (!guild) continue;
		const intervalo = config.intervalo_limpeza_min * 60 * 1000;
		for (const canal of canaisGerenciados(guild, config).values()) {
			const ultima = ultimaLimpeza.get(canal.id) || 0;
			if (Date.now() - ultima < intervalo) continue;
			ultimaLimpeza.set(canal.id, Date.now());
			if (!canal.lastMessageId) continue;
			emFila(canal.id, async () => {
				const callData = await buscarCall(client, guild.id, canal.id);
				if (callData?.painel_msg_id && canal.lastMessageId === callData.painel_msg_id) {
					const antes = await canal.messages
						.fetch({ limit: 1, before: callData.painel_msg_id })
						.catch(() => null);
					if (!antes || antes.size === 0) return;
				}
				const apagadas = await limparMensagens(client, canal, {
					manter: [callData?.painel_msg_id],
				});
				if (apagadas > 0) {
					console.log(`[CallControl] 🧹 ${apagadas} mensagens limpas em #${canal.name}`);
				}
			}).catch(() => {});
		}
	}
}

async function validarDono(interaction, canalId) {
	const callData = await buscarCall(interaction.client, interaction.guildId, canalId);
	if (!callData) {
		await erro(interaction, textoBot("eventoscallcontrol__esta_call_nao_esta"));
		return null;
	}
	if (callData.dono_call !== interaction.user.id) {
		await erro(interaction, textoBot("eventoscallcontrol__apenas_dono_call_pode"));
		return null;
	}
	const canal = await interaction.guild.channels.fetch(canalId).catch(() => null);
	if (!canal) {
		await erro(interaction, textoBot("eventoscallcontrol__canal_nao_encontrado"));
		return null;
	}
	return { callData, canal };
}

const TIPOS_LISTA = {
	perm: {
		campo: "usuarios_permitidos",
		titulo: "Usuários Permitidos",
		emoji: ["users_ok", "👥"],
		ajuda: "Com a call trancada, só o dono, estes usuários e a staff conseguem entrar.",
		vazio: "Nenhum usuário permitido.",
		botao: "Remover",
		gerenciar: "Gerenciar Permitidos",
		modal: "Usuários permitidos na call",
	},
	bloq: {
		campo: "usuarios_bloqueados",
		emoji: ["bloqueado", "⛔"],
		titulo: "Usuários Bloqueados",
		ajuda: "Bloqueados são desconectados ao entrar, mesmo com a call aberta.",
		vazio: "Nenhum usuário bloqueado.",
		botao: "Desbloquear",
		gerenciar: "Gerenciar Bloqueados",
		modal: "Usuários bloqueados na call",
	},
};

async function containerLista(tipo, ids, canalId, pagina = 0) {
	const t = TIPOS_LISTA[tipo];
	const totalPaginas = Math.max(1, Math.ceil(ids.length / POR_PAGINA));
	pagina = Math.min(Math.max(0, pagina), totalPaginas - 1);
	const inicio = pagina * POR_PAGINA;
	const container = new ContainerBuilder()
		.setAccentColor(await corEmbed())
		.addTextDisplayComponents((x) =>
			x.setContent(
				`## ${e(t.emoji[0], t.emoji[1])} ${t.titulo}\n-# ${t.ajuda}`
			)
		)
		.addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small));

	if (ids.length === 0) {
		container.addTextDisplayComponents((x) => x.setContent(`${e("warn", "⚠️")} ${t.vazio}`));
	} else {
		ids.slice(inicio, inicio + POR_PAGINA).forEach((id, i) => {
			container.addSectionComponents((s) =>
				s
					.addTextDisplayComponents((x) => x.setContent(`**${inicio + i + 1}.** <@${id}>`))
					.setButtonAccessory((b) =>
						b
							.setCustomId(`ccl_rem_${tipo}_${canalId}_${id}_${pagina}`)
							.setStyle(ButtonStyle.Secondary)
							.setLabel(t.botao)
					)
			);
		});
	}

	container.addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small));
	const linha = new ActionRowBuilder();
	if (totalPaginas > 1) {
		const anterior = new ButtonBuilder()
			.setCustomId(`ccl_pag_${tipo}_${canalId}_${pagina - 1}`)
			.setStyle(ButtonStyle.Secondary)
			.setDisabled(pagina === 0);
		const proxima = new ButtonBuilder()
			.setCustomId(`ccl_pag_${tipo}_${canalId}_${pagina + 1}`)
			.setStyle(ButtonStyle.Secondary)
			.setDisabled(pagina >= totalPaginas - 1);
		const ea = emoji("setacurtae");
		const ep = emoji("setacurtad");
		ea ? anterior.setEmoji(ea) : anterior.setLabel("◀");
		ep ? proxima.setEmoji(ep) : proxima.setLabel("▶");
		linha.addComponents(
			anterior,
			new ButtonBuilder()
				.setCustomId(`ccl_cnt_${tipo}_${canalId}`)
				.setStyle(ButtonStyle.Secondary)
				.setLabel(`${pagina + 1}/${totalPaginas}`)
				.setDisabled(true),
			proxima
		);
	}
	const gerenciar = new ButtonBuilder()
		.setCustomId(`ccl_ger_${tipo}_${canalId}`)
		.setStyle(ButtonStyle.Primary)
		.setLabel(t.gerenciar);
	const ee = emoji("edit");
	if (ee) gerenciar.setEmoji(ee);
	linha.addComponents(gerenciar);
	container.addActionRowComponents(linha);
	return container.toJSON();
}

const flagsEfemero = [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral];

function opcoesMembros(membros) {
	return membros.slice(0, 25).map((m) =>
		new StringSelectMenuOptionBuilder()
			.setValue(m.id)
			.setLabel(m.displayName.slice(0, 100))
			.setDescription(`@${m.user.username}`.slice(0, 100))
	);
}

async function aoSelecionarMenu(interaction) {
	const canalId = interaction.customId.split("_")[2];
	const valor = interaction.values[0];
	const client = interaction.client;

	const dados = await validarDono(interaction, canalId);
	atualizarPainel(client, interaction.guildId, canalId).catch(() => {});
	if (!dados) return;
	const { callData, canal } = dados;
	const config = await obterConfigCallControl(interaction.guildId);

	switch (valor) {
		case "limite":
			return interaction.showModal(
				new ModalBuilder()
					.setCustomId(`cc_limite_${canalId}`)
					.setTitle("Limite da Call")
					.addLabelComponents(
						new LabelBuilder()
							.setLabel("Novo limite (0 = sem limite)")
							.setTextInputComponent(
								new TextInputBuilder()
									.setCustomId("valor")
									.setStyle(TextInputStyle.Short)
									.setPlaceholder("Ex: 10")
									.setValue(String(canal.userLimit || 0))
									.setRequired(true)
									.setMaxLength(2)
							)
					)
			);
		case "status":
			return interaction.showModal(
				new ModalBuilder()
					.setCustomId(`cc_status_${canalId}`)
					.setTitle("Status da Call")
					.addLabelComponents(
						new LabelBuilder()
							.setLabel("Novo status (vazio = remover)")
							.setTextInputComponent(
								new TextInputBuilder()
									.setCustomId("valor")
									.setStyle(TextInputStyle.Short)
									.setPlaceholder("Ex: jogando Valorant, conversando...")
									.setValue(callData.status_call || "")
									.setRequired(false)
									.setMaxLength(100)
							)
					)
			);
		case "trancar": {
			if (callData.protecao_call) {
				await client.database.callcontrol.updateOne(
					{ _id: callData._id },
					{ protecao_call: false }
				);
				emFila(canalId, () => apagarPedidos(canalId)).catch(() => {});
				await sucesso(interaction, "Call **destrancada**. Qualquer um pode entrar (menos os bloqueados).");
			} else {
				const presentes = membrosReais(canal)
					.filter((m) => m.id !== callData.dono_call)
					.map((m) => m.id);
				const permitidos = [...new Set([...(callData.usuarios_permitidos || []), ...presentes])];
				await client.database.callcontrol.updateOne(
					{ _id: callData._id },
					{ protecao_call: true, usuarios_permitidos: permitidos }
				);
				await sucesso(
					interaction,
					`Call **trancada**. Só você, os permitidos e a staff podem entrar.` +
						(presentes.length ? textoBot("eventoscallcontrol__quem_estava_call_foi", { presentes_length: presentes.length }) : "")
				);
			}
			return atualizarPainel(client, interaction.guildId, canalId);
		}
		case "permitidos":
		case "bloqueados": {
			const tipo = valor === "permitidos" ? "perm" : "bloq";
			return interaction.reply({
				components: [await containerLista(tipo, callData[TIPOS_LISTA[tipo].campo] || [], canalId)],
				flags: flagsEfemero,
				allowedMentions: { parse: [] },
			});
		}
		case "expulsar": {
			const alvos = [...membrosReais(canal).values()].filter(
				(m) => m.id !== callData.dono_call && !ehStaff(m, config)
			);
			if (alvos.length === 0) {
				return erro(interaction, textoBot("eventoscallcontrol__nao_ninguem_call_que"));
			}
			return interaction.showModal(
				new ModalBuilder()
					.setCustomId(`cc_expulsar_${canalId}`)
					.setTitle("Expulsar da Call")
					.addLabelComponents(
						new LabelBuilder()
							.setLabel("Quem você quer tirar da call?")
							.setStringSelectMenuComponent(
								new StringSelectMenuBuilder()
									.setCustomId("alvos")
									.setPlaceholder("Selecione os usuários")
									.setMinValues(1)
									.setMaxValues(Math.min(25, alvos.length))
									.addOptions(opcoesMembros(alvos))
							),
						new LabelBuilder()
							.setLabel("O que fazer?")
							.setStringSelectMenuComponent(
								new StringSelectMenuBuilder()
									.setCustomId("acao")
									.addOptions(
										new StringSelectMenuOptionBuilder()
											.setValue("expulsar")
											.setLabel("Só expulsar")
											.setDescription("Desconecta, mas pode voltar")
											.setDefault(true),
										new StringSelectMenuOptionBuilder()
											.setValue("bloquear")
											.setLabel("Expulsar e bloquear")
											.setDescription("Desconecta e não deixa voltar")
									)
							)
					)
			);
		}
		case "transferir": {
			const alvos = [...membrosReais(canal).values()].filter((m) => m.id !== callData.dono_call);
			if (alvos.length === 0) {
				return erro(interaction, textoBot("eventoscallcontrol__nao_outros_membros_call"));
			}
			const container = new ContainerBuilder()
				.setAccentColor(await corEmbed())
				.addTextDisplayComponents((x) =>
					x.setContent(
						textoBot("eventoscallcontrol__transferir_posse_escolha_quem")
					)
				)
				.addActionRowComponents(
					new ActionRowBuilder().addComponents(
						new StringSelectMenuBuilder()
							.setCustomId(`cc_transferir_${canalId}`)
							.setPlaceholder("Selecione o novo dono")
							.addOptions(opcoesMembros(alvos))
					)
				);
			return interaction.reply({ components: [container.toJSON()], flags: flagsEfemero });
		}
	}
}

async function aoTransferir(interaction) {
	const canalId = interaction.customId.split("_")[2];
	const novoDonoId = interaction.values[0];
	const dados = await validarDono(interaction, canalId);
	if (!dados) return;
	const { canal } = dados;
	const alvo = canal.members.get(novoDonoId);
	if (!alvo || alvo.user.bot) return erro(interaction, textoBot("eventoscallcontrol__esse_usuario_nao_esta"));
	await interaction.update({
		components: [await containerTexto(textoBot("eventoscallcontrol__transferindo_posse_para", { alvo }))],
		flags: flagsEfemero,
		allowedMentions: { parse: [] },
	});
	const config = await obterConfigCallControl(interaction.guildId);
	await emFila(canalId, async () => {
		const atual = await buscarCall(interaction.client, interaction.guildId, canalId);
		if (!atual || atual.dono_call !== interaction.user.id) return;
		await transferirDono(interaction.client, canal, atual, novoDonoId, config);
	});
	await interaction
		.editReply({
			components: [await containerTexto(textoBot("eventoscallcontrol__posse_call_transferida_para", { alvo }))],
			flags: flagsEfemero,
			allowedMentions: { parse: [] },
		})
		.catch(() => {});
}

async function aoEnviarModal(interaction) {
	const partes = interaction.customId.split("_");
	const client = interaction.client;

	if (partes[0] === "ccl") {
		const [, , tipo, canalId] = partes;
		const dados = await validarDono(interaction, canalId);
		if (!dados) return;
		const { callData, canal } = dados;
		const config = await obterConfigCallControl(interaction.guildId);
		let usuarios = null;
		try {
			usuarios = interaction.fields.getSelectedUsers("usuarios");
		} catch {}
		const selecionados = [...(usuarios?.values() || [])]
			.filter((u) => !u.bot && u.id !== callData.dono_call)
			.map((u) => u.id);
		const update = {};
		if (tipo === "perm") {
			update.usuarios_permitidos = selecionados;
			update.usuarios_bloqueados = (callData.usuarios_bloqueados || []).filter(
				(id) => !selecionados.includes(id)
			);
		} else {
			update.usuarios_bloqueados = selecionados;
			update.usuarios_permitidos = (callData.usuarios_permitidos || []).filter(
				(id) => !selecionados.includes(id)
			);
			for (const id of selecionados) {
				const m = canal.members.get(id);
				if (m && !ehStaff(m, config)) {
					await m.voice.disconnect("Call Control: bloqueado pelo dono").catch(() => {});
				}
			}
		}
		await client.database.callcontrol.updateOne({ _id: callData._id }, update);
		await interaction.update({
			components: [await containerLista(tipo, update[TIPOS_LISTA[tipo].campo], canalId)],
			flags: flagsEfemero,
			allowedMentions: { parse: [] },
		});
		return atualizarPainel(client, interaction.guildId, canalId);
	}

	const [, acao, canalId] = partes;
	const dados = await validarDono(interaction, canalId);
	if (!dados) return;
	const { callData, canal } = dados;

	if (acao === "limite") {
		const valor = interaction.fields.getTextInputValue("valor").trim();
		const limite = Number(valor);
		if (!/^\d{1,2}$/.test(valor) || limite > 99) {
			return erro(interaction, textoBot("eventoscallcontrol__digite_numero_sem_limite"));
		}
		const ok = await canal.setUserLimit(limite).then(() => true).catch(() => false);
		if (!ok) return erro(interaction, textoBot("eventoscallcontrol__nao_consegui_alterar_limite"));
		await sucesso(
			interaction,
			`Limite alterado para ${limite === 0 ? textoBot("eventoscallcontrol__sem_limite") : `\`${limite}\` usuários`}.`
		);
		return atualizarPainel(client, interaction.guildId, canalId);
	}

	if (acao === "status") {
		const status = interaction.fields.getTextInputValue("valor").trim();
		const ok = await client.rest
			.put(`/channels/${canalId}/voice-status`, { body: { status } })
			.then(() => true)
			.catch(() => false);
		if (!ok) return erro(interaction, textoBot("eventoscallcontrol__nao_consegui_alterar_status"));
		await client.database.callcontrol.updateOne({ _id: callData._id }, { status_call: status });
		await sucesso(interaction, status ? `Status alterado para **${status}**.` : "Status removido.");
		return atualizarPainel(client, interaction.guildId, canalId);
	}

	if (acao === "expulsar") {
		const config = await obterConfigCallControl(interaction.guildId);
		const alvos = interaction.fields.getStringSelectValues("alvos") || [];
		const bloquear = (interaction.fields.getStringSelectValues("acao") || [])[0] === "bloquear";
		const validos = alvos.filter((id) => id !== callData.dono_call);
		let desconectados = 0;
		for (const id of validos) {
			const m = canal.members.get(id);
			if (!m || ehStaff(m, config)) continue;
			const ok = await m.voice
				.disconnect(`Call Control: ${bloquear ? "bloqueado" : "expulso"} pelo dono`)
				.then(() => true)
				.catch(() => false);
			if (ok) desconectados++;
		}
		if (bloquear) {
			await client.database.callcontrol.updateOne(
				{ _id: callData._id },
				{
					usuarios_bloqueados: [...new Set([...(callData.usuarios_bloqueados || []), ...validos])],
					usuarios_permitidos: (callData.usuarios_permitidos || []).filter((id) => !validos.includes(id)),
				}
			);
		}
		const nomes = validos.map((id) => `<@${id}>`).join(", ");
		await sucesso(
			interaction,
			bloquear
				? `${nomes} ${validos.length > 1 ? "foram expulsos e bloqueados" : "foi expulso(a) e bloqueado(a)"}.`
				: `${desconectados} usuário(s) expulso(s) da call.`
		);
		return atualizarPainel(client, interaction.guildId, canalId);
	}
}

async function aoClicarBotao(interaction) {
	const partes = interaction.customId.split("_");
	const client = interaction.client;

	if (partes[0] === "cc" && partes[1] === "liberar") {
		const [, , canalId, userId] = partes;
		const dados = await validarDono(interaction, canalId);
		if (!dados) return;
		const { callData } = dados;
		await client.database.callcontrol.updateOne(
			{ _id: callData._id },
			{ $addToSet: { usuarios_permitidos: userId }, $pull: { usuarios_bloqueados: userId } }
		);
		await sucesso(interaction, `<@${userId}> agora pode entrar na call.`);
		await emFila(canalId, () => resolverPedido(canalId, userId, interaction.message));
		return atualizarPainel(client, interaction.guildId, canalId);
	}

	if (partes[0] !== "ccl") return;
	const [, acao, tipo, canalId, extra, pagina] = partes;
	if (acao === "cnt") return interaction.deferUpdate().catch(() => {});
	const dados = await validarDono(interaction, canalId);
	if (!dados) return;
	const { callData } = dados;
	const campo = TIPOS_LISTA[tipo]?.campo;
	if (!campo) return;

	if (acao === "pag") {
		return interaction.update({
			components: [await containerLista(tipo, callData[campo] || [], canalId, Number(extra))],
			flags: flagsEfemero,
			allowedMentions: { parse: [] },
		});
	}

	if (acao === "rem") {
		const lista = (callData[campo] || []).filter((id) => id !== extra);
		await client.database.callcontrol.updateOne({ _id: callData._id }, { [campo]: lista });
		await interaction.update({
			components: [await containerLista(tipo, lista, canalId, Number(pagina))],
			flags: flagsEfemero,
			allowedMentions: { parse: [] },
		});
		return atualizarPainel(client, interaction.guildId, canalId);
	}

	if (acao === "ger") {
		const t = TIPOS_LISTA[tipo];
		return interaction.showModal(
			new ModalBuilder()
				.setCustomId(`ccl_modal_${tipo}_${canalId}`)
				.setTitle(t.gerenciar)
				.addLabelComponents(
					new LabelBuilder()
						.setLabel(t.modal)
						.setDescription("Desmarque para remover. Até 25 usuários.")
						.setUserSelectMenuComponent(
							new UserSelectMenuBuilder()
								.setCustomId("usuarios")
								.setPlaceholder("Selecione os usuários")
								.setRequired(false)
								.setMinValues(0)
								.setMaxValues(25)
								.setDefaultUsers((callData[campo] || []).slice(0, 25))
						)
				)
		);
	}
}

let iniciado = false;

module.exports = {
	name: Events.ClientReady,
	once: true,
	async execute(client) {
		if (iniciado) return;
		iniciado = true;

		setTimeout(() => sincronizarCalls(client, { rerenderizar: true }).catch(() => {}), 15 * 1000);
		setInterval(() => sincronizarCalls(client).catch(() => {}), SINCRONIZAR_MS);
		setInterval(() => limpezaPeriodica(client).catch(() => {}), TICK_LIMPEZA_MS);

		client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
			try {
				if (oldState.channelId === newState.channelId) return;
				const config = await obterConfigCallControl(newState.guild.id);
				if (!config?.ativo) return;
				const member = newState.member || oldState.member;
				if (!member) return;
				const saiu = oldState.channel;
				const entrou = newState.channel;
				if (ehCanalGerenciado(saiu, config)) {
					emFila(saiu.id, () => aoSair(client, saiu, member, config, entrou?.id || null)).catch(() => {});
				}
				if (ehCanalGerenciado(entrou, config)) {
					emFila(entrou.id, () => aoEntrar(client, entrou, member, config)).catch(() => {});
				}
			} catch (error) {
				console.error("[CallControl] Erro no VoiceStateUpdate:", error);
			}
		});

		client.on(Events.InteractionCreate, async (interaction) => {
			const id = interaction.customId;
			if (!interaction.inGuild() || typeof id !== "string") return;
			if (!id.startsWith("cc_") && !id.startsWith("ccl_")) return;
			try {
				if (interaction.isStringSelectMenu()) {
					if (id.startsWith("cc_menu_")) return await aoSelecionarMenu(interaction);
					if (id.startsWith("cc_transferir_")) return await aoTransferir(interaction);
				}
				if (interaction.isModalSubmit()) return await aoEnviarModal(interaction);
				if (interaction.isButton()) return await aoClicarBotao(interaction);
			} catch (error) {
				console.error("[CallControl] Erro na interação:", error);
				await erro(interaction, textoBot("eventoscallcontrol__ocorreu_erro_processar_esta"));
			}
		});

		const aoApagar = async (guild, ids) => {
			if (!guild || !client.database?.callcontrol) return;
			const calls = await client.database.callcontrol
				.find({ guildID: guild.id, call_ativa: true, painel_msg_id: { $in: ids } })
				.lean();
			for (const call of calls) atualizarPainel(client, guild.id, call.callID).catch(() => {});
		};
		client.on(Events.MessageDelete, (msg) => aoApagar(msg.guild, [msg.id]).catch(() => {}));
		client.on(Events.MessageBulkDelete, (msgs, canal) =>
			aoApagar(canal.guild, [...msgs.keys()]).catch(() => {})
		);
	},
};
