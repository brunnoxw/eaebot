const mongoose = require("mongoose");
const Bot = new mongoose.Schema(
	{
		botId: { type: String, required: true, unique: true },
		nome: { type: String, default: "" },
		avatar: { type: String, default: "" },
		cor_embed: { type: String, default: process.env.COR_EMBED || "#FFFFFF" },
		descricao: {
			type: String,
			default: "Um bot avançado para gerenciamento de servidores Discord",
		},
		prefixo: { type: String, default: "!" },
		idioma: {
			type: String,
			default: "pt-BR",
			enum: ["pt-BR", "en-US", "es-ES"],
		},
		fuso_horario: { type: String, default: "America/Sao_Paulo" },
		deletar_mensagem_usuario: { type: Boolean, default: true },
		permitir_slash_commands: { type: Boolean, default: true },
		status_tipo: {
			type: String,
			default: "playing",
			enum: ["playing", "streaming", "listening", "watching", "competing"],
		},
		status_mensagens: [
			{
				type: String,
				default: ["Gerenciando seu servidor Discord"],
			},
		],
		cor_embed: { type: String, default: "#FFFFFF" },
		atualizacao: {
			dm: { type: Boolean, default: true },
			ultima_dm: { type: Date, default: null },
		},
		ultima_atualizacao: { type: Date, default: Date.now },
	},
	{
		timestamps: true,
	}
);
Bot.pre("save", function (next) {
	this.ultima_atualizacao = new Date();
	next();
});
Bot.statics.obterConfig = async function (botId) {
	let config = await this.findOne({ botId });
	if (!config) {
		config = new this({
			botId,
			status_mensagens: ["Gerenciando seu servidor Discord"],
		});
		await config.save();
	}
	return config;
};
Bot.methods.atualizarConfig = async function (dados) {
	Object.assign(this, dados);
	this.ultima_atualizacao = new Date();
	return await this.save();
};
module.exports = mongoose.models.Bot || mongoose.model("Bot", Bot);
