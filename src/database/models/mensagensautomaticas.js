const mongoose = require("mongoose");

const item = new mongoose.Schema(
	{
		id: { type: String, required: true },
		nome: { type: String, default: "Mensagem" },
		ativo: { type: Boolean, default: true },
		canal: { type: String, default: "" },
		mensagem: { type: mongoose.Schema.Types.Mixed, default: null },
		modo: { type: String, enum: ["intervalo", "horario"], default: "intervalo" },
		intervalo_min: { type: Number, default: 60 },
		horarios: { type: [String], default: ["12:00"] },
		dias: { type: [Number], default: [0, 1, 2, 3, 4, 5, 6] },
		apagar_anterior: { type: Boolean, default: true },
		so_com_atividade: { type: Boolean, default: false },
		mencao: { type: String, default: "" },
		ultimo_envio: { type: Date, default: null },
		ultima_mensagem: { type: String, default: "" },
		ultimo_horario: { type: String, default: "" },
		envios: { type: Number, default: 0 },
	},
	{ _id: false }
);

const schema = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		ativo: { type: Boolean, default: false },
		mensagens: { type: [item], default: [] },
	},
	{ timestamps: true, minimize: false }
);

module.exports = {
	mensagensautomaticas: mongoose.models.mensagensautomaticas || mongoose.model("mensagensautomaticas", schema),
};
