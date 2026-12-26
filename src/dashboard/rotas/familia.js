const router = require("express").Router();
const { marcarAcaoBot } = require("../../utils/antinuke");
const client = require("../../index");
const FamiliaConfig = require("../../database/models/familiaconfig");
router.get("/api/familia/config", forceAuth, async (req, res) => {
	try {
		const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) {
			return res.status(404).json({
				success: false,
				error: "Servidor não encontrado.",
			});
		}
		let familiaConfig = await FamiliaConfig.obterConfig(
			process.env.ID_SERVIDOR
		);
		const categorias = server.channels.cache
			.filter((channel) => channel.type === 4)
			.map((category) => ({
				id: category.id,
				name: category.name,
			}));
		res.json({
			success: true,
			data: {
				config: familiaConfig,
				categorias: categorias,
			},
		});
	} catch (error) {
		console.error("Erro ao buscar configurações de família:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});
router.post("/api/familia/config", forceAuth, async (req, res) => {
	try {
		const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) {
			return res.status(404).json({
				success: false,
				error: "Servidor não encontrado.",
			});
		}
		const { categoriaCall, limiteCall, corCargo, canalLogs } = req.body;
		if (canalLogs && !server.channels.cache.get(canalLogs)?.isTextBased()) {
			return res.status(400).json({
				success: false,
				error: "O canal de avisos não existe no servidor.",
			});
		}
		if (categoriaCall && !server.channels.cache.get(categoriaCall)) {
			return res.status(400).json({
				success: false,
				error: "Categoria selecionada não existe no servidor.",
			});
		}
		if (
			limiteCall &&
			(isNaN(limiteCall) || limiteCall < 1 || limiteCall > 99)
		) {
			return res.status(400).json({
				success: false,
				error: "Limite deve ser um número entre 1 e 99.",
			});
		}
		if (corCargo && !/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(corCargo)) {
			return res.status(400).json({
				success: false,
				error: "Cor deve estar no formato HEX válido (#FF5733).",
			});
		}
		let familiaConfig = await FamiliaConfig.obterConfig(
			process.env.ID_SERVIDOR
		);
		if (categoriaCall !== undefined)
			familiaConfig.categoriaCall = categoriaCall || null;
		if (limiteCall !== undefined) familiaConfig.limiteCall = limiteCall;
		if (corCargo !== undefined) familiaConfig.corCargo = corCargo;
		if (canalLogs !== undefined) familiaConfig.canalLogs = canalLogs || null;
		await familiaConfig.save();
		res.json({
			success: true,
			message: "Configurações de família salvas com sucesso!",
			data: familiaConfig,
		});
	} catch (error) {
		console.error("Erro ao salvar configurações de família:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});
router.get("/api/familia/dados", forceAuth, async (req, res) => {
	try {
		const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) {
			return res.status(404).json({
				success: false,
				error: "Servidor não encontrado.",
			});
		}
		const Familia = require("../../database/models/familia");
		const familias = await Familia.find({}).lean();
		let totalMembros = 0;
		let totalSubDonos = 0;
		let callsAtivas = 0;

		const todasFamilias = [];

		for (const familia of familias) {
			if (familia.subOwners) {
				totalSubDonos += familia.subOwners.length;
			}
			let callAtiva = false;
			let membrosNaCall = 0;
			if (familia.call?.id) {
				const channel = server.channels.cache.get(familia.call.id);
				if (channel) {
					membrosNaCall = channel.members?.size || 0;
					if (membrosNaCall > 0) {
						callsAtivas++;
						callAtiva = true;
					}
				}
			}
			const donoUser = await server.members
				.fetch(familia.ownerID)
				.catch(() => null);
			const nomeDono = donoUser?.user?.username || "Usuário não encontrado";
			const avatarDono = donoUser?.user?.displayAvatarURL() || null;
			const subDonosData = [];
			if (familia.subOwners && familia.subOwners.length > 0) {
				for (const subOwnerID of familia.subOwners) {
					const subOwnerUser = await server.members
						.fetch(subOwnerID)
						.catch(() => null);
					if (subOwnerUser) {
						subDonosData.push({
							id: subOwnerID,
							username: subOwnerUser.user.username,
							avatar: subOwnerUser.user.displayAvatarURL(),
						});
					}
				}
			}
			let membrosTotal = 0;
			let nomeCargo = null;
			let corCargo = "#5865f2";
			if (familia.cargo?.id) {
				const role = server.roles.cache.get(familia.cargo.id);
				if (role) {
					membrosTotal = role.members.size;
					totalMembros += membrosTotal;
					nomeCargo = role.name;
					corCargo = role.hexColor;
				}
			}

			todasFamilias.push({
				id: familia._id,
				ownerID: familia.ownerID,
				nomeDono,
				avatarDono,
				nomeFamilia: familia.nome || `Família de ${nomeDono}`,
				membrosAtual: membrosTotal,
				membrosNaCall,
				recordCall: familia.recordCall || 0,
				tempoTotalCall: familia.tempoTotalCall || 0,
				recordTempo: familia.recordTempo || 0,
				nomeCargo,
				corCargo,
				temCall: !!familia.call?.id,
				callAtiva,
				subDonos: familia.subOwners?.length || 0,
				subDonosData,
			});
		}

		const rankingPorMembros = todasFamilias
			.filter((f) => f.membrosAtual > 0)
			.sort((a, b) => b.membrosAtual - a.membrosAtual);

		const rankingPorCallAtiva = todasFamilias
			.filter((f) => f.callAtiva && f.membrosNaCall > 0)
			.sort((a, b) => b.membrosNaCall - a.membrosNaCall);

		const rankingPorRecord = todasFamilias
			.filter((f) => f.recordCall > 0)
			.sort((a, b) => b.recordCall - a.recordCall);

		const rankingPorTempoTotal = todasFamilias
			.filter((f) => f.tempoTotalCall > 0)
			.sort((a, b) => b.tempoTotalCall - a.tempoTotalCall);

		const categorias = server.channels.cache
			.filter((channel) => channel.type === 4)
			.map((category) => ({
				id: category.id,
				nome: category.name,
			}));
		const canais = server.channels.cache
			.filter((channel) => channel.type === 0)
			.map((channel) => ({
				id: channel.id,
				nome: channel.name,
				tipo: "texto",
			}));
		res.json({
			success: true,
			data: {
				stats: {
					totalFamilias: familias.length,
					familiasComCall: familias.filter((f) => f.call?.id).length,
					familiasComCargo: familias.filter((f) => f.cargo?.id).length,
					callsAtivas,
					totalMembros,
					totalSubDonos,
				},
				rankings: {
					porMembros: rankingPorMembros,
					porCallAtiva: rankingPorCallAtiva,
					porRecord: rankingPorRecord,
					porTempoTotal: rankingPorTempoTotal,
				},
				servidor: {
					categorias,
					canais,
				},
			},
		});
	} catch (error) {
		console.error("Erro ao buscar dados de família:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});
router.get("/api/familia/gerenciar", forceAuth, async (req, res) => {
	try {
		const Familia = require("../../database/models/familia");
		const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);

		console.log("🔍 [GERENCIAR] Buscando famílias...");

		if (!server) {
			console.log("❌ [GERENCIAR] Servidor não encontrado");
			return res.status(404).json({
				success: false,
				error: "Servidor não encontrado.",
			});
		}

		const familias = await Familia.find({}).sort({ createdAt: 1 });
		console.log(`✅ [GERENCIAR] ${familias.length} famílias encontradas`);

		if (familias.length === 0) {
			console.log("ℹ️ [GERENCIAR] Nenhuma família cadastrada");
			return res.json({
				success: true,
				data: {
					familias: [],
					total: 0,
				},
			});
		}

		const familiasComDetalhes = await Promise.all(
			familias.map(async (familia) => {
				let dono = null;
				try {
					const member = await server.members.fetch(familia.ownerID);
					dono = {
						id: member.id,
						username: member.user.username,
						displayName: member.displayName,
						avatar: member.user.displayAvatarURL({ dynamic: true }),
					};
				} catch (error) {
					dono = {
						id: familia.ownerID,
						username: "Usuário Desconhecido",
						displayName: "Usuário Desconhecido",
						avatar: null,
					};
				}

				const subDonosDetalhes = await Promise.all(
					(familia.subOwners || []).map(async (subOwnerID) => {
						try {
							const member = await server.members.fetch(subOwnerID);
							return {
								id: member.id,
								username: member.user.username,
								avatar: member.user.displayAvatarURL({ dynamic: true }),
							};
						} catch (error) {
							return {
								id: subOwnerID,
								username: "Usuário Desconhecido",
								avatar: null,
							};
						}
					})
				);

				let cargo = null;
				if (familia.cargo?.id) {
					const role = server.roles.cache.get(familia.cargo.id);
					if (role) {
						cargo = {
							id: role.id,
							nome: role.name,
							cor: role.hexColor,
							membros: role.members.size,
						};
					}
				}

				let call = null;
				if (familia.call?.id) {
					const channel = server.channels.cache.get(familia.call.id);
					if (channel) {
						call = {
							id: channel.id,
							nome: channel.name,
							membrosConectados: channel.members?.size || 0,
							limite: familia.call.limite,
						};
					}
				}

				return {
					id: familia._id,
					dono,
					nomeFamilia: familia.nome,
					subDonos: subDonosDetalhes,
					cargo,
					call,
					recordCall: familia.recordCall,
					tempoTotalCall: familia.tempoTotalCall,
					recordTempo: familia.recordTempo,
					createdAt: familia.createdAt,
					updatedAt: familia.updatedAt,
				};
			})
		);

		res.json({
			success: true,
			data: {
				familias: familiasComDetalhes,
				total: familiasComDetalhes.length,
			},
		});

		console.log(
			`✅ [GERENCIAR] Resposta enviada com ${familiasComDetalhes.length} famílias`
		);
	} catch (error) {
		console.error("❌ [GERENCIAR] Erro ao buscar famílias:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});

router.get("/api/familia/ranking", forceAuth, async (req, res) => {
	try {
		const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) {
			return res.status(404).json({
				success: false,
				error: "Servidor não encontrado.",
			});
		}
		const Familia = require("../../database/models/familia");
		const familias = await Familia.find({}).lean();
		const familiasComDados = [];
		for (const familia of familias) {
			const owner = await client.users.fetch(familia.ownerID).catch(() => null);
			let membrosCall = 0;
			let recordCall = familia.recordCall || 0;
			let callAtiva = false;
			let nomeCall = "";
			let membrosCargo = 0;
			let nomeCargo = "";
			let corCargo = "#5865f2";
			if (familia.call?.id) {
				const channel = server.channels.cache.get(familia.call.id);
				if (channel) {
					callAtiva = true;
					nomeCall = channel.name;
					membrosCall = channel.members?.size || 0;
					if (membrosCall > recordCall) {
						recordCall = membrosCall;
						await Familia.updateOne(
							{ _id: familia._id },
							{ $set: { recordCall: recordCall } }
						);
					}
				}
			}
			if (familia.cargo?.id) {
				const role = server.roles.cache.get(familia.cargo.id);
				if (role) {
					membrosCargo = role.members.size;
					nomeCargo = role.name;
					corCargo = role.hexColor;
				}
			}
			familiasComDados.push({
				_id: familia._id,
				ownerID: familia.ownerID,
				ownerName: owner?.username || "Usuário Desconhecido",
				ownerAvatar: owner?.displayAvatarURL() || null,
				nome: familia.nome || owner?.username || "Sem Nome",
				membrosCall,
				recordCall,
				callAtiva,
				nomeCall,
				membrosCargo,
				nomeCargo,
				corCargo,
				subOwners: familia.subOwners || [],
				createdAt: familia.createdAt,
				updatedAt: familia.updatedAt,
			});
		}
		const rankingPorRecord = [...familiasComDados]
			.sort((a, b) => b.recordCall - a.recordCall)
			.slice(0, 20);
		const rankingPorMembrosCall = [...familiasComDados]
			.filter((f) => f.callAtiva)
			.sort((a, b) => b.membrosCall - a.membrosCall)
			.slice(0, 20);
		const rankingPorMembrosCargo = [...familiasComDados]
			.filter((f) => f.membrosCargo > 0)
			.sort((a, b) => b.membrosCargo - a.membrosCargo)
			.slice(0, 20);
		res.json({
			success: true,
			data: {
				todasFamilias: familiasComDados,
				rankingPorRecord,
				rankingPorMembrosCall,
				rankingPorMembrosCargo,
			},
		});
	} catch (error) {
		console.error("Erro ao buscar ranking de família:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});
router.get("/api/familia/:id", forceAuth, async (req, res) => {
	try {
		const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);
		const { id } = req.params;
		if (!server) {
			return res.status(404).json({
				success: false,
				error: "Servidor não encontrado.",
			});
		}
		const Familia = require("../../database/models/familia");
		const familia = await Familia.findOne({ ownerID: id }).lean();
		if (!familia) {
			return res.status(404).json({
				success: false,
				error: "Família não encontrada.",
			});
		}
		const owner = await client.users.fetch(familia.ownerID).catch(() => null);
		let detalhesCall = null;
		let detalhesCargo = null;
		if (familia.call?.id) {
			const channel = server.channels.cache.get(familia.call.id);
			if (channel) {
				detalhesCall = {
					id: channel.id,
					nome: channel.name,
					membrosConectados: channel.members?.size || 0,
					limite: channel.userLimit || 0,
					status: null,
				};
			}
		}
		if (familia.cargo?.id) {
			const role = server.roles.cache.get(familia.cargo.id);
			if (role) {
				const membros = role.members.map((member) => ({
					id: member.id,
					username: member.user.username,
					displayName: member.displayName,
					avatar: member.user.displayAvatarURL(),
					joinedAt: member.joinedAt,
				}));
				detalhesCargo = {
					id: role.id,
					nome: role.name,
					cor: role.hexColor,
					membros: membros.slice(0, 50),
					totalMembros: role.members.size,
				};
			}
		}
		res.json({
			success: true,
			data: {
				...familia,
				ownerName: owner?.username || "Usuário Desconhecido",
				ownerAvatar: owner?.displayAvatarURL() || null,
				detalhesCall,
				detalhesCargo,
			},
		});
	} catch (error) {
		console.error("Erro ao buscar detalhes da família:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});
router.post("/api/familia/enviar-rank", forceAuth, async (req, res) => {
	try {
		const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);
		if (!server) {
			return res.status(404).json({
				success: false,
				error: "Servidor não encontrado.",
			});
		}
		const { canalId } = req.body;
		if (!canalId) {
			return res.status(400).json({
				success: false,
				error: "ID do canal é obrigatório.",
			});
		}
		const canal = server.channels.cache.get(canalId);
		if (!canal) {
			return res.status(404).json({
				success: false,
				error: "Canal não encontrado no servidor.",
			});
		}
		if (canal.type !== 0) {
			return res.status(400).json({
				success: false,
				error: "O canal precisa ser um canal de texto.",
			});
		}

		const rankingEvento = require("../../eventos/eventosRankingFamilia");
		const resultado = await rankingEvento.enviarRanking(client, canalId);
		if (!resultado.sucesso) {
			return res.status(500).json({
				success: false,
				error: resultado.erro || "Erro ao enviar ranking.",
			});
		}

		res.json({
			success: true,
			message: `Ranking enviado com sucesso no canal ${canal.name}! Será atualizado automaticamente a cada 30 segundos.`,
			data: {
				canalId: canal.id,
				canalNome: canal.name,
				messageId: resultado.messageId,
			},
		});
	} catch (error) {
		console.error("Erro ao processar envio de ranking:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});

router.delete("/api/familia/:id", forceAuth, async (req, res) => {
	try {
		const Familia = require("../../database/models/familia");
		const server = await client.guilds.cache.get(process.env.ID_SERVIDOR);

		if (!server) {
			return res.status(404).json({
				success: false,
				error: "Servidor não encontrado.",
			});
		}

		const familia = await Familia.findById(req.params.id);

		if (!familia) {
			return res.status(404).json({
				success: false,
				error: "Família não encontrada.",
			});
		}

		const erros = [];

		if (familia.call?.id) {
			try {
				const channel = server.channels.cache.get(familia.call.id);
				if (channel) {
					marcarAcaoBot(channel.id);
					await channel.delete("Família excluída pela dashboard");
				}
			} catch (error) {
				erros.push(`Erro ao excluir canal de voz: ${error.message}`);
			}
		}

		if (familia.cargo?.id) {
			try {
				const role = server.roles.cache.get(familia.cargo.id);
				if (role) {
					marcarAcaoBot(role.id);
					await role.delete("Família excluída pela dashboard");
				}
			} catch (error) {
				erros.push(`Erro ao excluir cargo: ${error.message}`);
			}
		}

		await Familia.findByIdAndDelete(req.params.id);

		res.json({
			success: true,
			message:
				erros.length > 0
					? `Família excluída com avisos: ${erros.join(", ")}`
					: "Família excluída com sucesso!",
			warnings: erros.length > 0 ? erros : undefined,
		});
	} catch (error) {
		console.error("Erro ao excluir família:", error);
		res.status(500).json({
			success: false,
			error: "Erro interno do servidor.",
		});
	}
});

router.delete(
	"/api/familia/:id/subdono/:subDonoId",
	forceAuth,
	async (req, res) => {
		try {
			const Familia = require("../../database/models/familia");
			const { id, subDonoId } = req.params;

			const familia = await Familia.findById(id);

			if (!familia) {
				return res.status(404).json({
					success: false,
					error: "Família não encontrada.",
				});
			}

			if (!familia.subOwners.includes(subDonoId)) {
				return res.status(404).json({
					success: false,
					error: "Sub-dono não encontrado nesta família.",
				});
			}

			familia.subOwners = familia.subOwners.filter((id) => id !== subDonoId);
			await familia.save();

			res.json({
				success: true,
				message: "Sub-dono removido com sucesso!",
			});
		} catch (error) {
			console.error("Erro ao remover sub-dono:", error);
			res.status(500).json({
				success: false,
				error: "Erro interno do servidor.",
			});
		}
	}
);

module.exports = router;
