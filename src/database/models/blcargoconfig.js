const mongoose = require("mongoose");

const schemaBLCargoConfig = new mongoose.Schema(
	{
		guildID: { type: String, required: true },
		ativo: { type: Boolean, default: false },
		perms_gerenciar: {
			type: {
				cargos_permitidos: { type: [String], default: [] },
				usuarios_permitidos: { type: [String], default: [] },
			},
			default: () => ({
				cargos_permitidos: [],
				usuarios_permitidos: [],
			}),
		},
		cargos_bloqueados: { type: [String], default: [] },
	},
	{
		minimize: false,
		strict: true,
	}
);

const schemaBlCargo = new mongoose.Schema({
	guildID: { type: String, required: true },
	userID: { type: String, required: true },
	membroID: { type: String, required: true },
	data: { type: Date, default: Date.now },
});

module.exports = {
	blcargoconfig:
		mongoose.models.blcargoconfig ||
		mongoose.model("blcargoconfig", schemaBLCargoConfig),
	blcargo: mongoose.models.blcargo || mongoose.model("blcargo", schemaBlCargo),
};
