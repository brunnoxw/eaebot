const mongoose = require("mongoose");

const schemaCastigoConfig = new mongoose.Schema({
	guildID: { type: String, required: true },
	ativo: { type: Boolean, default: false },
	cargos_perm_castigo: { type: Array, default: [] },
	cargo_suporte: { type: String, default: "" },
	logs: {
		ativo: { type: Boolean, default: false },
		canal_logs: { type: String, default: "" },
		webhook_logs_castigo: { type: String, default: "" },
	},
});

const schemaCastigo = new mongoose.Schema({
	guildID: { type: String, required: true },
	executorID: { type: String, required: true },
	membroID: { type: String, required: true },
	cargos_membro: { type: Array, default: [] },
	motivo: { type: String, required: true },
	data: { type: Date, default: Date.now },
	data_fim: { type: Date, required: true },
	finalizado: { type: Boolean, default: false },
	removido_por: { type: String, default: "" },
	removido_em: { type: Date, default: null },
});

module.exports = {
	castigoconfig:
		mongoose.models.castigoconfig ||
		mongoose.model("castigoconfig", schemaCastigoConfig),
	castigo: mongoose.models.castigo || mongoose.model("castigo", schemaCastigo),
};
