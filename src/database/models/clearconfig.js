const mongoose = require("mongoose");

const schemaClearConfig = new mongoose.Schema({
	guildID: { type: String, required: true },
	ativo: { type: Boolean, default: true },
	usarPrefix: { type: Boolean, default: true },
	frasesCustomizadas: { type: Array, default: [] },
	apagarMensagem: { type: Boolean, default: false },
});

module.exports = {
	clearconfig:
		mongoose.models.clearconfig ||
		mongoose.model("clearconfig", schemaClearConfig),
};
