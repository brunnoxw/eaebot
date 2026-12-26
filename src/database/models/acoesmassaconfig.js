const mongoose = require("mongoose");

const tipoAcao = (limite, desfazer) => ({
	ativo: { type: Boolean, default: true },
	limite: { type: Number, default: limite, min: 1, max: 100 },
	janela_segundos: { type: Number, default: 10, min: 5, max: 3600 },
	...(desfazer ? { desfazer: { type: Boolean, default: true } } : {}),
});

const schema = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		ativo: { type: Boolean, default: false },
		ban: tipoAcao(5, true),
		kick: tipoAcao(5, false),
		castigo: tipoAcao(5, true),
		punicao: {
			tipo: {
				type: String,
				enum: ["nenhuma", "remover_cargos", "castigo", "expulsar", "banir"],
				default: "remover_cargos",
			},
			castigo_minutos: { type: Number, default: 60, min: 1, max: 40320 },
		},
		whitelist: {
			usuarios: { type: [String], default: [] },
			cargos: { type: [String], default: [] },
		},
	},
	{ timestamps: true }
);

module.exports = {
	acoesmassaconfig: mongoose.models.acoesmassaconfig || mongoose.model("acoesmassaconfig", schema),
};
