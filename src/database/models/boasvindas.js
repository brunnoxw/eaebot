const mongoose = require("mongoose");

const card = (padrao) => ({ type: mongoose.Schema.Types.Mixed, default: () => ({ ...padrao }) });

const schemaBoasVindas = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		ignorar_bots: { type: Boolean, default: true },
		entrada: {
			ativo: { type: Boolean, default: false },
			canal: { type: String, default: "" },
			mensagem: { type: mongoose.Schema.Types.Mixed, default: null },
			apagar_apos: { type: Number, default: 0 },
			card: card({ titulo: "BEM-VINDO(A)", subtitulo: "Agora somos {membros} membros", selo: "Membro #{membro_numero}" }),
		},
		dm: {
			ativo: { type: Boolean, default: false },
			mensagem: { type: mongoose.Schema.Types.Mixed, default: null },
		},
		saida: {
			ativo: { type: Boolean, default: false },
			canal: { type: String, default: "" },
			mensagem: { type: mongoose.Schema.Types.Mixed, default: null },
			card: card({ titulo: "ATÉ LOGO", subtitulo: "Agora somos {membros} membros", selo: "" }),
		},
		estatisticas: {
			entradas: { type: Number, default: 0 },
			saidas: { type: Number, default: 0 },
		},
	},
	{ timestamps: true, minimize: false }
);

module.exports = {
	boasvindas: mongoose.models.boasvindas || mongoose.model("boasvindas", schemaBoasVindas),
};
