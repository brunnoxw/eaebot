const mongoose = require("mongoose");
const FamiliaConfigSchema = new mongoose.Schema(
	{
		guildID: {
			type: String,
			required: true,
			unique: true,
		},
		categoriaCall: {
			type: String,
			default: null,
		},
		limiteCall: {
			type: Number,
			default: 10,
			min: 1,
			max: 99,
		},
		corCargo: {
			type: String,
			default: "#5865f2",
		},
		canalLogs: { type: String, default: null },
		rankingChannelId: {
			type: String,
			default: null,
		},
		rankingMessageId: {
			type: String,
			default: null,
		},
	},
	{
		timestamps: true,
		collection: "familia_configs",
	}
);
FamiliaConfigSchema.statics.obterConfig = async function (guildID) {
	let config = await this.findOne({ guildID });
	if (!config) {
		config = new this({ guildID });
		await config.save();
	}
	return config;
};
module.exports =
	mongoose.models.FamiliaConfig ||
	mongoose.model("FamiliaConfig", FamiliaConfigSchema);
