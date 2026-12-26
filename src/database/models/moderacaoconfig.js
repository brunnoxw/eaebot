const mongoose = require("mongoose");

const PUNICOES = ["delete", "timeout", "kick", "ban"];

const regraBase = (extra = {}, padrao = {}) => ({
	ativo: { type: Boolean, default: padrao.ativo ?? false },
	punicao: { type: String, enum: PUNICOES, default: padrao.punicao ?? "delete" },
	avisos: { type: Number, default: padrao.avisos ?? 2, min: 0, max: 20 },
	duracao_timeout: { type: Number, default: 10, min: 1, max: 40320 },
	canais_permitidos: { type: [String], default: [] },
	cargos_imunes: { type: [String], default: [] },
	...extra,
});

const schema = new mongoose.Schema({
	guildID: { type: String, required: true, unique: true },
	ativo: { type: Boolean, default: true },
	logs: {
		ativo: { type: Boolean, default: true },
		canal: { type: String, default: null },
	},
	cargos_imunes: { type: [String], default: [] },
	regras: {
		anti_spam: regraBase(
			{
				max_mensagens: { type: Number, default: 5, min: 2, max: 50 },
				periodo: { type: Number, default: 5, min: 1, max: 120 },
			},
			{ punicao: "timeout", avisos: 0 }
		),
		anti_convites: regraBase(
			{ permitir_proprios: { type: Boolean, default: true } },
			{ ativo: true, punicao: "delete", avisos: 2 }
		),
		emojis: regraBase({ limite: { type: Number, default: 10, min: 1, max: 100 } }),
		anti_links: regraBase({
			links_permitidos: {
				type: [String],
				default: ["tenor.com", "giphy.com", "youtube.com", "youtu.be", "spotify.com"],
			},
		}),
		anti_mencoes: regraBase({ limite: { type: Number, default: 5, min: 1, max: 50 } }),
		duplicado: regraBase({ seguidas: { type: Number, default: 3, min: 2, max: 20 } }),
		caps: regraBase({
			porcentagem: { type: Number, default: 70, min: 10, max: 100 },
			minimo_letras: { type: Number, default: 10, min: 1, max: 200 },
		}),
		zalgo: regraBase(),
		palavras: regraBase({
			regex_patterns: { type: [String], default: [] },
			lista: {
				type: [
					{
						_id: false,
						palavra: { type: String, required: true },
						punicao: { type: String, enum: [...PUNICOES, null], default: null },
						avisos: { type: Number, default: null },
					},
				],
				default: [],
			},
		}),
	},
	estatisticas: {
		dia: { type: String, default: null },
		acoes: { type: Number, default: 0 },
		punidos: { type: [String], default: [] },
	},
});

module.exports = {
	moderacaoconfig:
		mongoose.models.moderacaoconfig || mongoose.model("moderacaoconfig", schema),
	PUNICOES,
};
