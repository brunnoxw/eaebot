const router = require("express").Router();
const { marcarAcaoBot } = require("../../utils/antinuke");
const client = require("../../index");
const Vip = require("../../database/models/vips");
const UserVip = require("../../database/models/uservip");
const { concederVip, renovarVip, encerrarVip } = require("../../utils/vip");
const { buscarUsuarios } = require("../../utils/buscarUsuarios");
router.get("/api/vips/config", forceAuth, async (req, res) => {
	try {
		const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) {
			return res.status(404).json({
				success: false,
				error: "Servidor não encontrado.",
			});
		}
		let vipConfig = await Vip.findOne({ guildID: process.env.ID_SERVIDOR });
		if (!vipConfig) {
			vipConfig = new Vip({
				guildID: process.env.ID_SERVIDOR,
				configuracoes: {
					ativo: false,
					canalLogs: "",
					notificarExpiracao: true,
					diasAvisoExpiracao: 3,
					removerCargoExpirado: true,
					cargosAutorizados: [],
				},
				iconesCargoCustomizados: [],
				tiposVip: [],
				usuariosVip: [],
			});
			await vipConfig.save();
		}
		res.json({
			success: true,
			data: vipConfig.configuracoes,
		});
	} catch (error) {
		console.error("Erro ao buscar configurações de VIP:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});
router.post("/api/vips/config", forceAuth, async (req, res) => {
	try {
		const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) {
			return res.status(404).json({
				success: false,
				error: "Servidor não encontrado.",
			});
		}
		const { configuracoes } = req.body;
		if (!configuracoes || typeof configuracoes !== "object") {
			return res.status(400).json({
				success: false,
				error: "Dados de configuração inválidos.",
			});
		}
		let vipConfig = await Vip.findOne({ guildID: process.env.ID_SERVIDOR });
		if (!vipConfig) {
			vipConfig = new Vip({ guildID: process.env.ID_SERVIDOR });
		}
		vipConfig.configuracoes = {
			...vipConfig.configuracoes,
			...configuracoes,
		};
		await vipConfig.save();
		res.json({
			success: true,
			message: "Configurações de VIP salvas com sucesso!",
			data: vipConfig.configuracoes,
		});
	} catch (error) {
		console.error("Erro ao salvar configurações de VIP:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});
router.get("/api/vips/icones-cargos", forceAuth, async (req, res) => {
	try {
		const vipConfig = await Vip.findOne({ guildID: process.env.ID_SERVIDOR });
		const icones = vipConfig?.iconesCargoCustomizados || [];
		res.json({
			success: true,
			icones: icones,
		});
	} catch (error) {
		console.error("Erro ao buscar ícones de cargos:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});
router.post("/api/vips/icones-cargos", forceAuth, async (req, res) => {
	try {
		const { icones } = req.body;
		if (!Array.isArray(icones)) {
			return res.status(400).json({
				success: false,
				error: "Dados de ícones inválidos.",
			});
		}
		let vipConfig = await Vip.findOne({ guildID: process.env.ID_SERVIDOR });
		if (!vipConfig) {
			vipConfig = new Vip({ guildID: process.env.ID_SERVIDOR });
		}
		vipConfig.iconesCargoCustomizados = icones;
		await vipConfig.save();
		res.json({
			success: true,
			mensagem: "Ícones de cargos salvos com sucesso!",
			icones: vipConfig.iconesCargoCustomizados,
		});
	} catch (error) {
		console.error("Erro ao salvar ícones de cargos:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});
router.get("/api/vips/cargos-com-icones", forceAuth, async (req, res) => {
	try {
		const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) {
			return res.status(404).json({
				success: false,
				error: "Servidor não encontrado.",
			});
		}
		const vipConfig = await Vip.findOne({ guildID: process.env.ID_SERVIDOR });
		const iconesCustomizados = vipConfig?.iconesCargoCustomizados || [];
		const roles = server.roles.cache.map((role) => {
			const iconeCustomizado = iconesCustomizados.find(
				(icone) => icone.cargoID === role.id
			);
			return {
				id: role.id,
				nome: role.name,
				cor: role.color,
				hexColor: role.hexColor,
				position: role.position,
				managed: role.managed,
				mentionable: role.mentionable,
				hoist: role.hoist,
				iconURL: role.iconURL(),
				unicodeEmoji: role.unicodeEmoji,
				iconeCustomizado: iconeCustomizado
					? {
							icone: iconeCustomizado.icone,
							posicao: iconeCustomizado.posicao,
						}
					: null,
			};
		});
		res.json({
			success: true,
			cargos: roles,
		});
	} catch (error) {
		console.error("Erro ao buscar cargos com ícones:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});
router.get("/api/vips/tipos", forceAuth, async (req, res) => {
	try {
		const vipConfig = await Vip.findOne({ guildID: process.env.ID_SERVIDOR });
		const tipos = vipConfig?.tiposVip || [];
		res.json({
			success: true,
			data: tipos,
		});
	} catch (error) {
		console.error("Erro ao buscar tipos de VIP:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});
router.post("/api/vips/tipos", forceAuth, async (req, res) => {
	try {
		const { tipoVip, editando } = req.body;
		if (!tipoVip || typeof tipoVip !== "object") {
			return res.status(400).json({
				success: false,
				error: "Dados do tipo VIP inválidos.",
			});
		}
		if (!tipoVip.nome || !tipoVip.categoria || !tipoVip.diasPadrao) {
			return res.status(400).json({
				success: false,
				error: "Nome, categoria e dias padrão são obrigatórios.",
			});
		}
		let vipConfig = await Vip.findOne({ guildID: process.env.ID_SERVIDOR });
		if (!vipConfig) {
			vipConfig = new Vip({ guildID: process.env.ID_SERVIDOR });
		}
		if (editando && tipoVip._id) {
			const index = vipConfig.tiposVip.findIndex(
				(tipo) => tipo._id.toString() === tipoVip._id
			);
			if (index !== -1) {
				vipConfig.tiposVip[index] = {
					...vipConfig.tiposVip[index],
					...tipoVip,
				};
			} else {
				return res.status(404).json({
					success: false,
					error: "Tipo de VIP não encontrado.",
				});
			}
		} else {
			vipConfig.tiposVip.push({
				nome: tipoVip.nome,
				categoria: tipoVip.categoria,
				cargoSeparador: tipoVip.cargoSeparador || "",
				atribuirCargo: tipoVip.atribuirCargo || false,
				cargoVip: tipoVip.cargoVip || "",
				diasPadrao: Number(tipoVip.diasPadrao),
				status: tipoVip.status || "Ativo",
				icone: tipoVip.icone || "",
				cor: tipoVip.cor || "",
				ordem: vipConfig.tiposVip.length,
			});
		}
		await vipConfig.save();
		res.json({
			success: true,
			message: editando
				? "Tipo de VIP atualizado com sucesso!"
				: "Tipo de VIP criado com sucesso!",
			data: vipConfig.tiposVip,
		});
	} catch (error) {
		console.error("Erro ao salvar tipo de VIP:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});
router.delete("/api/vips/tipos/:id", forceAuth, async (req, res) => {
	try {
		const { id } = req.params;
		let vipConfig = await Vip.findOne({ guildID: process.env.ID_SERVIDOR });
		if (!vipConfig) {
			return res.status(404).json({
				success: false,
				error: "Configuração de VIP não encontrada.",
			});
		}
		const index = vipConfig.tiposVip.findIndex(
			(tipo) => tipo._id.toString() === id
		);
		if (index === -1) {
			return res.status(404).json({
				success: false,
				error: "Tipo de VIP não encontrado.",
			});
		}
		const usuariosComEsteVip = vipConfig.usuariosVip.filter(
			(usuario) =>
				usuario.tipoVip === vipConfig.tiposVip[index].nome && usuario.ativo
		);
		if (usuariosComEsteVip.length > 0) {
			return res.status(400).json({
				success: false,
				error: `Não é possível remover este tipo de VIP. Há ${usuariosComEsteVip.length} usuário(s) ativo(s) usando este VIP.`,
			});
		}
		vipConfig.tiposVip.splice(index, 1);
		await vipConfig.save();
		res.json({
			success: true,
			message: "Tipo de VIP removido com sucesso!",
			data: vipConfig.tiposVip,
		});
	} catch (error) {
		console.error("Erro ao remover tipo de VIP:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});
const CAMPOS_TIPO = ["nome", "categoria", "cargoSeparador", "atribuirCargo", "cargoVip", "diasPadrao", "status", "icone", "cor", "ordem"];
router.put("/api/vips/tipos/:id", forceAuth, async (req, res) => {
	try {
		const vipConfig = await Vip.findOne({ guildID: process.env.ID_SERVIDOR });
		const tipo = vipConfig?.tiposVip.find((x) => String(x._id) === req.params.id);
		if (!tipo) return res.status(404).json({ success: false, error: "Tipo de VIP não encontrado." });
		const dados = req.body?.tipoVip || req.body || {};
		const nomeAntigo = tipo.nome;
		for (const campo of CAMPOS_TIPO) {
			if (dados[campo] === undefined) continue;
			if (campo === "status" && !["Ativo", "Inativo"].includes(dados.status)) continue;
			if (campo === "diasPadrao") tipo.diasPadrao = Math.max(1, Math.min(3650, Number(dados.diasPadrao) || tipo.diasPadrao));
			else if (campo === "atribuirCargo") tipo.atribuirCargo = !!dados.atribuirCargo;
			else if (campo === "ordem") tipo.ordem = Number(dados.ordem) || 0;
			else tipo[campo] = String(dados[campo]).slice(0, 100);
		}
		if (!tipo.nome?.trim()) return res.status(400).json({ success: false, error: "O nome não pode ficar vazio." });
		await vipConfig.save();
		if (tipo.nome !== nomeAntigo) {
			await UserVip.updateMany({ guildID: process.env.ID_SERVIDOR, tipoVip: nomeAntigo }, { $set: { tipoVip: tipo.nome } });
		}
		res.json({ success: true, message: "Tipo de VIP atualizado!", data: vipConfig.tiposVip });
	} catch (error) {
		console.error("Erro ao editar tipo de VIP:", error);
		res.status(500).json({ success: false, error: "Erro interno do servidor." });
	}
});
router.patch("/api/vips/tipos/:id/toggle", forceAuth, async (req, res) => {
	try {
		const { id } = req.params;
		let vipConfig = await Vip.findOne({ guildID: process.env.ID_SERVIDOR });
		if (!vipConfig) {
			return res.status(404).json({
				success: false,
				error: "Configuração de VIP não encontrada.",
			});
		}
		const tipo = vipConfig.tiposVip.find((tipo) => tipo._id.toString() === id);
		if (!tipo) {
			return res.status(404).json({
				success: false,
				error: "Tipo de VIP não encontrado.",
			});
		}
		tipo.status = tipo.status === "Ativo" ? "Inativo" : "Ativo";
		await vipConfig.save();
		res.json({
			success: true,
			message: `Tipo de VIP ${tipo.status === "Ativo" ? "ativado" : "desativado"} com sucesso!`,
			data: vipConfig.tiposVip,
		});
	} catch (error) {
		console.error("Erro ao alterar status do tipo de VIP:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});
router.get("/api/vips/usuarios", forceAuth, async (req, res) => {
	try {
		const server = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) return res.status(404).json({ success: false, error: "Servidor não encontrado." });
		const historico = req.query.historico === "1";
		const filtro = { guildID: server.id, ...(historico ? {} : { ativo: true }) };
		const vips = await UserVip.find(filtro).sort({ ativo: -1, dataFim: 1 }).limit(500).lean();
		const data = await Promise.all(
			vips.map(async (v) => {
				const membro = server.members.cache.get(v.userID) || (await server.members.fetch(v.userID).catch(() => null));
				return {
					...v,
					username: membro?.user.username || v.username || v.userID,
					avatar: membro?.displayAvatarURL({ size: 64, extension: "png" }) || v.avatar || "https://cdn.discordapp.com/embed/avatars/0.png",
					noServidor: !!membro,
					renovacoes: v.renovacoes || 0,
				};
			})
		);
		res.json({ success: true, data });
	} catch (error) {
		console.error("Erro ao buscar usuários VIP:", error);
		res.status(500).json({ success: false, error: "Erro interno do servidor." });
	}
});

router.get("/api/vips/buscar", forceAuth, async (req, res) => {
	try {
		const server = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) return res.status(404).json({ success: false, error: "Servidor não encontrado." });
		res.json({ success: true, usuarios: await buscarUsuarios(client, server, req.query.q) });
	} catch (error) {
		res.status(500).json({ success: false, error: "Erro ao buscar usuários." });
	}
});

router.post("/api/vips/usuarios/:userID/renovar", forceAuth, async (req, res) => {
	try {
		const server = client.guilds.cache.get(process.env.ID_SERVIDOR);
		const vip = await UserVip.findOne({ guildID: process.env.ID_SERVIDOR, userID: req.params.userID, ativo: true });
		if (!server || !vip) return res.status(404).json({ success: false, error: "VIP ativo não encontrado." });
		await renovarVip(server, vip, req.body?.dias, req.user?.id);
		res.json({ success: true, mensagem: "VIP renovado!", usuario: vip });
	} catch (error) {
		console.error("Erro ao renovar VIP:", error);
		res.status(500).json({ success: false, error: error.message || "Erro interno do servidor." });
	}
});router.post("/api/vips/usuarios", forceAuth, async (req, res) => {
	try {
		const { userID, tipoVip, dias } = req.body || {};
		if (!/^\d{17,20}$/.test(String(userID || "")) || !tipoVip) {
			return res.status(400).json({ success: false, error: "Usuário e tipo de VIP são obrigatórios." });
		}
		const server = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) return res.status(404).json({ success: false, error: "Servidor não encontrado." });
		const usuario = await concederVip(server, { userId: userID, tipoRef: tipoVip, dias, porId: req.user?.id });
		res.json({ success: true, mensagem: "Usuário VIP adicionado com sucesso!", usuario });
	} catch (error) {
		console.error("Erro ao adicionar usuário VIP:", error);
		res.status(400).json({ success: false, error: error.message || "Erro ao adicionar VIP." });
	}
});router.delete("/api/vips/usuarios/:userID", forceAuth, async (req, res) => {
	try {
		const server = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) return res.status(404).json({ success: false, error: "Servidor não encontrado." });
		const vip = await UserVip.findOne({ userID: req.params.userID, guildID: server.id, ativo: true });
		if (!vip) return res.status(404).json({ success: false, error: "Usuário VIP não encontrado." });
		await encerrarVip(server, vip, { motivo: req.body?.motivo || "Removido pela administração", porId: req.user?.id || "" });
		res.json({ success: true, mensagem: "Usuário VIP removido com sucesso!" });
	} catch (error) {
		console.error("Erro ao remover usuário VIP:", error);
		res.status(500).json({ success: false, error: "Erro interno do servidor." });
	}
});router.post("/api/vips/usuarios/:userID/call", forceAuth, async (req, res) => {
	try {
		const { userID } = req.params;
		const server = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) {
			return res.status(404).json({
				success: false,
				error: "Servidor não encontrado.",
			});
		}
		const userVip = await UserVip.findOne({
			userID: userID,
			guildID: process.env.ID_SERVIDOR,
			ativo: true,
		});
		if (!userVip) {
			return res.status(404).json({
				success: false,
				error: "Usuário VIP não encontrado.",
			});
		}
		if (userVip.call && userVip.call.id) {
			return res.status(400).json({
				success: false,
				error: "Usuário já possui uma call VIP.",
			});
		}
		const vipConfig = await Vip.findOne({ guildID: process.env.ID_SERVIDOR });
		const tipoVip = vipConfig.tiposVip.find((t) => t.nome === userVip.tipoVip);
		if (!tipoVip || !tipoVip.categoria) {
			return res.status(400).json({
				success: false,
				error: "Categoria VIP não configurada.",
			});
		}
		const member = await server.members.fetch(userID);
		const { ChannelType, PermissionsBitField } = require("discord.js");
		const canal = await server.channels.create({
			name: `💎 VIP | ${member.user.username}`,
			type: ChannelType.GuildVoice,
			parent: tipoVip.categoria,
			permissionOverwrites: [
				{
					id: server.id,
					deny: [PermissionsBitField.Flags.ViewChannel],
				},
				{
					id: userID,
					allow: [
						PermissionsBitField.Flags.ViewChannel,
						PermissionsBitField.Flags.Connect,
						PermissionsBitField.Flags.Speak,
						PermissionsBitField.Flags.Stream,
						PermissionsBitField.Flags.MoveMembers,
						PermissionsBitField.Flags.MuteMembers,
						PermissionsBitField.Flags.DeafenMembers,
					],
				},
			],
			userLimit: 10,
		});
		userVip.call = {
			id: canal.id,
			nome: canal.name,
		};
		await userVip.save();
		res.json({
			success: true,
			mensagem: "Call VIP criada com sucesso!",
			call: userVip.call,
		});
	} catch (error) {
		console.error("Erro ao criar call VIP:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});
router.post("/api/vips/usuarios/:userID/role", forceAuth, async (req, res) => {
	try {
		const { userID } = req.params;
		const server = client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) {
			return res.status(404).json({
				success: false,
				error: "Servidor não encontrado.",
			});
		}
		const userVip = await UserVip.findOne({
			userID: userID,
			guildID: process.env.ID_SERVIDOR,
			ativo: true,
		});
		if (!userVip) {
			return res.status(404).json({
				success: false,
				error: "Usuário VIP não encontrado.",
			});
		}
		if (userVip.cargo && userVip.cargo.id) {
			return res.status(400).json({
				success: false,
				error: "Usuário já possui um cargo VIP.",
			});
		}
		const vipConfig = await Vip.findOne({ guildID: process.env.ID_SERVIDOR });
		const tipoVip = vipConfig.tiposVip.find((t) => t.nome === userVip.tipoVip);
		if (!tipoVip) {
			return res.status(400).json({
				success: false,
				error: "Tipo VIP não encontrado.",
			});
		}
		const member = await server.members.fetch(userID);
		const cargo = await server.roles.create({
			name: `💎 ${member.user.username}`,
			color: tipoVip.cor || "#FFD700",
			hoist: true,
			mentionable: false,
			reason: `Cargo VIP criado para ${member.user.tag}`,
		});
		await member.roles.add(cargo);
		if (tipoVip.cargoSeparador) {
			try {
				const separadorRole = server.roles.cache.get(tipoVip.cargoSeparador);
				if (separadorRole) {
					await cargo.setPosition(separadorRole.position - 1);
				}
			} catch (error) {
				console.error("Erro ao posicionar cargo:", error);
			}
		}
		userVip.cargo = {
			id: cargo.id,
			nome: cargo.name,
			emoji: "💎",
		};
		await userVip.save();
		res.json({
			success: true,
			mensagem: "Cargo VIP criado com sucesso!",
			cargo: userVip.cargo,
		});
	} catch (error) {
		console.error("Erro ao criar cargo VIP:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});
router.delete(
	"/api/vips/usuarios/:userID/call",
	forceAuth,
	async (req, res) => {
		try {
			const { userID } = req.params;
			const server = client.guilds.cache.get(process.env.ID_SERVIDOR);
			if (!server) {
				return res.status(404).json({
					success: false,
					error: "Servidor não encontrado.",
				});
			}
			const userVip = await UserVip.findOne({
				userID: userID,
				guildID: process.env.ID_SERVIDOR,
				ativo: true,
			});
			if (!userVip || !userVip.call || !userVip.call.id) {
				return res.status(404).json({
					success: false,
					error: "Call VIP não encontrada.",
				});
			}
			const canal = server.channels.cache.get(userVip.call.id);
			if (canal) {
				marcarAcaoBot(canal.id);
				await canal.delete("Call VIP removida");
			}
			userVip.call = {
				id: null,
				nome: null,
			};
			await userVip.save();
			res.json({
				success: true,
				mensagem: "Call VIP deletada com sucesso!",
			});
		} catch (error) {
			console.error("Erro ao deletar call VIP:", error);
			res.status(500).json({
				success: false,
				error: "Erro interno do servidor.",
			});
		}
	}
);
router.delete(
	"/api/vips/usuarios/:userID/role",
	forceAuth,
	async (req, res) => {
		try {
			const { userID } = req.params;
			const server = client.guilds.cache.get(process.env.ID_SERVIDOR);
			if (!server) {
				return res.status(404).json({
					success: false,
					error: "Servidor não encontrado.",
				});
			}
			const userVip = await UserVip.findOne({
				userID: userID,
				guildID: process.env.ID_SERVIDOR,
				ativo: true,
			});
			if (!userVip || !userVip.cargo || !userVip.cargo.id) {
				return res.status(404).json({
					success: false,
					error: "Cargo VIP não encontrado.",
				});
			}
			const cargo = server.roles.cache.get(userVip.cargo.id);
			if (cargo) {
				marcarAcaoBot(cargo.id);
				await cargo.delete("Cargo VIP removido");
			}
			userVip.cargo = {
				id: null,
				nome: null,
				emoji: null,
			};
			await userVip.save();
			res.json({
				success: true,
				mensagem: "Cargo VIP deletado com sucesso!",
			});
		} catch (error) {
			console.error("Erro ao deletar cargo VIP:", error);
			res.status(500).json({
				success: false,
				error: "Erro interno do servidor.",
			});
		}
	}
);
module.exports = router;
