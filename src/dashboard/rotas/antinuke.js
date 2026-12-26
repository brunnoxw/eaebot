const router = require("express").Router();
const client = require("../../index");
const { PermissionFlagsBits } = require("discord.js");
const Servidor = require("../../database/models/servidor");
const {
	antinukeconfig,
	ACOES_ANTINUKE,
	PUNICOES_ANTINUKE,
} = require("../../database/models/antinukeconfig");
const { invalidarConfigAntiNuke } = require("../../utils/antinuke");
const { buscarUsuarios, infoDosIds, infoUsuario, ehId } = require("../../utils/buscarUsuarios");
const { estadoAntiNuke } = require("../../eventos/eventosAntiNuke");
const { recriacaoconfig } = require("../../database/models/recriacaoconfig");

const MAX_WHITELIST = 100;
const CHAVES_LOG = [
	"cargo_restaurado",
	"cargo_revertido",
	"canal_restaurado",
	"canal_revertido",
	"criacao_bloqueada",
	"punicao_aplicada",
];

const guildAtual = () => client.guilds.cache.get(process.env.ID_SERVIDOR);
const obterDoc = async (guildID) =>
	(await antinukeconfig.findOne({ guildID })) || antinukeconfig.create({ guildID });

function serializarConfig(doc) {
	const protecoes = {};
	for (const acao of ACOES_ANTINUKE) protecoes[acao] = !!doc.protecoes?.[acao];
	const entradas = (lista) => (lista || []).map((e) => ({ id: e.id, acoes: [...(e.acoes || [])] }));
	return {
		ativo: !!doc.ativo,
		protecoes,
		whitelist: {
			usuarios: entradas(doc.whitelist?.usuarios),
			cargos: entradas(doc.whitelist?.cargos),
		},
		punicao: {
			tipo: doc.punicao?.tipo || "remover_cargos",
			castigo_minutos: doc.punicao?.castigo_minutos ?? 60,
		},
	};
}

function diagnostico(guild) {
	const me = guild.members.me;
	const tem = (flag) => !!me?.permissions.has(flag);
	const topo = me?.roles.highest.position ?? 0;
	const acimaDoBot = guild.roles.cache.filter(
		(r) => r.id !== guild.id && !r.managed && r.position >= topo
	).size;
	return {
		administrador: tem(PermissionFlagsBits.Administrator),
		permissoes: {
			ver_auditoria: tem(PermissionFlagsBits.ViewAuditLog),
			gerenciar_cargos: tem(PermissionFlagsBits.ManageRoles),
			gerenciar_canais: tem(PermissionFlagsBits.ManageChannels),
			banir: tem(PermissionFlagsBits.BanMembers),
			expulsar: tem(PermissionFlagsBits.KickMembers),
			castigar: tem(PermissionFlagsBits.ModerateMembers),
			gerenciar_expressoes: tem(PermissionFlagsBits.ManageGuildExpressions),
		},
		cargo_do_bot: me?.roles.highest ? { id: me.roles.highest.id, nome: me.roles.highest.name } : null,
		cargos_acima_do_bot: acimaDoBot,
	};
}

async function montarResposta(guild, doc) {
	const config = serializarConfig(doc);
	const cargos = guild.roles.cache
		.filter((r) => r.id !== guild.id && !r.managed)
		.sort((a, b) => b.position - a.position)
		.map((r) => ({ id: r.id, nome: r.name, cor: r.hexColor, membros: r.members.size }));
	const usuarios = await infoDosIds(
		client,
		guild,
		config.whitelist.usuarios.map((u) => u.id)
	);
	const dono = await guild.fetchOwner().catch(() => null);
	const servidor = await Servidor.findOne({ guildID: guild.id }).lean();
	const logs = servidor?.protecao?.logs_servidor?.protecao || {};
	const recriacao = await recriacaoconfig.findOne({ guildID: guild.id }).lean();
	return {
		sucesso: true,
		config,
		cargos,
		usuarios,
		isentos_fixos: [
			...(dono ? [{ ...infoUsuario(dono.user, dono), motivo: "Dono do servidor" }] : []),
			{ ...infoUsuario(client.user, guild.members.me), motivo: "O próprio bot" },
		],
		logs_ativos: CHAVES_LOG.filter((k) => logs[k]?.ativo && logs[k]?.channelID).length,
		logs_total: CHAVES_LOG.length,
		diagnostico: diagnostico(guild),
		recriacao: {
			ativo: !!recriacao?.ativo,
			cargos: !!recriacao?.ativo && recriacao.recriar?.cargos !== false,
			canais: !!recriacao?.ativo && recriacao.recriar?.canais !== false,
			categorias: !!recriacao?.ativo && recriacao.recriar?.categorias !== false,
		},
		estado: estadoAntiNuke(),
	};
}

function limparEntradas(lista, existe) {
	const vistos = new Set();
	const saida = [];
	for (const item of Array.isArray(lista) ? lista : []) {
		if (!item || !ehId(item.id) || vistos.has(item.id) || !existe(item.id)) continue;
		vistos.add(item.id);
		const acoes = [...new Set((Array.isArray(item.acoes) ? item.acoes : []).filter((a) => ACOES_ANTINUKE.includes(a)))];
		saida.push({ id: item.id, acoes });
		if (saida.length >= MAX_WHITELIST) break;
	}
	return saida;
}

router.get("/api/antinuke/config", forceAuth, async (req, res) => {
	try {
		const guild = guildAtual();
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		res.json(await montarResposta(guild, await obterDoc(guild.id)));
	} catch (erro) {
		console.error("[ANTI-NUKE] Erro ao buscar config:", erro);
		res.status(500).json({ sucesso: false, erro: "Erro interno do servidor" });
	}
});

router.get("/api/antinuke/usuarios", forceAuth, async (req, res) => {
	try {
		const guild = guildAtual();
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		res.json({ sucesso: true, usuarios: await buscarUsuarios(client, guild, req.query.q) });
	} catch (erro) {
		console.error("[ANTI-NUKE] Erro ao buscar usuários:", erro);
		res.status(500).json({ sucesso: false, erro: "Erro ao buscar usuários" });
	}
});

router.put("/api/antinuke/config", forceAuth, async (req, res) => {
	try {
		const guild = guildAtual();
		if (!guild) return res.status(404).json({ sucesso: false, erro: "Servidor não encontrado" });
		const body = req.body || {};
		const doc = await obterDoc(guild.id);

		doc.ativo = !!body.ativo;
		for (const acao of ACOES_ANTINUKE) doc.protecoes[acao] = !!body.protecoes?.[acao];
		doc.whitelist.usuarios = limparEntradas(body.whitelist?.usuarios, () => true);
		doc.whitelist.cargos = limparEntradas(body.whitelist?.cargos, (id) => guild.roles.cache.has(id));
		const tipo = PUNICOES_ANTINUKE.includes(body.punicao?.tipo) ? body.punicao.tipo : "remover_cargos";
		const minutos = Math.round(Number(body.punicao?.castigo_minutos));
		doc.punicao.tipo = tipo;
		doc.punicao.castigo_minutos = Number.isFinite(minutos) ? Math.min(40320, Math.max(1, minutos)) : 60;
		doc.markModified("whitelist");
		await doc.save();
		invalidarConfigAntiNuke(guild.id);
		res.json(await montarResposta(guild, doc));
	} catch (erro) {
		console.error("[ANTI-NUKE] Erro ao salvar config:", erro);
		res.status(500).json({ sucesso: false, erro: "Erro ao salvar configurações" });
	}
});

module.exports = router;
