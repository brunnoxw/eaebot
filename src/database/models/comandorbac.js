const mongoose = require("mongoose");

const ComandoRbac = new mongoose.Schema(
	{
		guildID: { type: String, required: true },
		chave: { type: String, required: true, match: /^cmd\.(slash|msg|ctx)\.[a-z0-9_]+$/ },
		modo: {
			type: String,
			required: true,
			enum: ["padrao", "restrito", "desativado"],
			default: "padrao",
		},
		atualizadoPor: { type: String, default: null },
	},
	{ timestamps: true }
);

ComandoRbac.index({ guildID: 1, chave: 1 }, { unique: true });

module.exports =
	mongoose.models.ComandoRbac || mongoose.model("ComandoRbac", ComandoRbac);
