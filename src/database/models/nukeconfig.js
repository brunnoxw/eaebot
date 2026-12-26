const mongoose = require("mongoose");

const schemaNukeConfig = new mongoose.Schema({
	guildID: { type: String, required: true },
	ativo: { type: Boolean, default: false },
	verificar_categoria: { type: Boolean, default: false },
	categorias_nukes_permitidos: { type: Array, default: [] },
	perm: {
		usuarios_permitidos: { type: Array, default: [] },
		cargos_permitidos: { type: Array, default: [] },
	},
});

module.exports = {
	nukeconfig:
		mongoose.models.nukeconfig ||
		mongoose.model("nukeconfig", schemaNukeConfig),
};
