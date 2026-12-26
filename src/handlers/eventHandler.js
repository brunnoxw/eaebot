const fs = require("fs");
const path = require("path");

module.exports = (client) => {
	const basePath = path.join(__dirname, "../..");

	const eventosDir = path.join(basePath, "src", "eventos");
	const arquivos = fs
		.readdirSync(eventosDir)
		.filter((file) => file.endsWith(".js"));

	client.events = new Map();

	for (const arquivo of arquivos) {
		try {
			const evento = require(path.join(eventosDir, arquivo));

			if (!evento.name || typeof evento.execute !== "function") {
				console.log(`${erro} Evento inválido: ${destaque(arquivo)}.`);
				continue;
			}

			if (evento.once) {
				client.once(evento.name, (...args) => evento.execute(client, ...args));
			} else {
				client.on(evento.name, (...args) => evento.execute(client, ...args));
			}

			client.events.set(evento.name, evento);
		} catch (e) {
			console.log(
				`${erro} Falha ao carregar o evento ${destaque(arquivo)}: ${e.message}`
			);
		}
	}

	console.log(`${ok} ${client.events.size} eventos carregados.`);
};
