const mongoose = require("mongoose");

const schemaBotao = new mongoose.Schema(
	{
		chave: { type: String, required: true },
		rotulo: { type: String, default: "" },
		cargoID: { type: String, required: true },
		estilo: { type: String, enum: ["cinza", "azul", "verde", "vermelho"], default: "cinza" },
		emoji: {
			id: { type: String, default: "" },
			nome: { type: String, default: "" },
			animado: { type: Boolean, default: false },
		},
	},
	{ _id: false }
);

const schema = new mongoose.Schema(
	{
		guildID: { type: String, required: true, index: true },
		canalID: { type: String, required: true },
		mensagemID: { type: String, required: true },
		nome: { type: String, required: true },
		titulo: { type: String, default: "" },
		texto: { type: String, default: "" },
		imagem: { type: String, default: "" },
		cor: { type: String, default: "#FFFFFF" },
		modo: { type: String, enum: ["varios", "um"], default: "varios" },
		pode_remover: { type: Boolean, default: true },
		botoes: { type: [schemaBotao], default: [] },
		mensagemV2: { type: mongoose.Schema.Types.Mixed, default: null },
	},
	{ timestamps: true }
);

module.exports = {
	cargosbotao: mongoose.models.cargosbotao || mongoose.model("cargosbotao", schema),
};
