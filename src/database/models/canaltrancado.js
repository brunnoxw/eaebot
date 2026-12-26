const mongoose = require("mongoose");

const schema = new mongoose.Schema({
	guildID: { type: String, required: true },
	canalID: { type: String, required: true, unique: true },
	todos: { type: Boolean, default: null },
	cargos: { type: [String], default: [] },
	em: { type: Date, default: Date.now },
});

module.exports = mongoose.models.canaltrancado || mongoose.model("canaltrancado", schema);
