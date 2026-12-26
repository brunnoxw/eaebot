const mongoose = require("mongoose");

const schemaLimparConfig = new mongoose.Schema({
	guildID: { type: String, required: true },
	ativo: { type: Boolean, default: true },
	usuarios_permitidos: { type: [String], default: [] },
	cargos_permitidos: { type: [String], default: [] },
	permitir_gerenciar_mensagens: { type: Boolean, default: false },
	ignorar_fixadas: { type: Boolean, default: true },
	limite_maximo: { type: Number, default: 500, min: 1, max: 1000 },
	canal_logs: { type: String, default: null },
});

module.exports = {
	limparconfig:
		mongoose.models.limparconfig ||
		mongoose.model("limparconfig", schemaLimparConfig),
};
