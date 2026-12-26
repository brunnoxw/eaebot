const mongoose = require("mongoose");

const EmojisApp = new mongoose.Schema(
	{
		botId: { type: String, required: true },
		nome: { type: String, required: true },
		hash: { type: String, required: true },
		emojiId: { type: String, required: true },
	},
	{ timestamps: true }
);

EmojisApp.index({ botId: 1, nome: 1 }, { unique: true });

module.exports =
	mongoose.models.EmojisApp || mongoose.model("EmojisApp", EmojisApp);
