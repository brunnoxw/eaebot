const mongoose = require("mongoose");

const schemaCallControlConfig = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		ativo: { type: Boolean, default: false },
		cargos_perms_invadir: { type: Array, default: [] },
		categorias_calls_publicas: { type: Array, default: [] },
		limite_call_padrao: { type: Number, default: 5 },
		intervalo_limpeza_min: { type: Number, default: 30 },
	},
	{
		timestamps: true,
	}
);

const schemaCallControl = new mongoose.Schema(
	{
		guildID: { type: String, required: true },
		callID: { type: String, required: true },
		dono_call: { type: String, required: true },
		protecao_call: { type: Boolean, default: false },
		usuarios_permitidos: { type: Array, default: [] },
		usuarios_bloqueados: { type: Array, default: [] },
		status_call: { type: String, default: "" },
		criada: { type: Date, default: Date.now },
		call_ativa: { type: Boolean, default: false },
		painel_msg_id: { type: String, default: null },
	},
	{
		timestamps: true,
	}
);

module.exports = {
	callcontrolconfig:
		mongoose.models.callcontrolconfig ||
		mongoose.model("callcontrolconfig", schemaCallControlConfig),
	callcontrol:
		mongoose.models.callcontrol ||
		mongoose.model("callcontrol", schemaCallControl),
};
