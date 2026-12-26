const mongoose = require("mongoose");

const schemaConfig = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		ativo: { type: Boolean, default: false },
		canais_contam: { type: [String], default: [] },
		canais_ignorados: { type: [String], default: [] },
		cargos_contam: { type: [String], default: [] },
		cooldown_seg: { type: Number, default: 8 },
		tamanho_min: { type: Number, default: 3 },
		ignorar_so_emoji: { type: Boolean, default: true },
		ignorar_comandos: { type: Boolean, default: true },
		multiplicador_fds: { type: Number, default: 1 },
		metas_mensais: { type: Boolean, default: false },
		remover_anteriores: { type: Boolean, default: true },
		recompensas: [{ _id: false, mensagens: Number, cargo: String }],
		canal_logs: { type: String, default: "" },
	},
	{ timestamps: true, minimize: false }
);

const schemaContagem = new mongoose.Schema(
	{
		guildID: { type: String, required: true },
		userID: { type: String, required: true },
		periodo: { type: String, required: true },
		pontos: { type: Number, default: 0 },
		ultima: { type: Date, default: Date.now },
	},
	{ timestamps: false }
);
schemaContagem.index({ guildID: 1, periodo: 1, pontos: -1 });
schemaContagem.index({ guildID: 1, userID: 1, periodo: 1 }, { unique: true });

module.exports = {
	movchatconfig: mongoose.models.movchatconfig || mongoose.model("movchatconfig", schemaConfig),
	movchatcontagem: mongoose.models.movchatcontagem || mongoose.model("movchatcontagem", schemaContagem),
};
