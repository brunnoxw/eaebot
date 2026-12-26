const mongoose = require("mongoose");

const Permissao = new mongoose.Schema(
	{
		guildID: { type: String, required: true },
		tipo: { type: String, required: true, enum: ["cargo", "usuario"] },
		alvoId: { type: String, required: true, match: /^\d{17,20}$/ },
		permissoes: [{ type: String }],
		atualizadoPor: { type: String, default: null },
		historico: [
			{
				_id: false,
				por: String,
				em: { type: Date, default: Date.now },
				antes: [String],
				depois: [String],
			},
		],
	},
	{ timestamps: true }
);

Permissao.index({ guildID: 1, tipo: 1, alvoId: 1 }, { unique: true });

module.exports =
	mongoose.models.Permissao || mongoose.model("Permissao", Permissao);
