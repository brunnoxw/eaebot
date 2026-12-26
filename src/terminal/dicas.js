const DICAS = [
	[/TokenInvalid|invalid token was provided/i, "Confira o TOKEN no .env.local. Se ele foi trocado no Discord Developer Portal, copie o novo."],
	[/DisallowedIntents|disallowed intents/i, "No Discord Developer Portal, em Bot, ative Server Members e Message Content."],
	[/\b8000\b|\b18\b.*auth|bad auth|authentication failed/i, "Usuário ou senha do banco errados. Confira o DATABASE no .env.local."],
	[/MongooseServerSelection|MongoServerSelection|:27017|mongodb\.net|whitelist.*Atlas/i, "O banco não respondeu. Veja se o MongoDB está ligado ou, no Atlas, se o seu IP está liberado."],
	[/buffering timed out|MongoNetwork|Topology is closed/i, "A conexão com o banco caiu. Confira se o MongoDB está ligado."],
	[/E11000/, "Já existe um registro igual no banco."],
	[/EADDRINUSE/, "Essa porta já está em uso. Feche o outro bot ou painel aberto, ou troque a PORT no .env.local."],
	[/listen EACCES/, "O sistema não deixou usar essa porta. Use uma acima de 1024, como PORT=3001."],
	[/\b50013\b|Missing Permissions/i, "Dê a permissão ao bot e deixe o cargo dele acima do cargo ou membro que ele vai mexer."],
	[/\b50001\b|Missing Access/i, "O bot não enxerga esse canal. Libere Ver Canal para ele."],
	[/\b10003\b|Unknown Channel/i, "Esse canal foi apagado. Escolha outro no painel."],
	[/\b10011\b|Unknown Role/i, "Esse cargo foi apagado. Escolha outro no painel."],
	[/\b10015\b|Unknown Webhook/i, "O webhook foi apagado. Salve a configuração de novo no painel para criar outro."],
	[/\b50007\b|Cannot send messages to this user/i, "A pessoa está com a DM fechada. Não é um defeito do bot."],
	[/\b10062\b|Unknown interaction/i, "O bot demorou mais de 3 segundos para responder. Costuma ser internet lenta ou dois bots ligados com o mesmo token."],
	[/\b40060\b|already been acknowledged/i, "Dois processos responderam ao mesmo clique. Veja se o bot não está ligado duas vezes."],
	[/\b50035\b|Invalid Form Body/i, "O Discord recusou o conteúdo da mensagem. Confira o modelo dela no painel."],
	[/\b30005\b|\b30013\b|Maximum number of/i, "O servidor chegou ao limite do Discord para esse item. Apague algum que não usa."],
	[/Cannot find module '[^.\/\\]|Cannot find package/i, "Falta instalar as dependências. Rode npm run install:all."],
	[/SyntaxError/, "Há um erro de escrita nesse arquivo. Corrija e salve."],
	[/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|UND_ERR_CONNECT_TIMEOUT|fetch failed/i, "Não deu para conectar. Confira a internet e o endereço."],
];

function dicaPara(texto) {
	return DICAS.find(([regra]) => regra.test(texto))?.[1] || null;
}

module.exports = { dicaPara };
