const mongoose = require("mongoose");

const schemaConfig = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		ativo: { type: Boolean, default: false },
		cooldown_minutos: { type: Number, default: 10, min: 0 },
		canal_voz: { type: String, default: "" },
		remover_ensurdecido: { type: Boolean, default: true },
		avisar_dm: { type: Boolean, default: true },
		cargos_permitidos: { type: [String], default: [] },
		cargos_bloqueados: { type: [String], default: [] },
		canal_logs: { type: String, default: "" },
		painel: {
			canal: { type: String, default: "" },
			message_id: { type: String, default: "" },
			mensagem: { type: mongoose.Schema.Types.Mixed, default: null },
		},
	},
	{ timestamps: true, minimize: false }
);

const schemaUso = new mongoose.Schema({
	guildID: { type: String, required: true },
	userID: { type: String, required: true },
	ultimo: { type: Date, default: null },
});
schemaUso.index({ guildID: 1, userID: 1 }, { unique: true });

module.exports = {
	unmuteconfig: mongoose.models.unmuteconfig || mongoose.model("unmuteconfig", schemaConfig),
	unmuteuso: mongoose.models.unmuteuso || mongoose.model("unmuteuso", schemaUso),
};
