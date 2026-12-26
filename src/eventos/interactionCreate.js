const {
  Events,
  ApplicationCommandOptionType,
  PermissionFlagsBits,
} = require("discord.js");
require("../utils/functions");
const { slashAtivo } = require("../utils/configBot");
const { ehDono } = require("../dashboard/rbac");
module.exports = {
  name: Events.InteractionCreate,
  async execute(client, interaction) {
    if (interaction.isChatInputCommand()) {
      const cmd = client.commands.get(interaction.commandName);
      if (!cmd)
        return interaction.reply({
          content: `\`${interaction.commandName}\` Comando não encontrado.`,
        });
      if (!slashAtivo() && !ehDono(interaction.user.id)) {
        return interaction
          .reply({
            content: "Os comandos slash estão desativados. Use o prefixo do bot.",
            ephemeral: true,
          })
          .catch(() => {});
      }
      const args = interaction.options.data
        .flatMap((opt) =>
          opt.type === ApplicationCommandOptionType.Subcommand
            ? [opt.name, ...(opt.options?.map((x) => x.value) || [])]
            : [opt.value]
        )
        .filter(Boolean);
      interaction.member = interaction.guild.members.cache.get(
        interaction.user.id
      );
      const checkPerms = async (member, perms, label) => {
        if (!member.permissions.has(perms || [])) {
          const keys = [].concat(perms || []);
          const translated = await Promise.all(
            keys.map(async (p) =>
              traduzir_pt(await getKeyByValue(PermissionFlagsBits, p))
            )
          );
          const final =
            translated.length > 2
              ? `${translated.slice(0, -1).join(", ")} ou ${translated.slice(
                  -1
                )}`
              : translated.join(" ou ");
          await interaction.reply({
            content: `${label} precisa de \`${final}\` para usar o comando \`${cmd.name}\`.`,
          });
          return true;
        }
      };
      const rbacCmd = await require("../dashboard/rbac").podeUsarComando(
        client,
        interaction.user.id,
        cmd,
        "app"
      );
      if (!rbacCmd.ok) {
        return interaction
          .reply({ content: `${rbacCmd.motivo}`, ephemeral: true })
          .catch(() => {});
      }
      if (
        await checkPerms(interaction.guild.members.me, cmd.botPermissions, "Eu")
      )
        return;
      if (
        !(rbacCmd.liberado && cmd.painelLibera) &&
        (await checkPerms(interaction.member, cmd.userPermissions, "Você"))
      )
        return;
      const devs = (process.env.DEVS || "").split(",").map((id) => id.trim());
      if (cmd.cooldown && !devs.includes(interaction.user.id)) {
        const restante = cooldown(interaction, cmd);
        if (restante) {
          return interaction
            .reply({
              content: `-# ${interaction.user}, aguarde **${restante.toFixed()}** segundos`,
              ephemeral: true,
            })
            .catch(() => {});
        }
      }
      try {
        await cmd.run(client, interaction, args);
      } catch (err) {
        console.log(
          `${erro} Erro ao executar o comando /${destaque(cmd.name)}: ${err.message}`
        );
        console.error(err);
        const payload = {
          content: "Ocorreu um erro ao processar o comando.",
          ephemeral: true,
        };
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(payload).catch(() => {});
        } else {
          await interaction.reply(payload).catch(() => {});
        }
      }
    }
    if (interaction.isAutocomplete()) {
      const cmd = client.commands.get(interaction.commandName);
      if (!cmd?.autocomplete) return interaction.respond([]).catch(() => {});
      try {
        const rbacCmd = await require("../dashboard/rbac").podeUsarComando(
          client,
          interaction.user.id,
          cmd,
          "app"
        );
        const member = interaction.guild?.members.cache.get(interaction.user.id);
        if (
          !rbacCmd.ok ||
          !member?.permissions.has(cmd.userPermissions || [])
        ) {
          return interaction.respond([]).catch(() => {});
        }
        await cmd.autocomplete(client, interaction);
      } catch (err) {
        console.error(`Erro no autocomplete de /${cmd.name}:`, err);
        await interaction.respond([]).catch(() => {});
      }
      return;
    }
    if (interaction.isButton()) {
      if (
        interaction.customId.startsWith("like_instagram_") ||
        interaction.customId.startsWith("comment_instagram_") ||
        interaction.customId.startsWith("view_comments_instagram_") ||
        interaction.customId.startsWith("like_comment_") ||
        interaction.customId.startsWith("comments_prev_") ||
        interaction.customId.startsWith("comments_next_") ||
        interaction.customId.startsWith("show_likes_") ||
        interaction.customId.startsWith("show_comments_") ||
        interaction.customId.startsWith("likes_prev_") ||
        interaction.customId.startsWith("likes_next_") ||
        interaction.customId.startsWith("back_to_menu_") ||
        interaction.customId.startsWith("show_socials_") ||
        interaction.customId.startsWith("show_instagram_profile_") ||
        interaction.customId.startsWith("show_tiktok_profile_") ||
        interaction.customId.startsWith("back_to_socials_menu_") ||
        interaction.customId.startsWith("insta_aprovar_") ||
        interaction.customId.startsWith("insta_recusar_")
      ) {
        try {
          const { handleInstagramButton } = require("./eventosInstagram");
          await handleInstagramButton(client, interaction);
        } catch (error) {
          console.error("Erro ao processar botão Instagram:", error);
          if (!interaction.replied && !interaction.deferred) {
            await interaction.reply({
              content: "Erro ao processar a interação.",
              ephemeral: true,
            });
          }
        }
        return;
      }
      if (interaction.customId.startsWith("setvip_")) {
        try {
          const setvipCommand = client.commands.get("setvip");
          if (setvipCommand && setvipCommand.handleButton) {
            await setvipCommand.handleButton(client, interaction);
          }
        } catch (error) {
          console.error("Erro ao processar botão VIP:", error);
          if (!interaction.replied && !interaction.deferred) {
            await interaction.reply({
              content: "Erro ao processar a interação VIP.",
              ephemeral: true,
            });
          }
        }
        return;
      }
    }
    if (interaction.isModalSubmit()) {
      if (interaction.customId.startsWith("modal_comment_instagram_") || interaction.customId.startsWith("insta_motivo_")) {
        try {
          const { handleInstagramButton } = require("./eventosInstagram");
          await handleInstagramButton(client, interaction);
        } catch (error) {
          console.error("Erro ao processar modal Instagram:", error);
          if (!interaction.replied && !interaction.deferred) {
            await interaction.reply({
              content: "Erro ao processar a interação.",
              ephemeral: true,
            });
          }
        }
        return;
      }
    }
    if (interaction.isContextMenuCommand()) {
      try {
        const command = client.commands.get(interaction.commandName);
        if (!command) {
          console.log(
            `${erro} Comando não encontrado para o menu de contexto: ${destaque(
              interaction.commandName
            )}`
          );
          return interaction.reply({
            content: "Comando não encontrado.",
            ephemeral: true,
          });
        }

        const rbacCmd = await require("../dashboard/rbac").podeUsarComando(
          client,
          interaction.user.id,
          command,
          "app"
        );
        if (!rbacCmd.ok) {
          return interaction
            .reply({ content: `${rbacCmd.motivo}`, ephemeral: true })
            .catch(() => {});
        }

        if (!client.cooldowns.has(command.name)) {
          client.cooldowns.set(command.name, new Map());
        }
        const now = Date.now();
        const timestamps = client.cooldowns.get(command.name);
        const cooldownAmount = (command.cooldown || 3) * 1000;

        if (timestamps.has(interaction.user.id)) {
          const expirationTime =
            timestamps.get(interaction.user.id) + cooldownAmount;
          if (now < expirationTime) {
            const timeLeft = (expirationTime - now) / 1000;
            return interaction.reply({
              content: `Aguarde ${timeLeft.toFixed(1)}s antes de usar \`${
                command.name
              }\` novamente.`,
              ephemeral: true,
            });
          }
        }

        timestamps.set(interaction.user.id, now);
        setTimeout(
          () => timestamps.delete(interaction.user.id),
          cooldownAmount
        );

        await command.run(client, interaction);
      } catch (err) {
        console.log(
          `${erro} Erro ao executar o comando ${destaque(
            interaction.commandName
          )}: ${err.message}`
        );
        console.error(err);
        const errorMessage = {
          content: "Ocorreu um erro ao processar o comando.",
          ephemeral: true,
        };
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply(errorMessage);
        } else {
          await interaction.followUp(errorMessage);
        }
      }
    }
  },
};
