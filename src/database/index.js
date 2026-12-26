const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");
const RESET = "\x1b[0m";
const AMARELO = "\x1b[33m";
const VERDE = "\x1b[32m";
const VERMELHO = "\x1b[31m";
const erro = `${VERMELHO}[❌]${RESET}`;
const ok = `${VERDE}[✅]${RESET}`;
const destaque = (texto) => `${AMARELO}${texto}${RESET}`;
mongoose.connection.on("error", (e) => {
	const motivos = {
		8000: "Credenciais inválidas",
		ECONNREFUSED: "Falta de internet",
	};
	console.log(
		`${erro} Erro ao conectar no Banco de Dados, motivo: ${destaque(motivos[e.code] || e.message)}.`
	);
	process.exit();
});
const { opcoesTls } = require("./tls");

function opcoesConexao() {
	const tls = opcoesTls(process.env.DATABASE);
	if (tls.erro) {
		console.log(`${erro} ${tls.erro}`);
		process.exit(1);
	}
	if (tls.certificado) {
		console.log(
			`${ok} Banco de Dados com TLS (${destaque(path.basename(tls.certificado))}).`
		);
	}
	return { maxPoolSize: 10, ...tls.opcoes };
}

module.exports = async (client) => {
	client.database = {};
	await mongoose.connect(process.env.DATABASE, opcoesConexao()).catch((e) => {
		console.log(
			`${erro} Não foi possível conectar no Banco de Dados: ${destaque(e.message)}.`
		);
		process.exit(1);
	});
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
					console.log(
						`${ok} Modelo ${destaque(modelClass.modelName)} carregado.`
					);
				}
			}
		} else {
			if (model && model.modelName) {
				client.database[model.modelName.toLowerCase()] = model;
				console.log(`${ok} Modelo ${destaque(model.modelName)} carregado.`);
			}
		}
	}
	console.clear();
	console.log(`\n  eae${AMARELO}/bot${RESET}\n`);
	console.log(`${ok} Banco de dados conectado.`);
};
