const mongoose = require("mongoose");

const schemaProtecaoCargosConfig = new mongoose.Schema({
	guildID: { type: String, required: true, unique: true },
	ativo: { type: Boolean, default: false },
	canal_logs: { type: String, default: null },
	cargos_admin: { type: Array, default: [] },
	isentos: { type: [String], default: [] },
	cargos_protegidos: { type: Array, default: [] },
	remover_cargos_autor: { type: Boolean, default: false },
	punicao_cargos: {
		modo: {
			type: String,
			enum: ["todos_exceto", "selecionados"],
			default: "todos_exceto",
		},
		cargos: { type: [String], default: [] },
	},
	avisos: {
		ativo: { type: Boolean, default: true },
		maximo: { type: Number, default: 3 },
		expira_minutos: { type: Number },
		expira_dias: { type: Number },
	},
	cargos_configurados: {
		type: [
			{
				cargoID: String,
				pode_adicionar: { type: Array, default: [] },
			},
		],
	},
});

module.exports = {
	protecaocargosconfig:
		mongoose.models.protecaocargosconfig ||
		mongoose.model("protecaocargosconfig", schemaProtecaoCargosConfig),
};
