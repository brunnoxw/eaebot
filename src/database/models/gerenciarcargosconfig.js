const mongoose = require("mongoose");

const schemaGerenciarCargosConfig = new mongoose.Schema({
	guildID: { type: String, required: true, unique: true },
	ativo: { type: Boolean, default: true },
	canal_logs: { type: String, default: null },
	cargos_admin: { type: [String], default: [] },
	permitir_remover_proprios: { type: Boolean, default: true },
	respeitar_hierarquia: { type: Boolean, default: true },
	regras: {
		type: [
			{
				_id: false,
				cargoID: { type: String, required: true },
				pode_dar: { type: [String], default: [] },
				pode_remover: { type: Boolean, default: true },
			},
		],
		default: [],
	},
	importado_protecao: { type: Boolean, default: false },
});

module.exports = {
	gerenciarcargosconfig:
		mongoose.models.gerenciarcargosconfig ||
		mongoose.model("gerenciarcargosconfig", schemaGerenciarCargosConfig),
};
