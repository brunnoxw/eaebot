const mongoose = require("mongoose");
const UsuarioVipSchema = new mongoose.Schema(
	{
		userID: { type: String, required: true },
		username: { type: String, required: true },
		avatar: { type: String },
		tipoVip: { type: String, required: true },
		dataInicio: { type: Date, required: true, default: Date.now },
		dataFim: { type: Date, required: true },
		ativo: { type: Boolean, default: true },
		renovacoes: { type: Number, default: 0 },
		adicionadoPor: { type: String },
		motivoRemocao: { type: String },
		dataRemocao: { type: Date },
	},
	{
		timestamps: true,
	}
);
const TipoVipSchema = new mongoose.Schema({
	nome: { type: String, required: true },
	categoria: { type: String, required: true },
	cargoSeparador: { type: String },
	atribuirCargo: { type: Boolean, default: false },
	cargoVip: { type: String },
	diasPadrao: { type: Number, required: true, min: 1 },
	status: { type: String, enum: ["Ativo", "Inativo"], default: "Ativo" },
	icone: { type: String },
	cor: { type: String },
	ordem: { type: Number, default: 0 },
});

const VipSchema = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		configuracoes: {
			ativo: { type: Boolean, default: false },
			canalLogs: { type: String },
			notificarExpiracao: { type: Boolean, default: true },
			diasAvisoExpiracao: { type: Number, default: 3, min: 1, max: 30 },
			removerCargoExpirado: { type: Boolean, default: true },
			mensagemBoasVindas: {
				type: String,
				default: "Parabéns! Você agora é um membro VIP!",
			},
			mensagemExpiracao: {
				type: String,
				default: "Seu VIP expirou. Obrigado por ter sido um membro VIP!",
			},
			cargosAutorizados: [{ type: String }],
		},
		iconesCargoCustomizados: [
			{
				cargoID: { type: String, required: true },
				icone: { type: String, required: true },
				posicao: {
					type: String,
					enum: ["esquerda", "direita"],
					default: "esquerda",
				},
			},
		],
		tiposVip: [TipoVipSchema],
		usuariosVip: [UsuarioVipSchema],
	},
	{
		timestamps: true,
	}
);
VipSchema.index({ "usuariosVip.userID": 1 });
VipSchema.index({ "usuariosVip.dataFim": 1 });
VipSchema.index({ "usuariosVip.ativo": 1 });
VipSchema.methods.adicionarUsuarioVip = function (dadosUsuario) {
	this.usuariosVip = this.usuariosVip.filter(
		(vip) => vip.userID !== dadosUsuario.userID
	);
	this.usuariosVip.push(dadosUsuario);
	return this.save();
};
VipSchema.methods.removerUsuarioVip = function (userID, motivo = null) {
	const vip = this.usuariosVip.find(
		(vip) => vip.userID === userID && vip.ativo
	);
	if (vip) {
		vip.ativo = false;
		vip.motivoRemocao = motivo;
		vip.dataRemocao = new Date();
	}
	return this.save();
};
VipSchema.methods.renovarVip = function (userID, novaDataFim) {
	const vip = this.usuariosVip.find(
		(vip) => vip.userID === userID && vip.ativo
	);
	if (vip) {
		vip.dataFim = novaDataFim;
		vip.renovacoes += 1;
	}
	return this.save();
};
VipSchema.methods.getVipsExpirandoEm = function (dias) {
	const dataLimite = new Date();
	dataLimite.setDate(dataLimite.getDate() + dias);
	return this.usuariosVip.filter(
		(vip) => vip.ativo && vip.dataFim <= dataLimite && vip.dataFim > new Date()
	);
};
VipSchema.methods.getVipsExpirados = function () {
	return this.usuariosVip.filter(
		(vip) => vip.ativo && vip.dataFim <= new Date()
	);
};
module.exports = mongoose.models.Vip || mongoose.model("Vip", VipSchema);
