const mongoose = require("mongoose");

const contador = new mongoose.Schema(
	{
		id: { type: String, required: true },
		ativo: { type: Boolean, default: true },
		canal: { type: String, default: "" },
		tipo: {
			type: String,
			enum: ["membros", "humanos", "bots", "em_call", "boosts", "cargos", "canais", "emojis", "cargo"],
			default: "membros",
		},
		cargo: { type: String, default: "" },
		formato: { type: String, default: "👥 Membros: {valor}" },
		ultimo_valor: { type: String, default: "" },
		ultima_troca: { type: Date, default: null },
	},
	{ _id: false }
);

const schema = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		ativo: { type: Boolean, default: false },
		intervalo_min: { type: Number, default: 10, min: 5, max: 1440 },
		contadores: { type: [contador], default: [] },
		migrado: { type: Boolean, default: false },
	},
	{ timestamps: true, minimize: false }
);

module.exports = {
	contadores: mongoose.models.contadores || mongoose.model("contadores", schema),
};
