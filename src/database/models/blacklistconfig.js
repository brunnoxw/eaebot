const mongoose = require("mongoose");

const schemaBlacklist = new mongoose.Schema({
	guildID: { type: String, required: true },
	membroID: { type: String, required: true },
	autorID: { type: String, required: true },
	motivo: { type: String, required: true },
	data: { type: Date, default: Date.now },
});

const schemaBlacklistConfig = new mongoose.Schema({
	guildID: { type: String, required: true },
	ativo: { type: Boolean, default: false },
	users_perm_bl: [
		{
			userID: { type: String, required: true },
			setado_por: { type: String, required: true },
			data: { type: Date, default: Date.now },
		},
	],
	perms_gerenciar_bl: {
		cargos_permitidos: [{ type: String }],
		usuarios_permitidos: [{ type: String }],
	},
	logs: {
		ativo: { type: Boolean, default: false },
		canal_logs: { type: String, default: "" },
		webhook_logs_bl: { type: String, default: "" },
	},
});

module.exports = {
	blacklistconfig:
		mongoose.models.blacklistconfig ||
		mongoose.model("blacklistconfig", schemaBlacklistConfig),
	blacklist:
		mongoose.models.blacklist || mongoose.model("blacklist", schemaBlacklist),
};
