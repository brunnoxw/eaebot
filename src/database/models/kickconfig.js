const mongoose = require("mongoose");

const schemaConfig = new mongoose.Schema({
	guildID: { type: String, required: true, unique: true },
	ativo: { type: Boolean, default: false },
	limite_infinito: { type: Boolean, default: false },
	avisar_dm: { type: Boolean, default: true },
	dias_reset: { type: Number, default: 7 },
	ultimo_reset: { type: Date, default: Date.now },
	cargos: [{ _id: false, cargoID: { type: String }, maximo: { type: Number, default: 3 } }],
});

const schemaKicks = new mongoose.Schema({
	guildID: { type: String, required: true },
	executorID: { type: String, required: true },
	membroID: { type: String, required: true },
	motivo: { type: String, default: "" },
	data: { type: Date, default: Date.now },
});
schemaKicks.index({ guildID: 1, executorID: 1, data: -1 });
schemaKicks.index({ guildID: 1, membroID: 1, data: -1 });

module.exports = {
	kickconfig: mongoose.models.kickconfig || mongoose.model("kickconfig", schemaConfig),
	kicks: mongoose.models.kicks || mongoose.model("kicks", schemaKicks),
};
