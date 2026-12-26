const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");
const { log, passo, parar } = require("../terminal");
let conectado = false;
mongoose.connection.on("disconnected", () => conectado && log.aviso("banco", "A conexão com o banco caiu, tentando de novo"));
mongoose.connection.on("reconnected", () => log.info("banco", "Conexão com o banco restabelecida"));
mongoose.connection.on("error", (e) => {
	if (conectado) return log.erro("banco", "Erro na conexão com o banco", e);
	parar({ sistema: "banco", etapa: "banco", titulo: "Não consegui conectar no banco", erro: e, tentarDeNovo: ![18, 8000].includes(e.code) });
});
const { opcoesTls } = require("./tls");

function opcoesConexao() {
	const tls = opcoesTls(process.env.DATABASE);
	if (tls.erro) {
		parar({ sistema: "banco", etapa: "banco", titulo: tls.erro });
	}
	if (tls.certificado) log.detalhe("banco", `Usando o certificado ${path.basename(tls.certificado)}`);
	return { maxPoolSize: 10, ...tls.opcoes };
}

module.exports = async (client) => {
	client.database = {};
	passo("banco").andando("conectando");
	await mongoose.connect(process.env.DATABASE, opcoesConexao()).catch((e) => {
		parar({ sistema: "banco", etapa: "banco", titulo: "Não consegui conectar no banco", erro: e, tentarDeNovo: ![18, 8000].includes(e.code) });
	});
	conectado = true;
	const modelsPath = path.join(__dirname, "models");
	const models = fs
		.readdirSync(path.join(__dirname, "models"))
		.filter((file) => file.endsWith(".js"));
	for (const arq of models) {
		const model = require(path.join(modelsPath, arq));
		if (typeof model === "object" && !model.modelName) {
			for (const [key, modelClass] of Object.entries(model)) {
				if (modelClass && modelClass.modelName) {
					client.database[modelClass.modelName.toLowerCase()] = modelClass;
				}
			}
		} else {
			if (model && model.modelName) {
				client.database[model.modelName.toLowerCase()] = model;
			}
		}
	}
	passo("banco").ok(`${Object.keys(client.database).length} coleções`);
};
