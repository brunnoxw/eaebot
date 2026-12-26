const mongoose = require("mongoose");

const fixa = () => ({
	canal: { type: String, default: "" },
	message_id: { type: String, default: "" },
	mensagem: { type: mongoose.Schema.Types.Mixed, default: null },
});

const schemaConfig = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		canal_logs: { type: String, default: "" },
		migracao: {
			ativo: { type: Boolean, default: false },
			cargos: { type: [String], default: [] },
			canal_convite: { type: String, default: "" },
			validade_horas: { type: Number, default: 24 },
			margem: { type: Number, default: 5 },
			canal_boas: { type: String, default: "" },
		},
		recrutamento: {
			ativo: { type: Boolean, default: false },
			cargos_recrutadores: { type: [String], default: [] },
			cargos_recrutado: { type: [String], default: [] },
			canal_convite: { type: String, default: "" },
			meta: { type: Number, default: 0 },
			cargo_meta: { type: String, default: "" },
			metas: { type: [{ _id: false, quantidade: Number, cargo: String }], default: [] },
			idade_minima_dias: { type: Number, default: 0 },
			descontar_saidas: { type: Boolean, default: false },
			canal_boas: { type: String, default: "" },
		},
		painel: {
			modo: { type: String, enum: ["junto", "separado"], default: "junto" },
			junto: fixa(),
			migracao: fixa(),
			recrutamento: fixa(),
		},
		mensagens: {
			aprovada: { type: mongoose.Schema.Types.Mixed, default: null },
			link: { type: mongoose.Schema.Types.Mixed, default: null },
			boas_migrado: { type: mongoose.Schema.Types.Mixed, default: null },
			boas_recrutado: { type: mongoose.Schema.Types.Mixed, default: null },
		},
	},
	{ timestamps: true, minimize: false }
);

const schemaMigracao = new mongoose.Schema(
	{
		guildID: { type: String, required: true },
		numero: { type: Number, required: true },
		ticketId: { type: String, required: true },
		threadId: { type: String, required: true },
		liderID: { type: String, required: true },
		origem: { type: String, default: "" },
		quantidade: { type: Number, default: 0 },
		motivo: { type: String, default: "" },
		status: { type: String, enum: ["pendente", "aprovada", "concluida", "recusada"], default: "pendente" },
		convite: { type: String, default: "" },
		usos: { type: Number, default: 0 },
		entraram: { type: [String], default: [] },
		aprovadoPor: { type: String, default: "" },
		painelId: { type: String, default: "" },
		expiraEm: { type: Date, default: null },
	},
	{ timestamps: true }
);
schemaMigracao.index({ guildID: 1, status: 1 });

const schemaRecrutador = new mongoose.Schema(
	{
		guildID: { type: String, required: true },
		userID: { type: String, required: true },
		convite: { type: String, default: "" },
		usos: { type: Number, default: 0 },
		recrutados: [{ _id: false, userID: String, em: { type: Date, default: Date.now } }],
		metaBatida: { type: Boolean, default: false },
	},
	{ timestamps: true }
);
schemaRecrutador.index({ guildID: 1, userID: 1 }, { unique: true });

module.exports = {
	migrecconfig: mongoose.models.migrecconfig || mongoose.model("migrecconfig", schemaConfig),
	migracoes: mongoose.models.migracoes || mongoose.model("migracoes", schemaMigracao),
	recrutadores: mongoose.models.recrutadores || mongoose.model("recrutadores", schemaRecrutador),
};
