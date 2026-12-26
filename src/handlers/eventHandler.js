const fs = require("fs");
const path = require("path");
const { log } = require("../terminal");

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
				log.erro("bot", `O evento ${arquivo} não tem name ou execute`);
				continue;
			}

			if (evento.once) {
				client.once(evento.name, (...args) => evento.execute(client, ...args));
			} else {
				client.on(evento.name, (...args) => evento.execute(client, ...args));
			}

			client.events.set(evento.name, evento);
		} catch (e) {
			log.erro("bot", `Não consegui carregar o evento ${arquivo}`, e);
		}
	}

	log.detalhe("bot", `${arquivos.length} arquivos de eventos carregados`);
};
