const {
	ActionRowBuilder,
	ButtonBuilder,
	ButtonStyle,
	ContainerBuilder,
	MessageFlags,
	PermissionFlagsBits: P,
	SeparatorSpacingSize,
} = require("discord.js");
const { cargoAtribuivel } = require("./gerenciarCargos");

const PREFIXO = "cargobt";
const MAX_BOTOES = 25;
const CACHE_RESTRITOS_MS = 15 * 1000;

const PERMS_SERVIDOR = [
	P.Administrator,
	P.ManageGuild,
	P.ManageRoles,
	P.ManageChannels,
	P.ManageWebhooks,
	P.ManageMessages,
	P.ManageThreads,
	P.ManageNicknames,
	P.ManageGuildExpressions,
	P.ManageEvents,
	P.BanMembers,
	P.KickMembers,
	P.ModerateMembers,
	P.MoveMembers,
	P.MuteMembers,
	P.DeafenMembers,
	P.ViewAuditLog,
	P.MentionEveryone,
];
const PERMS_CANAL = [
	P.ManageRoles,
	P.ManageChannels,
	P.ManageWebhooks,
	P.ManageMessages,
	P.ManageThreads,
	P.MoveMembers,
	P.MuteMembers,
	P.DeafenMembers,
	P.MentionEveryone,
];

const whitelistSimples = (d) => d.whitelist?.cargos;
const whitelistComAcoes = (d) => d.whitelist?.cargos?.map((c) => c.id);

const FONTES = [
	["permissao", "Dá acesso ao painel ou a comandos", (d) => (d.tipo === "cargo" && d.permissoes?.length ? [d.alvoId] : [])],
	["gerenciarcargosconfig", "Pode dar cargos pelo /groles", (d) => [...(d.cargos_admin || []), ...(d.regras || []).map((r) => r.cargoID)]],
	[
		"protecaocargosconfig",
		"Usado na Proteção de Cargos",
		(d) => [
			...(d.cargos_admin || []),
			...(d.cargos_configurados || []).map((c) => c.cargoID),
			...(d.ativo ? d.cargos_protegidos || [] : []),
		],
	],
	[
		"configpanela",
		"Usado na Panela",
		(d) =>
			["admin", "primeira_dama", "pd_posse", "anti_ban"].flatMap((t) => [
				d[t]?.cargo_principal,
				...(d[t]?.permissoes || []).map((p) => p.roleID),
			]),
	],
	["antinukeconfig", "Whitelist do Anti-Nuke", whitelistComAcoes],
	["recriacaoconfig", "Whitelist da Recriação", whitelistComAcoes],
	["acoesmassaconfig", "Whitelist de Ações em Massa", whitelistSimples],
	["protecaodisconnectconfig", "Whitelist da Proteção de Voz", whitelistSimples],
	["protecaomoverconfig", "Whitelist da Proteção de Voz", whitelistSimples],
	["protecaosilenciarconfig", "Whitelist da Proteção de Voz", whitelistSimples],
	["protecaoensurdecerconfig", "Whitelist da Proteção de Voz", whitelistSimples],
	["banconfig", "Usado no sistema de bans", (d) => [...(d.cargos_perm_ban_antiban || []), d.cargo_antiban]],
	["limites", "Tem limite de bans", (d) => d.cargos?.map((c) => c.cargoID)],
	["kickconfig", "Tem limite de kicks", (d) => d.cargos?.map((c) => c.cargoID)],
	["blacklistconfig", "Gerencia a blacklist", (d) => d.perms_gerenciar_bl?.cargos_permitidos],
	["blcargoconfig", "Gerencia a blacklist de cargos", (d) => d.perms_gerenciar?.cargos_permitidos],
	["callcontrolconfig", "Invade calls trancadas", (d) => d.cargos_perms_invadir],
	["unmuteconfig", "Usado no Unmute", (d) => [...(d.cargos_permitidos || []), ...(d.cargos_bloqueados || [])]],
	["castigoconfig", "Usado no Castigo", (d) => [...(d.cargos_perm_castigo || []), d.cargo_suporte]],
	["limparconfig", "Pode usar o comando de limpar", (d) => d.cargos_permitidos],
	["nukeconfig", "Pode usar o nuke", (d) => d.perm?.cargos_permitidos],
	[
		"moderacaoconfig",
		"Imune à moderação",
		(d) => [...(d.cargos_imunes || []), ...Object.values(d.regras || {}).flatMap((r) => r?.cargos_imunes || [])],
	],
	["instagramconfig", "Aprova posts do Instagram", (d) => d.cargosAprovadores],
	["influencerconfig", "Usado em Influencers", (d) => [...(d.permissoes?.cargos_autorizados || []), ...(d.cargos_permissao || [])]],
	["whitelist", "Usado na Verificação", (d) => Object.values(d.cargos || {}).flat()],
	["vip", "Usado no VIP", (d) => [...(d.configuracoes?.cargosAutorizados || []), ...(d.tiposVip || []).map((t) => t.cargoVip)]],
	["uservip", "Cargo de VIP", (d) => [d.cargo?.id, d.cargoVipId]],
	["familia", "Cargo de família", (d) => [d.cargo?.id], () => ({})],
	[
		"servidor",
		"Usado nas proteções do servidor",
		(d) => [
			d.protecao?.protecao_chat?.anti_spam?.cargo_mute,
			...(d.protecao?.protecao_estrutura?.cargos?.cargos_congelados || []),
			...(d.protecao?.anti_webhook?.permissoes?.cargos_permitidos || []),
			...(d.influencers?.cargos_permissao || []),
		],
	],
];

let cacheRestritos = null;

