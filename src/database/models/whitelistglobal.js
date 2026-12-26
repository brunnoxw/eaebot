const mongoose = require("mongoose");

const schemaWhitelistGlobal = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		ativo: { type: Boolean, default: true },
		usuarios: { type: [String], default: [] },
		cargos: { type: [String], default: [] },
		sistemas: { type: [String], default: null },
		atualizadoPor: { type: String, default: null },
	},
	{ timestamps: true }
);

module.exports = {
	whitelistglobal:
		mongoose.models.whitelistglobal ||
		mongoose.model("whitelistglobal", schemaWhitelistGlobal),
};
