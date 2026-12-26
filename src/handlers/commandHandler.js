const fs = require("fs");
const path = require("path");
const { Events } = require("discord.js");
require("../utils/functions");
const { log, passo } = require("../terminal");
module.exports = async (client) => {
  const basePath = path.join(__dirname, "../..");
  passo("comandos").andando("carregando");
  let passaram = true;
  const falhou = (titulo, e) => {
    passaram = false;
    passo("comandos").falhou("erro ao carregar");
    log.erro("comandos", titulo, e);
  };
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
          }
        }
      }
    }

    client.once(Events.ClientReady, async () => {
      try {
        await client.guilds.cache
          .get(process.env.ID_SERVIDOR)
          .commands.set(arrayOfSlashCommands);
        if (passaram) passo("comandos").ok(`${client.commands.size} no Discord, ${client.mcommands.size} de prefixo`);
      } catch (e) {
        passo("comandos").falhou("não registrou no Discord");
        log.erro("comandos", "Erro ao registrar os comandos no Discord", e);
      }
    });
  } catch (e) {
    falhou("Erro ao carregar os comandos de barra", e);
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
  } catch (e) {
    falhou("Erro ao carregar os comandos de prefixo", e);
  }
};
