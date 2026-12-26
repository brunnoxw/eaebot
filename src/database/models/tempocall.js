const mongoose = require("mongoose");

const schemaTempoCallConfig = new mongoose.Schema({
	guildID: { type: String, required: true, unique: true },
	ativo: { type: Boolean, default: false },
	cargos_que_contam_tempo: { type: Array, default: [] },
	categorias_que_contam_tempo: { type: Array, default: [] },
	canais_ignorados: { type: [String], default: [] },
	ignorar_afk: { type: Boolean, default: false },
	contar_mutado: { type: Boolean, default: true },
	contar_ensurdecido: { type: Boolean, default: true },
	minimo_pessoas: { type: Number, default: 1 },
	reset_automatico: {
		ativo: { type: Boolean, default: false },
		tipo: { type: String, default: null },
		dia_semana: { type: Number, default: null },
		intervalo_dias: { type: Number, default: null },
		ultimo_reset: { type: Date, default: null },
	},
	metas: {
		ativo: { type: Boolean, default: false },
		periodo: { type: String, enum: ["semanal", "mensal", "total"], default: "semanal" },
		inicio_semana: { type: Number, default: 1 },
		modo: { type: String, enum: ["horas", "degraus"], default: "horas" },
		ao_virar: { type: String, enum: ["manter", "rebaixar", "zerar"], default: "manter" },
		acumular: { type: Boolean, default: false },
		canal: { type: String, default: "" },
		avisar_dm: { type: Boolean, default: false },
		mensagem: { type: mongoose.Schema.Types.Mixed, default: null },
		lista: [{ _id: false, nome: String, horas: Number, cargo: String }],
		periodo_atual: { type: String, default: "" },
	},
	rankingChannelId: { type: String, default: null },
	rankingMessageId: { type: String, default: null },
	ranking_intervalo_min: { type: Number, default: 5 },
	ranking_mensagem: { type: mongoose.Schema.Types.Mixed, default: null },
	perfil_mensagem: { type: mongoose.Schema.Types.Mixed, default: null },
	visual: { type: mongoose.Schema.Types.Mixed, default: null },
});

const schemaTempoCall = new mongoose.Schema({
	userID: { type: String, required: true },
	guildID: { type: String, required: true },
	tempo_total_call: { type: Number, default: 0 },
	tempo_muted: { type: Number, default: 0 },
	tempo_deafened: { type: Number, default: 0 },

	ultima_call: {
		callID: { type: String, default: null },
		entrou_em: { type: Date, default: null },
		saiu_em: { type: Date, default: null },
		tempo_na_call: { type: Number, default: 0 },
		tempo_muted: { type: Number, default: 0 },
		tempo_deafened: { type: Number, default: 0 },
	},

	call_atual: {
		callID: { type: String, default: null },
		entrou_em: { type: Date, default: null },
		atualizado_em: { type: Date, default: null },
		tempo_muted: { type: Number, default: 0 },
		tempo_deafened: { type: Number, default: 0 },
	},
});
schemaTempoCall.index({ guildID: 1, tempo_total_call: -1 });

const schemaPeriodo = new mongoose.Schema(
	{
		guildID: { type: String, required: true },
		userID: { type: String, required: true },
		periodo: { type: String, required: true },
		tempo: { type: Number, default: 0 },
		mutado: { type: Number, default: 0 },
		surdo: { type: Number, default: 0 },
		subiu: { type: Boolean, default: false },
		expiraEm: { type: Date, default: null },
	},
	{ timestamps: false }
);
schemaPeriodo.index({ guildID: 1, periodo: 1, userID: 1 }, { unique: true });
schemaPeriodo.index({ guildID: 1, periodo: 1, tempo: -1 });
schemaPeriodo.index({ expiraEm: 1 }, { expireAfterSeconds: 0 });

schemaTempoCallConfig.statics.obterConfig = async function (guildID) {
	return this.findOneAndUpdate({ guildID }, { $setOnInsert: { guildID } }, { upsert: true, new: true, setDefaultsOnInsert: true });
};

module.exports = {
	tempocallconfig: mongoose.models.tempocallconfig || mongoose.model("tempocallconfig", schemaTempoCallConfig),
	tempocall: mongoose.models.tempocall || mongoose.model("tempocall", schemaTempoCall),
	tempocallperiodo: mongoose.models.tempocallperiodo || mongoose.model("tempocallperiodo", schemaPeriodo),
};
