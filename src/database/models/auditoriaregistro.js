const mongoose = require("mongoose");

const schema = new mongoose.Schema(
	{
		guildID: { type: String, required: true },
		entryID: { type: String, required: true },
		acao: { type: Number, required: true },
		executorID: { type: String, default: "" },
		via: { type: String, default: "" },
		alvoID: { type: String, default: "" },
		alvoNome: { type: String, default: "" },
		outroID: { type: String, default: "" },
		outroTipo: { type: String, default: "" },
		outroNome: { type: String, default: "" },
		canalID: { type: String, default: "" },
		canalNome: { type: String, default: "" },
		origemID: { type: String, default: "" },
		origemNome: { type: String, default: "" },
		regra: { type: String, default: "" },
		mensagens: { type: [{ _id: false, autorID: String, texto: String, anexos: Number }], default: undefined },
		quantidade: { type: Number, default: 1 },
		motivo: { type: String, default: "" },
		mudancas: { type: [{ _id: false, k: String, a: mongoose.Schema.Types.Mixed, d: mongoose.Schema.Types.Mixed }], default: [] },
		em: { type: Date, required: true },
		expiraEm: { type: Date, required: true },
	},
	{ timestamps: false, minimize: true }
);
schema.index({ guildID: 1, entryID: 1 }, { unique: true });
schema.index({ guildID: 1, em: -1 });
schema.index({ guildID: 1, executorID: 1, em: -1 });
schema.index({ guildID: 1, alvoID: 1, em: -1 });
schema.index({ guildID: 1, outroID: 1, em: -1 });
schema.index({ expiraEm: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.models.auditoriaregistro || mongoose.model("auditoriaregistro", schema);
