const mongoose = require("mongoose");

const schemaConfig = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		ativo: { type: Boolean, default: false },
		cargo: { type: String, default: "" },
		permissoes: [
			{
				_id: false,
				roleID: { type: String, required: true },
				max: { type: Number, default: 1 },
			},
		],
		canal_logs: { type: String, default: "" },
		bloqueados: { type: [String], default: [] },
		uma_por_pessoa: { type: Boolean, default: true },
		remover_ao_sair: { type: Boolean, default: true },
		remover_ao_perder_permissao: { type: Boolean, default: true },
		anuncio: {
			ativo: { type: Boolean, default: false },
			canal: { type: String, default: "" },
			mensagem: { type: mongoose.Schema.Types.Mixed, default: null },
		},
		mensagem_minhas: { type: mongoose.Schema.Types.Mixed, default: null },
		mensagem_remover: { type: mongoose.Schema.Types.Mixed, default: null },
		painel: {
			canal: { type: String, default: "" },
			message_id: { type: String, default: "" },
			mensagem: { type: mongoose.Schema.Types.Mixed, default: null },
		},
	},
	{ timestamps: true, minimize: false }
);

const schemaMembro = new mongoose.Schema(
	{
		guildID: { type: String, required: true },
		executorID: { type: String, required: true },
		membroID: { type: String, required: true },
		roleID: { type: String, required: true },
		data: { type: Date, default: Date.now },
	},
	{ timestamps: true }
);
schemaMembro.index({ guildID: 1, executorID: 1 });
schemaMembro.index({ guildID: 1, membroID: 1 });

module.exports = {
	primeiradamaconfig: mongoose.models.primeiradamaconfig || mongoose.model("primeiradamaconfig", schemaConfig),
	primeiradamamembros: mongoose.models.primeiradamamembros || mongoose.model("primeiradamamembros", schemaMembro),
};
