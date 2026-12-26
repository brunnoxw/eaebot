const mongoose = require("mongoose");

const ACOES_ANTINUKE = [
	"cargo_criar",
	"cargo_excluir",
	"cargo_editar",
	"canal_criar",
	"canal_excluir",
	"canal_editar",
	"canal_permissoes",
	"figurinha_criar",
];

const PUNICOES_ANTINUKE = ["nenhuma", "remover_cargos", "castigo", "expulsar", "banir"];

const entradaWhitelist = new mongoose.Schema(
	{
		id: { type: String, required: true },
		acoes: { type: [String], default: [] },
	},
	{ _id: false }
);

const schemaAntiNukeConfig = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		ativo: { type: Boolean, default: false },
		protecoes: {
			cargo_criar: { type: Boolean, default: false },
			cargo_excluir: { type: Boolean, default: true },
			cargo_editar: { type: Boolean, default: true },
			canal_criar: { type: Boolean, default: false },
			canal_excluir: { type: Boolean, default: true },
			canal_editar: { type: Boolean, default: true },
			canal_permissoes: { type: Boolean, default: true },
			figurinha_criar: { type: Boolean, default: false },
		},
		whitelist: {
			usuarios: { type: [entradaWhitelist], default: [] },
			cargos: { type: [entradaWhitelist], default: [] },
		},
		punicao: {
			tipo: { type: String, enum: PUNICOES_ANTINUKE, default: "remover_cargos" },
			castigo_minutos: { type: Number, default: 60, min: 1, max: 40320 },
		},
	},
	{ timestamps: true }
);

module.exports = {
	ACOES_ANTINUKE,
	PUNICOES_ANTINUKE,
	antinukeconfig:
		mongoose.models.antinukeconfig || mongoose.model("antinukeconfig", schemaAntiNukeConfig),
};
