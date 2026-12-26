const mongoose = require("mongoose");
const Servidor = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		protecao: {
			ativo: { type: Boolean, default: false },
			bots: {
				isentar_bots: { type: Boolean, default: false },
				isentar_todos_bots: { type: Boolean, default: true },
				bots_isentos: [{ type: String }],
				usuarios_isentos: { type: [String], default: [] },
				anti_bots_ativado: { type: Boolean, default: false },
				acao_bot: {
					type: String,
					default: "ban",
					enum: ["warn", "mute", "kick", "ban"],
				},
			},
			anti_contas_fakes: {
				ativo: { type: Boolean, default: false },
				idade_minima_conta: { type: Number, default: 7, min: 1, max: 365 },
				acao: {
					type: String,
					default: "kick",
					enum: ["warn", "mute", "kick", "ban"],
				},
			},
			protecao_chat: {
				anti_spam: {
					ativo: { type: Boolean, default: false },
					max_mensagens: { type: Number, default: 5, min: 3, max: 50 },
					tempo_limite: { type: Number, default: 10, min: 5, max: 300 },
					acao: {
						type: String,
						default: "mute",
						enum: ["warn", "mute", "kick", "ban"],
					},
					cargo_mute: { type: String },
					usuarios_mutados: [
						{
							_id: false,
							id: { type: String },
							timestamp: { type: Number },
						},
					],
				},
				anti_mencao: {
					ativo: { type: Boolean, default: false },
					max_mencoes: { type: Number, default: 3, min: 1, max: 20 },
					acao: {
						type: String,
						default: "mute",
						enum: ["warn", "mute", "kick", "ban"],
					},
				},
			},
			protecao_estrutura: {
				canais: {
					anti_criar: { type: Boolean, default: false },
					max_criar: { type: Number, default: 3, min: 1, max: 20 },
					tempo_criar: { type: Number, default: 10, min: 1, max: 60 },
					anti_deletar: { type: Boolean, default: false },
					max_deletar: { type: Number, default: 3, min: 1, max: 20 },
					tempo_deletar: { type: Number, default: 10, min: 1, max: 60 },
					acao: {
						type: String,
						default: "ban",
						enum: ["warn", "mute", "kick", "ban"],
					},
				},
				cargos: {
					anti_criar: { type: Boolean, default: false },
					max_criar: { type: Number, default: 2, min: 1, max: 15 },
					tempo_criar: { type: Number, default: 10, min: 1, max: 60 },
					anti_deletar: { type: Boolean, default: false },
					max_deletar: { type: Number, default: 2, min: 1, max: 15 },
					tempo_deletar: { type: Number, default: 10, min: 1, max: 60 },
					acao: {
						type: String,
						default: "ban",
						enum: ["warn", "mute", "kick", "ban"],
					},
					cargos_congelados: [{ type: String }],
				},
				anti_perms: {
					ativo: { type: Boolean, default: false },
					acao: {
						type: String,
						default: "ban",
						enum: ["warn", "mute", "kick", "ban"],
					},
				},
			},
			anti_webhook: {
				ativo: { type: Boolean, default: false },
				permissoes: {
					cargos_permitidos: [{ type: String }],
					usuarios_permitidos: [{ type: String }],
				},
			},
			logs: {
				canal_logs: { type: String },
				privatizar_bans: { type: Boolean, default: false },
			},
			lockdown: {
				ativo: { type: Boolean, default: false },
				motivo: { type: String, default: "Ativado automaticamente" },
				data_ativacao: { type: Date },
			},
			logs_panela: { type: String, default: "" },
			logs_servidor: {
				geral: {
					log_atualizacao_servidor: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					log_canal_criado: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					log_canal_deletado: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					log_canal_atualizado: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					log_cargo_criado: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					log_cargo_deletado: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					log_cargo_atualizado: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
				},
				membros: {
					membro_entrou: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					membro_saiu: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					membro_atualizado: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					cargo_adicionado: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					cargo_removido: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					apelido_alterado: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
				},
				mensagens: {
					mensagem_deletada: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					mensagem_editada: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					mensagens_em_massa: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					reacao_adicionada: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					reacao_removida: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
				},
				moderacao: {
					membro_banido: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					membro_desbanido: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					membro_expulso: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					membro_em_timeout: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					membro_advertido: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
				},
				voz: {
					entrou_call: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					desconectado_call: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					saiu_call: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					movido_call: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					mutado_desmutado: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					ensurdecido: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					inicio_fim_stream: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					camera_ligada_desligada: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
				},
				protecao: {
					cargo_restaurado: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					cargo_revertido: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					canal_restaurado: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					canal_revertido: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					criacao_bloqueada: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					punicao_aplicada: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					limite_bans: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					desconexao: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
					acoes_em_massa: {
						ativo: { type: Boolean, default: false },
						channelID: { type: String, default: "" },
					},
				},
			},
		},
		influencers: {
			canal_influencers: { type: String },
			cargos_permissao: [{ type: String }],
		},
	},
	{
		timestamps: true,
	}
);
module.exports =
	mongoose.models.Servidor || mongoose.model("Servidor", Servidor);
