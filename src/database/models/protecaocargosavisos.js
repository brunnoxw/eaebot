const mongoose = require("mongoose");

const schemaProtecaoCargosAvisos = new mongoose.Schema(
	{
		guildID: { type: String, required: true },
		userID: { type: String, required: true },
		avisos: { type: Number, default: 0 },
		ultimo_aviso: { type: Date, default: null },
	},
	{ timestamps: true }
);
schemaProtecaoCargosAvisos.index({ guildID: 1, userID: 1 }, { unique: true });

module.exports = {
	protecaocargosavisos:
		mongoose.models.protecaocargosavisos ||
		mongoose.model("protecaocargosavisos", schemaProtecaoCargosAvisos),
};
