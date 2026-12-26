const router = require("express").Router();
const client = require("../../index");
const V2 = require("../../utils/mensagensV2");
const { midiaDaMensagem } = require("../../utils/midiaPost");
const { DEF_INFLUENCER } = require("../../utils/instagramMensagens");
const {
	Influencer,
	InfluencerConfig,
} = require("../../database/models/influencer");
const cleanInvalidPosts = async (guildID) => {
	try {
		const influencers = await Influencer.find({
			guildID,
			$or: [
				{ "posts.postID": null },
				{ "posts.postID": { $exists: false } },
				{ "posts.postID": "" },
			],
		});
		let modifiedCount = 0;
		for (const influencer of influencers) {
			const postsValidos = influencer.posts.filter(
				(post) =>
					post.postID &&
					typeof post.postID === "string" &&
					post.postID.trim().length > 0
			);
			const novoTotalPosts = postsValidos.length;
			const novoTotalCurtidas = postsValidos.reduce(
				(acc, p) => acc + (p.curtidas || 0),
				0
			);
			await Influencer.findByIdAndUpdate(influencer._id, {
				$set: {
					posts: postsValidos,
					totalPosts: novoTotalPosts,
					totalCurtidas: Math.max(0, novoTotalCurtidas),
				},
			});
			modifiedCount++;
		}
		return modifiedCount;
	} catch (error) {
		console.error("Erro ao limpar posts inválidos:", error);
		return 0;
	}
};
const safeRemovePost = async (influencerId, postId) => {
	try {
		const influencer = await Influencer.findById(influencerId);
		if (!influencer) {
			throw new Error("Influencer não encontrado");
		}
		const post = influencer.posts.find((p) => p.postID === postId);
		if (!post) {
			throw new Error("Post não encontrado");
		}
		await Influencer.findByIdAndUpdate(influencerId, {
			$pull: { posts: { postID: postId } },
			$inc: {
				totalPosts: -1,
				totalCurtidas: -(post.curtidas || 0),
			},
		});
		await Influencer.findByIdAndUpdate(influencerId, [
			{
				$set: {
					totalPosts: { $max: [0, "$totalPosts"] },
					totalCurtidas: { $max: [0, "$totalCurtidas"] },
				},
			},
		]);
		return true;
	} catch (error) {
		console.error("Erro ao remover post:", error);
		throw error;
	}
};
let lastCleanup = 0;
const CLEANUP_INTERVAL = 5 * 60 * 1000;
router.use(async (req, res, next) => {
	try {
		const now = Date.now();
		const serverId = process.env.ID_SERVIDOR;
		if (serverId && now - lastCleanup > CLEANUP_INTERVAL) {
			cleanInvalidPosts(serverId).catch((error) => {
				console.warn("Aviso: Erro na auto-limpeza assíncrona:", error);
			});
			lastCleanup = now;
		}
	} catch (error) {
		console.warn("Aviso: Erro no middleware de limpeza:", error);
	}
	next();
});
router.get("/api/influencers/config", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		let influencerConfig = await InfluencerConfig.findOne({
			guildID: serverId,
		});
		if (!influencerConfig) {
			influencerConfig = await InfluencerConfig.create({
				guildID: serverId,
				canal_influencers: null,
				permissoes: {
					tipo_permissao: "cargo",
					cargos_autorizados: [],
					usuarios_autorizados: [],
				},
				cargos_permissao: [],
			});
		}
		const influencersAtivos = await Influencer.find({
			guildID: serverId,
			isActive: true,
		});
		for (const inf of influencersAtivos) {
			const posts = inf.posts || [];
			const totalPostsCorreto = posts.length;
			const totalCurtidasCorreto = posts.reduce(
				(acc, p) => acc + (p.curtidas || 0),
				0
			);
			if (
				inf.totalPosts < 0 ||
				inf.totalCurtidas < 0 ||
				inf.totalPosts !== totalPostsCorreto ||
				inf.totalCurtidas !== totalCurtidasCorreto
			) {
				await Influencer.findOneAndUpdate(
					{ _id: inf._id },
					{
						$set: {
							totalPosts: totalPostsCorreto,
							totalCurtidas: totalCurtidasCorreto,
						},
					}
				);
				inf.totalPosts = totalPostsCorreto;
				inf.totalCurtidas = totalCurtidasCorreto;
			}
		}
		const totalCurtidas = influencersAtivos.reduce(
			(acc, inf) => acc + (inf.totalCurtidas || 0),
			0
		);
		const totalPosts = influencersAtivos.reduce(
			(acc, inf) => acc + (inf.totalPosts || 0),
			0
		);
		const maisCurtido = influencersAtivos.sort(
			(a, b) => (b.totalCurtidas || 0) - (a.totalCurtidas || 0)
		)[0];
		res.json({
			sucesso: true,
			config: influencerConfig,
			mensagem: V2.definicaoParaApi("influencer", DEF_INFLUENCER),
			stats: {
				influencersAtivos: influencersAtivos.length,
				totalCurtidas,
				maisCurtido: maisCurtido
					? {
							username: maisCurtido.username,
							curtidas: maisCurtido.totalCurtidas || 0,
						}
					: null,
				totalPosts,
			},
		});
	} catch (error) {
		console.error("Erro ao buscar configurações de influencers:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro interno do servidor",
		});
	}
});
router.put("/api/influencers/config", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const updates = req.body;
		let mensagem_post = null;
		if (updates.mensagem_post) {
			try {
				mensagem_post = V2.sanitizar(updates.mensagem_post, DEF_INFLUENCER);
			} catch (e) {
				return res.status(400).json({ sucesso: false, erro: `Post de influencer: ${e.message}` });
			}
		}
		const influencerConfig = await InfluencerConfig.findOneAndUpdate(
			{ guildID: serverId },
			{
				$set: {
					canal_influencers: updates.canal_influencers,
					cargos_permissao: updates.cargos_permissao || [],
					...(updates.mensagem_post !== undefined ? { mensagem_post } : {}),
					permissoes: updates.permissoes || {
						tipo_permissao: "cargo",
						cargos_autorizados: [],
						usuarios_autorizados: [],
					},
				},
			},
			{
				new: true,
				upsert: true,
				setDefaultsOnInsert: true,
			}
		);
		res.json({
			sucesso: true,
			config: influencerConfig,
			mensagem: "Configurações atualizadas com sucesso!",
		});
	} catch (error) {
		console.error("Erro ao atualizar configurações de influencers:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao salvar configurações",
		});
	}
});
router.get("/api/influencers/list", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const server = client.guilds.cache.get(serverId);
		if (!server) {
			return res.status(404).json({
				sucesso: false,
				erro: "Servidor não encontrado",
			});
		}
		const page = parseInt(req.query.page) || 1;
		const limit = parseInt(req.query.limit) || 10;
		const skip = (page - 1) * limit;
		const [influencers, totalInfluencers] = await Promise.all([
			Influencer.find({ guildID: serverId })
				.select(
					"userID totalCurtidas totalPosts username displayName tag instagram tiktok insta createdBy createdAt posts"
				)
				.sort({ totalCurtidas: -1 })
				.skip(skip)
				.limit(limit)
				.lean(),
			Influencer.countDocuments({ guildID: serverId }),
		]);
		const allUserIds = new Set();
		influencers.forEach((inf) => {
			allUserIds.add(inf.userID);
			if (inf.createdBy) allUserIds.add(inf.createdBy);
		});
		try {
			await server.members.fetch({ user: Array.from(allUserIds) });
		} catch (error) {}
		const influencersToUpdate = [];
		const influencersData = influencers.map((inf) => {
			try {
				const posts = inf.posts || [];
				const totalPostsCorreto = posts.length;
				const totalCurtidasCorreto = posts.reduce(
					(acc, p) => acc + (p.curtidas || 0),
					0
				);
				if (
					inf.totalPosts < 0 ||
					inf.totalCurtidas < 0 ||
					inf.totalPosts !== totalPostsCorreto ||
					inf.totalCurtidas !== totalCurtidasCorreto
				) {
					influencersToUpdate.push({
						updateOne: {
							filter: { _id: inf._id },
							update: {
								$set: {
									totalPosts: totalPostsCorreto,
									totalCurtidas: totalCurtidasCorreto,
								},
							},
						},
					});
					inf.totalPosts = totalPostsCorreto;
					inf.totalCurtidas = totalCurtidasCorreto;
				}
				const member = server.members.cache.get(inf.userID);
				const createdBy = inf.createdBy
					? server.members.cache.get(inf.createdBy)
					: null;
				return {
					id: inf._id,
					userID: inf.userID,
					username: member
						? member.user.username
						: inf.username || "Usuário Desconhecido",
					displayName: member ? member.displayName : inf.displayName || "N/A",
					tag: member ? member.user.tag : inf.tag || "N/A",
					avatar: member
						? `https://cdn.discordapp.com/avatars/${member.user.id}/${
								member.user.avatar
							}.${
								member.user.avatar?.startsWith("a_") ? "gif" : "png"
							}?size=128`
						: `https://cdn.discordapp.com/embed/avatars/${
								parseInt(inf.userID) % 5
							}.png`,
					instagram: inf.instagram?.username || inf.insta || null,
					tiktok: inf.tiktok?.username || null,
					curtidas: inf.totalCurtidas || 0,
					totalCurtidas: inf.totalCurtidas || 0,
					totalPosts: inf.totalPosts || 0,
					dadoPor: createdBy
						? `${createdBy.displayName} (${createdBy.user.username})`
						: "Sistema",
					data: inf.createdAt
						? new Date(inf.createdAt).toLocaleDateString("pt-BR")
						: "N/A",
					status: member ? "Ativo" : "Usuário saiu do servidor",
					posts: inf.posts || [],
				};
			} catch (error) {
				console.error(`Erro ao processar influencer ${inf.userID}:`, error);
				return {
					id: inf._id,
					userID: inf.userID,
					username: inf.username || "Usuário Desconhecido",
					displayName: inf.displayName || "N/A",
					tag: inf.tag || "N/A",
					avatar: `https://cdn.discordapp.com/embed/avatars/${
						parseInt(inf.userID) % 5
					}.png`,
					instagram: inf.instagram?.username || inf.insta || null,
					tiktok: inf.tiktok?.username || null,
					curtidas: inf.totalCurtidas || 0,
					totalCurtidas: inf.totalCurtidas || 0,
					totalPosts: inf.totalPosts || 0,
					dadoPor: "Sistema",
					data: inf.createdAt
						? new Date(inf.createdAt).toLocaleDateString("pt-BR")
						: "N/A",
					status: "Erro ao carregar",
					posts: inf.posts || [],
				};
			}
		});
		if (influencersToUpdate.length > 0) {
			Influencer.bulkWrite(influencersToUpdate).catch((error) => {
				console.error("Erro na atualização em batch de influencers:", error);
			});
		}
		res.json({
			sucesso: true,
			influencers: influencersData,
			paginacao: {
				pagina_atual: page,
				total_paginas: Math.ceil(totalInfluencers / limit),
				total_items: totalInfluencers,
				items_por_pagina: limit,
			},
		});
	} catch (error) {
		console.error("Erro ao buscar lista de influencers:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao carregar influencers",
		});
	}
});
router.delete("/api/influencers/:id", forceAuth, async (req, res) => {
	try {
		const { id } = req.params;
		const serverId = process.env.ID_SERVIDOR;
		const influencer = await Influencer.findOneAndDelete({
			_id: id,
			guildID: serverId,
		});
		if (!influencer) {
			return res.status(404).json({
				sucesso: false,
				erro: "Influencer não encontrado",
			});
		}
		res.json({
			sucesso: true,
			mensagem: "Influencer removido com sucesso!",
		});
	} catch (error) {
		console.error("Erro ao remover influencer:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao remover influencer",
		});
	}
});
router.delete(
	"/api/influencers/:influencerId/posts/:postId",
	forceAuth,
	async (req, res) => {
		try {
			const { influencerId, postId } = req.params;
			const serverId = process.env.ID_SERVIDOR;
			const server = client.guilds.cache.get(serverId);
			if (!server) {
				return res.status(404).json({
					sucesso: false,
					erro: "Servidor não encontrado",
				});
			}
			await cleanInvalidPosts(serverId);
			const influencer = await Influencer.findOne({
				_id: influencerId,
				guildID: serverId,
			});
			if (!influencer) {
				return res.status(404).json({
					sucesso: false,
					erro: "Influencer não encontrado",
				});
			}
			const post = influencer.posts.find((p) => p.postID === postId);
			if (!post) {
				return res.status(404).json({
					sucesso: false,
					erro: "Post não encontrado",
				});
			}
			const influencerConfig = await InfluencerConfig.findOne({
				guildID: serverId,
			});
			const canalInfluencersId = influencerConfig?.canal_influencers;
			if (canalInfluencersId && post.postMsgID) {
				const channel = server.channels.cache.get(canalInfluencersId);
				if (channel) {
					try {
						const message = await channel.messages.fetch(post.postMsgID);
						if (message) {
							await message.delete();
						}
					} catch (error) {
						console.log(
							`Mensagem ${post.postMsgID} já foi deletada ou não existe`
						);
					}
				}
			}
			await safeRemovePost(influencerId, postId);
			res.json({
				sucesso: true,
				mensagem: "Post removido com sucesso!",
			});
		} catch (error) {
			console.error("Erro ao remover post:", error);
			res.status(500).json({
				sucesso: false,
				erro: "Erro ao remover post",
			});
		}
	}
);
router.post("/api/influencers/cleanup", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		const server = client.guilds.cache.get(serverId);
		if (!server) {
			return res.status(404).json({
				sucesso: false,
				erro: "Servidor não encontrado",
			});
		}
		const postsInvalidosRemovidos = await cleanInvalidPosts(serverId);
		const influencerConfig = await InfluencerConfig.findOne({
			guildID: serverId,
		});
		const canalInfluencersId = influencerConfig?.canal_influencers;
		if (!canalInfluencersId) {
			return res.json({
				sucesso: true,
				removidos: postsInvalidosRemovidos,
				mensagem: `${postsInvalidosRemovidos} influencers com posts inválidos foram limpos. Canal de influencers não configurado para verificar posts órfãos.`,
			});
		}
		const channel = server.channels.cache.get(canalInfluencersId);
		if (!channel) {
			return res.json({
				sucesso: true,
				removidos: postsInvalidosRemovidos,
				mensagem: `${postsInvalidosRemovidos} influencers com posts inválidos foram limpos. Canal de influencers não encontrado.`,
			});
		}
		const influencers = await Influencer.find({
			guildID: serverId,
			"posts.0": { $exists: true },
		});
		let postsRemovidos = 0;
		for (const influencer of influencers) {
			const postsValidos = [];
			for (const post of influencer.posts || []) {
				if (!post.postMsgID) {
					postsRemovidos++;
					continue;
				}
				try {
					const message = await channel.messages.fetch(post.postMsgID);
					if (message) {
						postsValidos.push(post);
					} else {
						postsRemovidos++;
					}
				} catch (error) {
					if (error.code === 10008) postsRemovidos++;
					else postsValidos.push(post);
				}
			}
			if (postsValidos.length !== (influencer.posts || []).length) {
				const novoTotalPosts = postsValidos.length;
				const novoTotalCurtidas = postsValidos.reduce(
					(acc, p) => acc + (p.curtidas || 0),
					0
				);
				await Influencer.findByIdAndUpdate(influencer._id, {
					$set: {
						posts: postsValidos,
						totalPosts: novoTotalPosts,
						totalCurtidas: novoTotalCurtidas,
					},
				});
			}
		}
		res.json({
			sucesso: true,
			removidos: postsRemovidos + postsInvalidosRemovidos,
			mensagem: `${postsRemovidos} posts órfãos e ${postsInvalidosRemovidos} influencers com posts inválidos foram limpos`,
		});
	} catch (error) {
		console.error("Erro ao limpar posts órfãos:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao limpar posts órfãos",
		});
	}
});
router.post("/api/influencers/recalculate", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		await cleanInvalidPosts(serverId);
		const influencers = await Influencer.find({ guildID: serverId });
		let recalculados = 0;
		for (const influencer of influencers) {
			const posts = influencer.posts || [];
			const postsValidos = posts.filter(
				(post) =>
					post.postID &&
					typeof post.postID === "string" &&
					post.postID.trim().length > 0
			);
			const novoTotalPosts = postsValidos.length;
			const novoTotalCurtidas = Math.max(
				0,
				postsValidos.reduce((acc, p) => acc + (p.curtidas || 0), 0)
			);
			if (
				influencer.totalPosts !== novoTotalPosts ||
				influencer.totalCurtidas !== novoTotalCurtidas ||
				influencer.totalPosts < 0 ||
				influencer.totalCurtidas < 0
			) {
				await Influencer.findByIdAndUpdate(influencer._id, {
					$set: {
						posts: postsValidos,
						totalPosts: novoTotalPosts,
						totalCurtidas: novoTotalCurtidas,
					},
				});
				recalculados++;
			}
		}
		res.json({
			sucesso: true,
			recalculados,
			mensagem: `${recalculados} influencers tiveram seus totais recalculados e valores negativos corrigidos`,
		});
	} catch (error) {
		console.error("Erro ao recalcular totais:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao recalcular totais",
		});
	}
});
router.post("/api/influencers/fix-negative", forceAuth, async (req, res) => {
	try {
		const serverId = process.env.ID_SERVIDOR;
		await cleanInvalidPosts(serverId);
		const result = await Influencer.updateMany(
			{
				guildID: serverId,
				$or: [{ totalPosts: { $lt: 0 } }, { totalCurtidas: { $lt: 0 } }],
			},
			[
				{
					$set: {
						totalPosts: { $max: [0, "$totalPosts"] },
						totalCurtidas: { $max: [0, "$totalCurtidas"] },
					},
				},
			]
		);
		res.json({
			sucesso: true,
			recalculados: result.modifiedCount,
			mensagem: `${result.modifiedCount} influencers tiveram valores negativos corrigidos`,
		});
	} catch (error) {
		console.error("Erro ao corrigir valores negativos:", error);
		res.status(500).json({
			sucesso: false,
			erro: "Erro ao corrigir valores negativos",
		});
	}
});
router.get(
	"/api/influencers/posts/:postId/media",
	forceAuth,
	async (req, res) => {
		try {
			const { postId } = req.params;
			const serverId = process.env.ID_SERVIDOR;
			const server = client.guilds.cache.get(serverId);
			if (!server) {
				return res.status(404).json({
					sucesso: false,
					erro: "Servidor não encontrado",
				});
			}
			const influencer = await Influencer.findOne({
				guildID: serverId,
				"posts.postID": postId,
			});
			if (!influencer) {
				return res.status(404).json({
					sucesso: false,
					erro: "Post não encontrado",
				});
			}
			const post = influencer.posts.find((p) => p.postID === postId);
			if (!post) {
				return res.status(404).json({
					sucesso: false,
					erro: "Post não encontrado",
				});
			}
			const influencerConfig = await InfluencerConfig.findOne({
				guildID: serverId,
			});
			const canalInfluencersId = influencerConfig?.canal_influencers;
			if (!canalInfluencersId) {
				return res.status(404).json({
					sucesso: false,
					erro: "Canal de influencers não configurado",
				});
			}
			const channel = server.channels.cache.get(canalInfluencersId);
			if (!channel) {
				return res.status(404).json({
					sucesso: false,
					erro: "Canal de influencers não encontrado",
				});
			}
			try {
				const message = await channel.messages.fetch(post.postMsgID);
				if (!message) {
					return res.status(404).json({
						sucesso: false,
						erro: "Mensagem não encontrada no Discord",
					});
				}
				const midia = midiaDaMensagem(message);
				if (!midia) {
					return res.status(404).json({
						sucesso: false,
						erro: "Anexo não encontrado na mensagem",
					});
				}
				res.json({
					sucesso: true,
					mediaUrl: midia.url,
					mediaType: post.mediaType,
					filename: midia.nome,
				});
			} catch (error) {
				res.status(404).json({
					sucesso: false,
					erro: "Mensagem não encontrada ou foi deletada",
					detalhes: error.message,
				});
			}
		} catch (error) {
			console.error("[INFLUENCER MEDIA] ❌ Erro crítico:", error);
			res.status(500).json({
				sucesso: false,
				erro: "Erro interno do servidor",
			});
		}
	}
);
module.exports = router;
