const mongoose = require("mongoose");

const schemaConfig = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		ativo: { type: Boolean, default: false },
		avisos: {
			ativo: { type: Boolean, default: true },
			maximo: { type: Number, default: 1, min: 1, max: 20 },
			expira_minutos: { type: Number, min: 0, max: 525600 },
			expira_dias: { type: Number },
		},
		cargos_mantidos: { type: [String], default: [] },
		whitelist: {
			usuarios: { type: [String], default: [] },
			cargos: { type: [String], default: [] },
		},
		canais_ignorados: { type: [String], default: [] },
	},
	{ timestamps: true }
);

const schemaAvisos = new mongoose.Schema(
	{
		guildID: { type: String, required: true },
		userID: { type: String, required: true },
		avisos: { type: Number, default: 0 },
		ultimo_aviso: { type: Date, default: null },
		total_desconexoes: { type: Number, default: 0 },
		total_punicoes: { type: Number, default: 0 },
		ultima_punicao: { type: Date, default: null },
	},
	{ timestamps: true }
);
schemaAvisos.index({ guildID: 1, userID: 1 }, { unique: true });

const modelo = (nome, schema) => mongoose.models[nome] || mongoose.model(nome, schema);

module.exports = {
	protecaodisconnectconfig: modelo("protecaodisconnectconfig", schemaConfig),
	protecaodisconnectavisos: modelo("protecaodisconnectavisos", schemaAvisos),
	protecaomoverconfig: modelo("protecaomoverconfig", schemaConfig),
	protecaomoveravisos: modelo("protecaomoveravisos", schemaAvisos),
	protecaosilenciarconfig: modelo("protecaosilenciarconfig", schemaConfig),
	protecaosilenciaravisos: modelo("protecaosilenciaravisos", schemaAvisos),
	protecaoensurdecerconfig: modelo("protecaoensurdecerconfig", schemaConfig),
	protecaoensurdeceravisos: modelo("protecaoensurdeceravisos", schemaAvisos),
};
