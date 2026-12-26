const mongoose = require("mongoose");

const AutoRoleSchema = new mongoose.Schema({
	guildID: { type: String, required: true },
	config: {
		ativo: { type: Boolean, default: false },
		removerCargosAntigos: { type: Boolean, default: false },
		canalLogs: { type: String, default: "" },
		regras: {
			novo_membro: {
				ativo: { type: Boolean, default: false },
				cargos: { type: Array, default: [] },
			},
			boost_server: {
				ativo: { type: Boolean, default: false },
				cargos: { type: Array, default: [] },
			},
		},
	},
});

module.exports =
	mongoose.models.AutoRole || mongoose.model("AutoRole", AutoRoleSchema);
