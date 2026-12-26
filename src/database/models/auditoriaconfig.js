const mongoose = require("mongoose");

const schema = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		foto: { type: String, enum: ["autor", "alvo", "nenhuma"], default: "autor" },
		tipos: { type: mongoose.Schema.Types.Mixed, default: {} },
	},
	{ timestamps: true, minimize: false }
);

module.exports = mongoose.models.auditoriaconfig || mongoose.model("auditoriaconfig", schema);
