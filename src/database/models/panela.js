const mongoose = require("mongoose");
const schemaConfigPanela = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		logs_channel: { type: String, default: "" },
		admin: {
			remover_ao_sair: { type: Boolean, default: false },
			ativo: { type: Boolean, default: false },
			cargo_principal: { type: String, default: "" },
			permissoes: [
				{
					roleID: { type: String, required: true },
					max: { type: Number, default: 0 },
				},
			],
		},
		primeira_dama: {
			remover_ao_sair: { type: Boolean, default: true },
			ativo: { type: Boolean, default: false },
			cargo_principal: { type: String, default: "" },
			permissoes: [
				{
					roleID: { type: String, required: true },
					max: { type: Number, default: 0 },
				},
			],
		},
		pd_posse: {
			remover_ao_sair: { type: Boolean, default: true },
			ativo: { type: Boolean, default: false },
			cargo_principal: { type: String, default: "" },
			permissoes: [
				{
					roleID: { type: String, required: true },
					max: { type: Number, default: 0 },
				},
			],
		},
		anti_ban: {
			remover_ao_sair: { type: Boolean, default: true },
			ativo: { type: Boolean, default: false },
			cargo_principal: { type: String, default: "" },
			permissoes: [
				{
					roleID: { type: String, required: true },
					max: { type: Number, default: 0 },
				},
			],
		},
	},
	{ timestamps: true }
);

const schemaPanelaMembros = new mongoose.Schema(
	{
		guildID: { type: String, required: true },
		executorID: { type: String, required: true },
		membroID: { type: String, required: true },
		roleID: { type: String, required: true },
		tipo_panela: { type: String, required: true },
		data: { type: Date, default: Date.now },
	},
	{ timestamps: true }
);
module.exports = {
	configPanela:
		mongoose.models.configPanela ||
		mongoose.model("configPanela", schemaConfigPanela),
	panelaMembros:
		mongoose.models.panelaMembros ||
		mongoose.model("panelaMembros", schemaPanelaMembros),
};
