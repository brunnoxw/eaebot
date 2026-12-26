const mongoose = require("mongoose");

const schemaContadorConfig = new mongoose.Schema({
	guildID: { type: String, required: true },
	ativo: { type: Boolean, default: false },
	tipo: { type: String, enum: ["Canal", "Categoria"] },
	canal: { type: String, default: "" },
	categoria: { type: String, default: "" },
	mensagem: { type: String, default: "{contador} membros em call" },
	contagemGlobal: { type: Boolean, default: true },
	ultimaAtualizacao: { type: Date, default: Date.now },
	ultimoContador: { type: Number, default: 0 },
	cooldownMinutos: { type: Number, default: 6 },
});

module.exports = {
	contadorconfig:
		mongoose.models.contadorconfig ||
		mongoose.model("contadorconfig", schemaContadorConfig),
};
