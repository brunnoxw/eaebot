const fs = require("fs");
const path = require("path");
const { Events } = require("discord.js");
require("../utils/functions");
module.exports = async (client) => {
  const basePath = path.join(__dirname, "../..");
  try {
    const slashDir = path.join(basePath, "src", "comandos", "slash");
    const slashCategorias = fs.readdirSync(slashDir);
    const arrayOfSlashCommands = [];
    for (const categoria of slashCategorias) {
      const comandos = fs
        .readdirSync(path.join(slashDir, categoria))
        .filter((file) => file.endsWith(".js"));
      for (const cmd of comandos) {
        const comandoPath = path.join(slashDir, categoria, cmd);
        delete require.cache[require.resolve(comandoPath)];
        const comando = require(comandoPath);
        if (comando.name) {
          comando.__categoria = categoria;
          client.commands.set(comando.name, comando);
          arrayOfSlashCommands.push(comando);
        }
      }
    }

    const contextDir = path.join(basePath, "src", "comandos", "context");
    if (fs.existsSync(contextDir)) {
      const contextCategorias = fs.readdirSync(contextDir).filter((item) => {
        const itemPath = path.join(contextDir, item);
        return fs.statSync(itemPath).isDirectory();
      });
      let contextCount = 0;
      for (const categoria of contextCategorias) {
        const comandos = fs
          .readdirSync(path.join(contextDir, categoria))
          .filter((file) => file.endsWith(".js"));
        for (const cmd of comandos) {
          const comandoPath = path.join(contextDir, categoria, cmd);
          delete require.cache[require.resolve(comandoPath)];
          const comando = require(comandoPath);
          if (comando.name && comando.type) {
            comando.__categoria = categoria;
            client.commands.set(comando.name, comando);
            arrayOfSlashCommands.push(comando);
            contextCount++;
          }
        }
      }
      if (contextCount > 0) {
        console.log(
          `${ok} ${contextCount} comando${
            contextCount > 1 ? "s" : ""
          } de contexto carregado${contextCount > 1 ? "s" : ""}.`
        );
      }
    }

    client.once(Events.ClientReady, async () => {
      try {
        await client.guilds.cache
          .get(process.env.ID_SERVIDOR)
          .commands.set(arrayOfSlashCommands);
        console.log(
          `${ok} ${client.commands.size} comando${
            client.commands.size > 1 ? "s" : ""
          } (slash + context) carregado${client.commands.size > 1 ? "s" : ""}.`
        );
      } catch (e) {
        console.log(
          `${erro} Erro ao registrar comandos (slash + context): ${e.message}`
        );
      }
    });
  } catch (e) {
    console.log(`${erro} Erro ao carregar comandos (slash): ${e.message}`);
  }
  try {
    const msgDir = path.join(basePath, "src", "comandos", "message");
    const msgCategorias = fs.readdirSync(msgDir);
    for (const categoria of msgCategorias) {
      const comandos = fs
        .readdirSync(path.join(msgDir, categoria))
        .filter((file) => file.endsWith(".js"));
      for (const cmd of comandos) {
        const comando = require(path.join(msgDir, categoria, cmd));
        if (comando.name) {
          comando.__categoria = categoria;
          client.mcommands.set(comando.name, comando);
          if (comando.aliases && Array.isArray(comando.aliases)) {
            comando.aliases.forEach((alias) =>
              client.aliases.set(alias, comando.name)
            );
          }
        }
      }
    }
    console.log(
      `${ok} ${client.mcommands.size} comando${
        client.mcommands.size > 1 ? "s" : ""
      } (msg) carregado${client.mcommands.size > 1 ? "s" : ""}.`
    );
  } catch (e) {
    console.log(e),
      console.log(`${erro} Erro ao carregar comandos (msg): ${e.message}.`);
  }
};
