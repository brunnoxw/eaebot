const mongoose = require("mongoose");

const schemaConfig = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		ativo: { type: Boolean, default: false },
		canal: { type: String, default: "" },
		canal_logs: { type: String, default: "" },
		permitir_anonimo: { type: Boolean, default: true },
		permitir_identificado: { type: Boolean, default: true },
		permitir_comentarios: { type: Boolean, default: true },
		comentarios_anonimos: { type: Boolean, default: false },
		permitir_curtidas: { type: Boolean, default: true },
		aprovacao: {
			ativo: { type: Boolean, default: false },
			canal: { type: String, default: "" },
			cargos: { type: [String], default: [] },
			mostrar_autor: { type: Boolean, default: false },
			avisar_autor: { type: Boolean, default: true },
			mensagem: { type: mongoose.Schema.Types.Mixed, default: null },
		},
		logs: {
			ativo: { type: Boolean, default: true },
			mostrar_autor: { type: Boolean, default: true },
		},
		mostrar_autor_dashboard: { type: Boolean, default: true },
		max_marcados: { type: Number, default: 1, min: 0, max: 3 },
		avisar_alvo_dm: { type: Boolean, default: true },
		avisar_autor_comentario: { type: Boolean, default: true },
		cooldown_seg: { type: Number, default: 120 },
		tamanho_max: { type: Number, default: 400 },
		visual: { type: mongoose.Schema.Types.Mixed, default: null },
		tema: { type: String, default: "escuro" },
		cor: { type: String, default: "" },
		mostrar_numero: { type: Boolean, default: true },
		bloqueados: { type: [String], default: [] },
		palavras_bloqueadas: { type: [String], default: [] },
		painel: {
			canal: { type: String, default: "" },
			message_id: { type: String, default: "" },
			mensagem: { type: mongoose.Schema.Types.Mixed, default: null },
		},
		mensagem_tell: { type: mongoose.Schema.Types.Mixed, default: null },
		mensagens: { type: mongoose.Schema.Types.Mixed, default: null },
		contador: { type: Number, default: 0 },
	},
	{ timestamps: true, minimize: false }
);

const schemaComentario = new mongoose.Schema(
	{
		userID: { type: String, required: true },
		texto: { type: String, required: true },
		anonimo: { type: Boolean, default: false },
		em: { type: Date, default: Date.now },
	},
	{ _id: true }
);

const schemaTell = new mongoose.Schema(
	{
		guildID: { type: String, required: true },
		numero: { type: Number, required: true },
		autorID: { type: String, required: true },
		marcados: { type: [String], default: [] },
		alvoID: { type: String, default: "" },
		anonimo: { type: Boolean, default: true },
		texto: { type: String, required: true },
		comentarios: { type: [schemaComentario], default: [] },
		resposta: { type: String, default: null },
		channelId: { type: String, default: "" },
		messageId: { type: String, default: "" },
		curtidas: { type: [String], default: [] },
		status: { type: String, enum: ["pendente", "aprovado", "negado"], default: "aprovado" },
		revisao: {
			canal: { type: String, default: "" },
			mensagem: { type: String, default: "" },
			por: { type: String, default: "" },
			em: { type: Date, default: null },
			motivo: { type: String, default: "" },
		},
		denuncias: [{ _id: false, userID: String, em: { type: Date, default: Date.now } }],
		removido: { type: Boolean, default: false },
	},
	{ timestamps: true }
);
schemaTell.index({ guildID: 1, numero: -1 });
schemaTell.index({ guildID: 1, status: 1 });
schemaTell.index({ guildID: 1, autorID: 1, createdAt: -1 });

module.exports = {
	tellonymconfig: mongoose.models.tellonymconfig || mongoose.model("tellonymconfig", schemaConfig),
	tells: mongoose.models.tells || mongoose.model("tells", schemaTell),
};
