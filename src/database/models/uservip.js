const mongoose = require("mongoose");
const UserVipSchema = new mongoose.Schema(
	{
		userID: {
			type: String,
			required: true,
			index: true,
		},
		guildID: {
			type: String,
			required: true,
			index: true,
		},
		tipoVip: {
			type: String,
			required: true,
		},
		dataInicio: {
			type: Date,
			required: true,
			default: Date.now,
		},
		dataFim: {
			type: Date,
			required: true,
			index: true,
		},
		adicionadoPor: {
			type: String,
			required: true,
		},
		ativo: {
			type: Boolean,
			default: true,
			index: true,
		},
		username: { type: String, default: "" },
		avatar: { type: String, default: "" },
		renovacoes: { type: Number, default: 0 },
		cargosDados: { type: [String], default: [] },
		avisadoExpiracao: { type: Boolean, default: false },
		motivoRemocao: { type: String, default: "" },
		dataRemocao: { type: Date, default: null },
		removidoPor: { type: String, default: "" },
		call: {
			id: String,
			nome: String,
		},
		cargo: {
			id: String,
			nome: String,
			emoji: String,
		},
	},
	{
		timestamps: true,
	}
);
UserVipSchema.index({ userID: 1, guildID: 1 });
UserVipSchema.index({ guildID: 1, ativo: 1, dataFim: 1 });
UserVipSchema.statics.buscarVipsExpirados = async function (guildID) {
	return this.find({
		guildID: guildID,
		ativo: true,
		dataFim: { $lte: new Date() },
	});
};
module.exports =
	mongoose.models.UserVip || mongoose.model("UserVip", UserVipSchema);