async function lerRestritos(client, guildID) {
	const mapa = new Map();
	const listas = await Promise.all(FONTES.map(([nome, , , filtro]) => client.database[nome].find(filtro ? filtro() : { guildID }).lean()));
	FONTES.forEach(([, motivo, cargosDe], i) => {
		for (const doc of listas[i]) {
			for (const id of cargosDe(doc) || []) if (id && !mapa.has(id)) mapa.set(id, motivo);
		}
	});
	return mapa;
}

async function criarVerificador(client, guild, { atual = false } = {}) {
	const agora = Date.now();
	if (atual || !cacheRestritos || cacheRestritos.guildID !== guild.id || cacheRestritos.expira <= agora) {
		const promessa = lerRestritos(client, guild.id);
		const novo = { guildID: guild.id, promessa, expira: agora + CACHE_RESTRITOS_MS };
		cacheRestritos = novo;
		promessa.catch(() => {
			if (cacheRestritos === novo) cacheRestritos = null;
		});
	}
	const restritos = await cacheRestritos.promessa;

	const comPoderEmCanal = new Set();
	for (const canal of guild.channels.cache.values()) {
		for (const ow of canal.permissionOverwrites?.cache.values() || []) {
			if (ow.type === 0 && ow.allow.any(PERMS_CANAL)) comPoderEmCanal.add(ow.id);
		}
	}

	return (cargo) => {
		if (!cargo || cargo.id === guild.id) return "Cargo não existe";
		if (cargo.managed) return "Cargo de bot ou integração";
		if (cargo.permissions.any(PERMS_SERVIDOR)) return "Tem permissão de staff";
		if (comPoderEmCanal.has(cargo.id)) return "Tem permissão de staff em algum canal";
		if (restritos.has(cargo.id)) return restritos.get(cargo.id);
		if (!cargoAtribuivel(cargo, guild)) return "Acima do cargo do bot";
		return null;
	};
}

const ESTILOS = {
	cinza: ButtonStyle.Secondary,
	azul: ButtonStyle.Primary,
	verde: ButtonStyle.Success,
	vermelho: ButtonStyle.Danger,
};

const V2 = require("./mensagensV2");
const DEF_PAINEL = {
	nome: "Painel de cargos",
	descricao: "Mensagem com os botões que dão cargos.",
	acoes: { cargos: "Botões de cargo (todos os botões do painel)" },
	selects: {},
	placeholders: [
		["titulo", "Título do painel", "Escolha seus cargos"],
		["texto", "Texto do painel", "Clique para ganhar ou tirar."],
		["imagem", "Imagem do painel (URL)", "https://…"],
		["cor", "Cor do painel", "#FFFFFF"],
		...V2.P_SERVIDOR.filter(([k]) => k !== "cor"),
	],
	padrao: [
		V2.montar.CONTAINER([V2.montar.T("## {titulo}"), V2.montar.T("{texto}"), V2.montar.IMG("{imagem}"), V2.montar.SEP(), V2.montar.ROW(V2.montar.BTN(2, "Botões de cargo", "", "cargos"))]),
	],
};

function montarMensagem(painel) {
	if (painel.mensagemV2) return montarMensagemV2(painel);
	const container = new ContainerBuilder().setAccentColor(Number.parseInt(painel.cor.slice(1), 16));
	if (painel.titulo) container.addTextDisplayComponents((t) => t.setContent(`## ${painel.titulo}`));
	if (painel.texto) container.addTextDisplayComponents((t) => t.setContent(painel.texto));
	if (painel.imagem) {
		container.addMediaGalleryComponents((galeria) => galeria.addItems((item) => item.setURL(painel.imagem)));
	}
	container.addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small));
	for (let i = 0; i < painel.botoes.length; i += 5) {
		const botoes = painel.botoes.slice(i, i + 5).map((b) => {
			const botao = new ButtonBuilder()
				.setCustomId(`${PREFIXO}:${painel._id}:${b.chave}`)
				.setStyle(ESTILOS[b.estilo] || ButtonStyle.Secondary);
			if (b.rotulo) botao.setLabel(b.rotulo);
			if (b.emoji?.id) botao.setEmoji({ id: b.emoji.id, name: b.emoji.nome, animated: !!b.emoji.animado });
			else if (b.emoji?.nome) botao.setEmoji({ name: b.emoji.nome });
			return botao;
		});
		container.addActionRowComponents(new ActionRowBuilder().addComponents(...botoes));
	}
	return {
		components: [container.toJSON()],
		flags: MessageFlags.IsComponentsV2,
		allowedMentions: { parse: [] },
	};
}

function linhasDeBotoes(painel) {
	const linhas = [];
	for (let i = 0; i < painel.botoes.length; i += 5) {
		linhas.push({
			type: 1,
			components: painel.botoes.slice(i, i + 5).map((b) => ({
				type: 2,
				custom_id: `${PREFIXO}:${painel._id}:${b.chave}`,
				style: ESTILOS[b.estilo] || ButtonStyle.Secondary,
				...(b.rotulo ? { label: b.rotulo } : {}),
				...(b.emoji?.id ? { emoji: { id: b.emoji.id, name: b.emoji.nome, animated: !!b.emoji.animado } } : b.emoji?.nome ? { emoji: { name: b.emoji.nome } } : {}),
			})),
		});
	}
	return linhas;
}

function montarMensagemV2(painel) {
	const tpl = V2.escolher(painel.mensagemV2, DEF_PAINEL.padrao, DEF_PAINEL);
	const vars = { titulo: painel.titulo || "", texto: painel.texto || "", imagem: painel.imagem || "", cor: painel.cor || "#FFFFFF" };
	return V2.payload(tpl, vars, { slots: { cargos: linhasDeBotoes(painel) } });
}

module.exports = { PREFIXO, MAX_BOTOES, ESTILOS, FONTES, DEF_PAINEL, criarVerificador, montarMensagem };
