const { Events, AttachmentBuilder } = require("discord.js");
const { boasvindas } = require("../database/models/boasvindas");
const cache = require("../utils/cache");
const { cardBoasVindas } = require("../utils/cardsCanvas");
const V2 = require("../utils/mensagensV2");

const { T, SEP, IMG, CONTAINER } = V2.montar;

const P_EXTRA = [
	["imagem", "Card gerado pelo bot (use numa galeria)", "attachment://imagem.png"],
	["membro_numero", "Posição do membro (ex.: 1.234º)", "1.234"],
];
const PLACEHOLDERS = [...V2.P_USUARIO, ...V2.P_SERVIDOR, ...P_EXTRA];

const DEFS = {
	entrada: {
		nome: "Mensagem de entrada",
		descricao: "Enviada no canal de boas-vindas quando alguém entra.",
		imagem: true,
		placeholders: PLACEHOLDERS,
		padrao: [
			CONTAINER([
				T("# {emoji:star} Bem-vindo(a), {usuario_nome}!"),
				T("{usuario}, que bom ter você em **{servidor}**! Agora somos **{membros}** membros."),
				IMG(),
				SEP(),
				T("**Comece por aqui**\n> {emoji:pin} Leia as regras do servidor\n> {emoji:users} Se apresente e conheça a galera\n> {emoji:msg} Dúvidas? Chame a staff"),
				T("-# Conta criada {usuario_criado} · ID {usuario_id}"),
			]),
		],
	},
	dm: {
		nome: "DM de boas-vindas",
		descricao: "Enviada no privado de quem entrou (se a DM estiver aberta).",
		imagem: false,
		placeholders: V2.P_USUARIO.concat(V2.P_SERVIDOR),
		padrao: [CONTAINER([T("### Olá, {usuario_nome}! {emoji:heart}\nObrigado por entrar em **{servidor}**. Qualquer dúvida, chame a staff.")])],
	},
	saida: {
		nome: "Mensagem de saída",
		descricao: "Enviada no canal de saída quando alguém sai.",
		imagem: true,
		placeholders: PLACEHOLDERS,
		padrao: [CONTAINER([T("### {emoji:erro} {usuario_nome} saiu do servidor\n-# Agora somos {membros} membros."), IMG()], "#5C5C5C")],
	},
};
for (const d of Object.values(DEFS)) {
	d.acoes = {};
	d.selects = {};
}

const obterConfig = async (guildID) => (await boasvindas.findOne({ guildID }).lean()) || null;

async function varsDe(member, user) {
	const guild = member?.guild;
	const cor = await cache.getEmbedColor();
	return {
		...V2.varsServidor(guild, cor),
		...V2.varsUsuario(user || member.user, member),
		membro_numero: (guild?.memberCount ?? 0).toLocaleString("pt-BR"),
		imagem: "attachment://imagem.png",
	};
}

async function gerarCard(cfgCard, tipo, vars) {
	return cardBoasVindas({
		visual: cfgCard,
		avatar: vars.usuario_avatar,
		titulo: V2.fill(cfgCard?.titulo || (tipo === "saida" ? "ATÉ LOGO" : "BEM-VINDO(A)"), vars),
		nome: vars.usuario_nome,
		subtitulo: V2.fill(cfgCard?.subtitulo || "", vars),
		selo: V2.fill(cfgCard?.selo || "", vars),
		servidor: vars.servidor,
		servidorIcone: vars.servidor_icone,
	});
}

async function montar(tipo, cfg, member, user) {
	const vars = await varsDe(member, user);
	const parte = cfg?.[tipo] || {};
	const tpl = V2.escolher(parte.mensagem, DEFS[tipo].padrao, DEFS[tipo]);
	const usaImagem = JSON.stringify(tpl).includes("{imagem}");
	const arquivos = [];
	if (usaImagem && parte.card?.ativo !== false && DEFS[tipo].imagem) {
		const buffer = await gerarCard(parte.card, tipo, vars).catch((e) => {
			console.error("[BOAS-VINDAS] Erro no card:", e.message);
			return null;
		});
		if (buffer) arquivos.push(new AttachmentBuilder(buffer, { name: "imagem.png" }));
	}
	if (!arquivos.length) vars.imagem = "";
	return V2.payload(tpl, vars, {}, { arquivos });
}

async function aoEntrar(client, member) {
	if (member.guild.id !== process.env.ID_SERVIDOR) return;
	const cfg = await obterConfig(member.guild.id);
	if (!cfg || (cfg.ignorar_bots !== false && member.user.bot)) return;
	if (!cfg.entrada?.ativo && !cfg.dm?.ativo) return;
	await new Promise((r) => setTimeout(r, 2500));
	const ainda = await member.guild.members.fetch({ user: member.id, force: true }).catch(() => null);
	if (!ainda) return;

	if (cfg.entrada?.ativo && cfg.entrada.canal) {
		const canal = member.guild.channels.cache.get(cfg.entrada.canal);
		if (canal?.isTextBased()) {
			const msg = await canal.send(await montar("entrada", cfg, ainda)).catch((e) => console.error("[BOAS-VINDAS] Envio:", e.message));
			const seg = Number(cfg.entrada.apagar_apos) || 0;
			if (msg && seg > 0) setTimeout(() => msg.delete().catch(() => {}), seg * 1000).unref?.();
		}
	}
	if (cfg.dm?.ativo) await ainda.send(await montar("dm", cfg, ainda)).catch(() => {});
	boasvindas.updateOne({ guildID: member.guild.id }, { $inc: { "estatisticas.entradas": 1 } }).catch(() => {});
}

async function aoSair(client, member) {
	if (member.guild.id !== process.env.ID_SERVIDOR) return;
	const cfg = await obterConfig(member.guild.id);
	if (!cfg?.saida?.ativo || !cfg.saida.canal) return;
	if (cfg.ignorar_bots !== false && member.user?.bot) return;
	const canal = member.guild.channels.cache.get(cfg.saida.canal);
	if (!canal?.isTextBased()) return;
	await canal.send(await montar("saida", cfg, member, member.user)).catch((e) => console.error("[BOAS-VINDAS] Saída:", e.message));
	boasvindas.updateOne({ guildID: member.guild.id }, { $inc: { "estatisticas.saidas": 1 } }).catch(() => {});
}

let iniciado = false;
module.exports = {
	name: Events.ClientReady,
	once: true,
	DEFS,
	montar,
	gerarCard,
	varsDe,
	async execute(client) {
		if (iniciado) return;
		iniciado = true;
		client.on(Events.GuildMemberAdd, (m) => aoEntrar(client, m).catch((e) => console.error("[BOAS-VINDAS]", e)));
		client.on(Events.GuildMemberRemove, (m) => aoSair(client, m).catch((e) => console.error("[BOAS-VINDAS]", e)));
	},
};
