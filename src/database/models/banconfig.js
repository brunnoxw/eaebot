const mongoose = require("mongoose");

const schemaBanconfig = new mongoose.Schema({
	guildID: { type: String, required: true },
	ativo: { type: Boolean, default: false },
	config: {
		limite_infinito: { type: Boolean, default: false },
		cargos_perm_ban_antiban: [{ type: String }],
		cargo_antiban: { type: String, default: "" },
		logs: {
			logs_ativo: { type: Boolean, default: false },
			webhook_logs_ban: { type: String, default: "" },
		},
		proxy: {
			ativo: { type: Boolean, default: false },
			servidor_proxy_invite: { type: String, default: "" },
		},
	},
});

const schemaLimites = new mongoose.Schema({
	guildID: { type: String, required: true },
	ultimo_reset: { type: Date, default: Date.now },
	dias_reset: { type: Number, default: 7 },
	cargos: [
		{
			cargoID: { type: String },
			maximo: { type: String },
		},
	],
	resets: [
		{
			_id: false,
			userID: { type: String },
			data: { type: Date, default: Date.now },
			por: { type: String, default: null },
		},
	],
	historico_resets: [
		{
			_id: false,
			tipo: { type: String, enum: ["usuario", "todos", "automatico"] },
			userID: { type: String, default: null },
			por: { type: String, default: null },
			data: { type: Date, default: Date.now },
			quantidade: { type: Number, default: 1 },
		},
	],
	bans_manuais: {
		contar: { type: Boolean, default: true },
		bloquear: { type: Boolean, default: true },
	},
	punicao_excesso: {
		tipo: {
			type: String,
			enum: ["nenhuma", "remover_cargos", "castigo"],
			default: "nenhuma",
		},
		castigo_minutos: { type: Number, default: 60 },
	},
});

const schemaBans = new mongoose.Schema({
	guildID: { type: String, required: true },
	executorID: { type: String, required: true },
	membroID: { type: String, required: true },
	motivo: { type: String, required: true },
	data: { type: Date, default: Date.now },
	data_unban: { type: Date, default: null },
	desbanido_por: { type: String, default: "" },
	origem: { type: String, default: "comando" },
	desfeito: { type: Boolean, default: false },
});
schemaBans.index({ guildID: 1, executorID: 1, data: -1 });

module.exports = {
	limites: mongoose.models.limites || mongoose.model("limites", schemaLimites),
	banconfig:
		mongoose.models.banconfig || mongoose.model("banconfig", schemaBanconfig),
	bans: mongoose.models.bans || mongoose.model("bans", schemaBans),
};
