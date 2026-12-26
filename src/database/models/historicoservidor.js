const mongoose = require("mongoose");

const schemaHistoricoServidor = new mongoose.Schema({
	guildID: { type: String, required: true },
	data: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 35 },
	membros: { type: Number, default: 0 },
	online: { type: Number, default: null },
	emCall: { type: Number, default: 0 },
});

schemaHistoricoServidor.index({ guildID: 1, data: -1 });

module.exports =
	mongoose.models.historicoservidor ||
	mongoose.model("historicoservidor", schemaHistoricoServidor);
