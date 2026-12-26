const { fuso } = require("../../utils/configBot");
const router = require("express").Router();
const client = require("../../index");
require("../../utils/functions");

router.get("/api/user/perfil", forceAuth, async (req, res) => {
	try {
		const id = req.user.id;
		const guild = client.guilds.cache.get(process.env.ID_SERVIDOR);
		const [user, membro] = await Promise.all([
			client.users.fetch(id, { force: true }).catch(() => null),
			guild ? guild.members.fetch(id).catch(() => null) : null,
		]);
		const { CATALOGO } = require("../rbac/catalogo");
		const rbac = req.rbac || { dono: false, permissoes: [] };
		const painel = CATALOGO.filter((p) => rbac.dono || rbac.permissoes.includes(p.key));
		const { movchatcontagem } = require("../../database/models/movchat");
		const { tempocall } = require("../../database/models/tempocall");
		const { tickets } = require("../../database/models/tickets");
		const UserVip = require("../../database/models/uservip");
		const mes = new Date().toLocaleDateString("en-CA", { timeZone: fuso() }).slice(0, 7);
		const gid = process.env.ID_SERVIDOR;
		const [msgTotal, msgMes, call, ticketsAbertos, ticketsTotal, atendidos, vip] = await Promise.all([
			movchatcontagem.findOne({ guildID: gid, userID: id, periodo: "total" }).lean(),
			movchatcontagem.findOne({ guildID: gid, userID: id, periodo: mes }).lean(),
			tempocall.findOne({ guildID: gid, userID: id }).lean(),
			tickets.countDocuments({ guildID: gid, userID: id, status: "aberto" }),
			tickets.countDocuments({ guildID: gid, userID: id }),
			tickets.countDocuments({ guildID: gid, assumidoPor: id }),
			UserVip.findOne({ guildID: gid, userID: id, ativo: true }).lean(),
		]);
		res.json({
			sucesso: true,
			usuario: {
				id,
				nome: user?.globalName || user?.username || req.user.nome,
				username: user?.username || req.user.nome,
				avatar: user?.displayAvatarURL({ size: 256, extension: "png" }) || req.user.foto,
				banner: user?.bannerURL({ size: 1024, extension: "png" }) || null,
				cor_banner: user?.hexAccentColor || null,
				criado: user?.createdAt || null,
			},
			membro: membro
				? {
						apelido: membro.nickname,
						entrou: membro.joinedAt,
						impulsionando: membro.premiumSince,
						cargos: membro.roles.cache
							.filter((r) => r.id !== guild.id)
							.sort((a, b) => b.position - a.position)
							.map((r) => ({ id: r.id, nome: r.name, cor: r.hexColor })),
					}
				: null,
			servidor: guild ? { nome: guild.name, icone: guild.iconURL({ size: 128, extension: "png" }) } : null,
			acesso: {
				dono: !!rbac.dono,
				total: painel.length,
				perigosas: painel.filter((p) => p.perigosa).length,
				permissoes: painel.map((p) => ({ key: p.key, label: p.label, categoria: p.categoria, perigosa: !!p.perigosa })),
			},
			atividade: {
				mensagens_total: msgTotal?.pontos || 0,
				mensagens_mes: msgMes?.pontos || 0,
				tempo_call_ms: call?.tempo_total_call || 0,
				tickets_abertos: ticketsAbertos,
				tickets_total: ticketsTotal,
				tickets_atendidos: atendidos,
				vip: vip ? { tipo: vip.tipoVip, ate: vip.dataFim } : null,
			},
		});
	} catch (erro) {
		console.error("[PERFIL] Erro:", erro);
		res.status(500).json({ sucesso: false, erro: erro.message });
	}
});
router.get("/api/user/profile", forceAuth, (req, res) => {
	const u = req.user || req.session?.user || {};
	res.json({
		success: true,
		user: {
			id: u.id,
			name: u.global_name || u.nome,
			username: u.nome,
			avatar: u.foto,
			joinedAt: new Date().toISOString(),
			serversCount: 0,
			commandsUsed: 0,
		},
	});
});
router.get("/api/user/search/:userId", forceAuth, async (req, res) => {
	try {
		const { userId } = req.params;
		const userExists = userId.match(/^\d{17,19}$/);
		if (!userExists) {
			return res.json({
				success: false,
				message: "ID de usuário inválido",
			});
		}
		const user = await client.users.fetch(userId);
		if (!user) {
			return res.json({
				success: false,
				message: "Usuário não encontrado",
			});
		}
		const userData = {
			id: user.id,
			username: user.username,
			global_name: user.globalName || user.displayName,
			avatar: user.displayAvatarURL({ dynamic: true, size: 256 }),
			exists: true,
		};
		res.json({
			success: true,
			user: userData,
		});
	} catch (error) {
		console.error("Erro ao buscar usuário:", error);
		res.json({
			success: false,
			message: "Usuário não encontrado ou erro interno",
		});
	}
});
router.get("/api/server/roles", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		if (!serverId) {
			return res.json({
				sucesso: false,
				success: false,
				erro: "ID do servidor não configurado",
				message: "ID do servidor não configurado",
			});
		}
		const guild = await client.guilds.fetch(serverId);
		if (!guild) {
			return res.json({
				sucesso: false,
				success: false,
				erro: "Servidor não encontrado",
				message: "Servidor não encontrado",
			});
		}
		const roles = await guild.roles.fetch();
		const botMember = await guild.members.fetch(client.user.id);
		const botHighestRole = botMember.roles.highest;
		const rolesData = roles
			.filter((role) => {
				if (role.name === "@everyone") return false;
				if (role.managed) return false;
				return true;
			})
			.map((role) => ({
				id: role.id,
				name: role.name,
				nome: role.name,
				color: role.hexColor,
				hexColor: role.hexColor,
				position: role.position,
				icon: role.icon ? role.iconURL({ dynamic: true, size: 256 }) : null,
				unicode_emoji: role.unicodeEmoji || null,
				managed: role.managed,
				mentionable: role.mentionable,
				hoist: role.hoist,
				configurable: role.position < botHighestRole.position,
			}))
			.sort((a, b) => b.position - a.position);
		res.json({
			sucesso: true,
			success: true,
			cargos: rolesData,
			roles: rolesData,
			debug: {
				totalRoles: roles.size,
				filteredRoles: rolesData.length,
				botHighestRolePosition: botHighestRole.position,
				botHighestRoleName: botHighestRole.name,
			},
		});
	} catch (error) {
		console.error("Erro ao buscar cargos:", error);
		res.status(500).json({
			sucesso: false,
			success: false,
			erro: "Erro ao buscar cargos do servidor",
			message: "Erro ao buscar cargos do servidor",
		});
	}
});
module.exports = router;
