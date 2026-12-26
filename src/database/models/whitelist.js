const mongoose = require("mongoose");
const PedidoVerificacaoSchema = new mongoose.Schema(
  {
    userID: { type: String, required: true },
    username: { type: String, required: true },
    avatar: { type: String },
    status: {
      type: String,
      enum: ["pendente", "aprovado", "negado"],
      default: "pendente",
    },
    dataInicio: { type: Date, required: true, default: Date.now },
    dataFim: { type: Date },
    aprovadoPor: { type: String },
    usuarioMarcado: { type: String },
    messageId: { type: String },
    channelId: { type: String },
    quemConhece: { type: String, default: "Não informado" },
    motivoEntrada: { type: String, default: "Não informado" },
  },
  {
    timestamps: true,
  }
);
const WhitelistSchema = new mongoose.Schema(
  {
    guildID: { type: String, required: true },
    configuracoes: {
      ativo: { type: Boolean, default: false },
      canalVerificacao: { type: String, default: "" },
      canalAprovacao: { type: String, default: "" },
      canalLogs: { type: String, default: "" },
      somenteUsuarioMarcado: { type: Boolean, default: false },
      codigosAtivo: { type: Boolean, default: false },
      dmAprovado: { type: Boolean, default: true },
      dmNegado: { type: Boolean, default: true },
      tipoPermissao: { type: String, default: "allow-except" },
    },
    cargos: {
      aprovadores: [{ type: String }],
      membros: [{ type: String }],
      permitidos: [{ type: String }],
      codigos: [{ type: String }],
    },
    mensagem: {
      titulo: {
        type: String,
        default: "Sistema de Verificação",
      },
      descricao: {
        type: String,
        default:
          "Bem-vindo ao servidor! Para acessar todos os canais, clique no botão abaixo para iniciar sua verificação.",
      },
      cor: { type: String, default: "#FFFFFF" },
      rodape: {
        type: String,
        default: "Sistema de Verificação • Clique no botão abaixo",
      },
      thumbnail: { type: String, default: "" },
      image: { type: String, default: "" },
      corBotaoVerificar: { type: String, default: "primary" },
      corBotaoCodigo: { type: String, default: "secondary" },
    },
    mensagemV2: { type: mongoose.Schema.Types.Mixed, default: null },
    mensagens: {
      ficha: { type: mongoose.Schema.Types.Mixed, default: null },
      dm_aprovado: { type: mongoose.Schema.Types.Mixed, default: null },
      dm_negado: { type: mongoose.Schema.Types.Mixed, default: null },
    },
    pedidos: [PedidoVerificacaoSchema],
    codigos: [
      {
        _id: false,
        codigo: { type: String, required: true },
        criadoPor: { type: String, required: true },
        expira: { type: Date, required: true },
      },
    ],
  },
  {
    timestamps: true,
  }
);
WhitelistSchema.index({ "pedidos.userID": 1 });
WhitelistSchema.index({ "pedidos.status": 1 });
WhitelistSchema.methods.adicionarPedido = function (dadosPedido) {
  this.pedidos = this.pedidos.filter(
    (pedido) =>
      pedido.userID !== dadosPedido.userID || pedido.status !== "pendente"
  );
  this.pedidos.push(dadosPedido);
  return this.save();
};
WhitelistSchema.methods.aprovarPedido = function (userID, aprovadoPor) {
  const pedido = this.pedidos.find(
    (p) => p.userID === userID && p.status === "pendente"
  );
  if (pedido) {
    pedido.status = "aprovado";
    pedido.aprovadoPor = aprovadoPor;
    pedido.dataFim = new Date();
  }
  return this.save();
};
WhitelistSchema.methods.negarPedido = function (userID, aprovadoPor) {
  const pedido = this.pedidos.find(
    (p) => p.userID === userID && p.status === "pendente"
  );
  if (pedido) {
    pedido.status = "negado";
    pedido.aprovadoPor = aprovadoPor;
    pedido.dataFim = new Date();
  }
  return this.save();
};
WhitelistSchema.methods.getPedidosPendentes = function () {
  return this.pedidos.filter((pedido) => pedido.status === "pendente");
};
module.exports =
  mongoose.models.Whitelist || mongoose.model("Whitelist", WhitelistSchema);
