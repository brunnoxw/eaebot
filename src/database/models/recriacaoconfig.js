const mongoose = require("mongoose");

const ACOES_RECRIACAO = ["cargos", "canais", "categorias"];

const entradaWhitelist = new mongoose.Schema(
	{
		id: { type: String, required: true },
		acoes: { type: [String], default: [] },
	},
	{ _id: false }
);

const schemaRecriacaoConfig = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		ativo: { type: Boolean, default: false },
		recriar: {
			cargos: { type: Boolean, default: true },
			canais: { type: Boolean, default: true },
			categorias: { type: Boolean, default: true },
		},
		devolver_membros: { type: Boolean, default: true },
		restaurar_permissoes: { type: Boolean, default: true },
		atraso_segundos: { type: Number, default: 0, min: 0, max: 60 },
		whitelist: {
			usuarios: { type: [entradaWhitelist], default: [] },
			cargos: { type: [entradaWhitelist], default: [] },
		},
		ignorados: {
			canais: { type: [String], default: [] },
			categorias: { type: [String], default: [] },
		},
		backup: {
			ativo: { type: Boolean, default: true },
			intervalo_horas: { type: Number, default: 6, min: 1, max: 168 },
			maximo: { type: Number, default: 10, min: 1, max: 50 },
			incluir_membros: { type: Boolean, default: true },
		},
		ultimo_backup: { type: Date, default: null },
	},
	{ timestamps: true }
);

const schemaRecriacaoHistorico = new mongoose.Schema(
	{
		guildID: { type: String, required: true, index: true },
		tipo: { type: String, required: true },
		acao: { type: String, required: true },
		nome: { type: String, default: "" },
		id_antigo: { type: String, default: null },
		id_novo: { type: String, default: null },
		executorId: { type: String, default: null },
		origem: { type: String, default: "antinuke" },
		detalhes: { type: String, default: "" },
	},
	{ timestamps: true }
);
schemaRecriacaoHistorico.index({ guildID: 1, createdAt: -1 });

const schemaRecriacaoBackup = new mongoose.Schema(
	{
		guildID: { type: String, required: true, index: true },
		origem: { type: String, enum: ["automatico", "manual"], default: "automatico" },
		criadoPor: { type: String, default: null },
		totais: {
			cargos: { type: Number, default: 0 },
			canais: { type: Number, default: 0 },
			categorias: { type: Number, default: 0 },
			overwrites: { type: Number, default: 0 },
			membros: { type: Number, default: 0 },
		},
		tamanho: { type: Number, default: 0 },
		cargos: { type: Array, default: [] },
		canais: { type: Array, default: [] },
	},
	{ timestamps: true }
);
schemaRecriacaoBackup.index({ guildID: 1, createdAt: -1 });

module.exports = {
	ACOES_RECRIACAO,
	recriacaoconfig:
		mongoose.models.recriacaoconfig || mongoose.model("recriacaoconfig", schemaRecriacaoConfig),
	recriacaohistorico:
		mongoose.models.recriacaohistorico ||
		mongoose.model("recriacaohistorico", schemaRecriacaoHistorico),
	recriacaobackup:
		mongoose.models.recriacaobackup || mongoose.model("recriacaobackup", schemaRecriacaoBackup),
};
