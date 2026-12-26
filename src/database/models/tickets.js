const mongoose = require("mongoose");

const pergunta = new mongoose.Schema(
	{
		id: { type: String, required: true },
		label: { type: String, required: true },
		placeholder: { type: String, default: "" },
		paragrafo: { type: Boolean, default: false },
		obrigatorio: { type: Boolean, default: true },
		max: { type: Number, default: 300 },
	},
	{ _id: false }
);

const departamento = new mongoose.Schema(
	{
		id: { type: String, required: true },
		nome: { type: String, required: true },
		emoji: { type: String, default: "" },
		descricao: { type: String, default: "" },
		cargos: { type: [String], default: [] },
	},
	{ _id: false }
);

const categoria = new mongoose.Schema(
	{
		id: { type: String, required: true },
		nome: { type: String, required: true },
		descricao: { type: String, default: "" },
		emoji: { type: String, default: "" },
		tipo: { type: String, enum: ["suporte", "migracao"], default: "suporte" },
		departamento: { type: String, default: "" },
		cargos_suporte: { type: [String], default: [] },
		perguntas: { type: [pergunta], default: [] },
		mensagem_abertura: { type: mongoose.Schema.Types.Mixed, default: null },
	},
	{ _id: false }
);

const schemaConfig = new mongoose.Schema(
	{
		guildID: { type: String, required: true, unique: true },
		ativo: { type: Boolean, default: false },
		painel: {
			canal: { type: String, default: "" },
			message_id: { type: String, default: "" },
			estilo: { type: String, enum: ["menu", "botoes"], default: "menu" },
			mensagem: { type: mongoose.Schema.Types.Mixed, default: null },
		},
		canal_threads: { type: String, default: "" },
		canal_logs: { type: String, default: "" },
		canal_transcripts: { type: String, default: "" },
		cargos_suporte: { type: [String], default: [] },
		usar_departamentos: { type: Boolean, default: false },
		departamentos: { type: [departamento], default: [] },
		categorias: { type: [categoria], default: [] },
		cargos_permitidos: { type: [String], default: [] },
		cargos_bloqueados: { type: [String], default: [] },
		horario: {
			ativo: { type: Boolean, default: false },
			dias: { type: [Number], default: [1, 2, 3, 4, 5] },
			inicio: { type: String, default: "09:00" },
			fim: { type: String, default: "18:00" },
			fora: { type: String, enum: ["avisar", "bloquear"], default: "avisar" },
			aviso: { type: String, default: "" },
		},
		assumir_ao_responder: { type: Boolean, default: false },
		mensagem_assumido: { type: mongoose.Schema.Types.Mixed, default: null },
		mensagem_fechado: { type: mongoose.Schema.Types.Mixed, default: null },
		ranking: {
			canal: { type: String, default: "" },
			message_id: { type: String, default: "" },
			periodo: { type: String, enum: ["semana", "mes", "total"], default: "mes" },
			mensagem: { type: mongoose.Schema.Types.Mixed, default: null },
		},
		mensagem_abertura: { type: mongoose.Schema.Types.Mixed, default: null },
		limite_por_usuario: { type: Number, default: 1 },
		nome_thread: { type: String, default: "🎫・{numero}・{usuario_tag}" },
		mencionar_suporte: { type: Boolean, default: true },
		dono_pode_adicionar: { type: Boolean, default: false },
		dono_pode_fechar: { type: Boolean, default: true },
		pedir_motivo: { type: Boolean, default: true },
		apagar_ao_fechar: { type: Boolean, default: false },
		avaliacao: { type: Boolean, default: true },
		transcript_dm: { type: Boolean, default: true },
		inatividade_horas: { type: Number, default: 0 },
		inatividade_aviso_horas: { type: Number, default: 0 },
		contador: { type: Number, default: 0 },
	},
	{ timestamps: true, minimize: false }
);

const schemaTicket = new mongoose.Schema(
	{
		guildID: { type: String, required: true },
		numero: { type: Number, required: true },
		threadId: { type: String, required: true },
		userID: { type: String, required: true },
		categoria: { type: String, default: "" },
		categoriaNome: { type: String, default: "" },
		departamento: { type: String, default: "" },
		prioridade: { type: String, enum: ["baixa", "normal", "alta", "urgente"], default: "normal" },
		status: { type: String, enum: ["aberto", "fechado"], default: "aberto" },
		assumidoPor: { type: String, default: null },
		assumidoEm: { type: Date, default: null },
		primeiraRespostaEm: { type: Date, default: null },
		primeiraRespostaPor: { type: String, default: null },
		atendentes: [{ _id: false, id: String, mensagens: { type: Number, default: 0 } }],
		avisadoEm: { type: Date, default: null },
		membros: { type: [String], default: [] },
		respostas: [{ _id: false, id: String, pergunta: String, resposta: String }],
		abertoEm: { type: Date, default: Date.now },
		ultimaAtividade: { type: Date, default: Date.now },
		fechadoEm: { type: Date, default: null },
		fechadoPor: { type: String, default: null },
		motivo: { type: String, default: "" },
		mensagens: { type: Number, default: 0 },
		avaliacao: {
			nota: { type: Number, default: null },
			em: { type: Date, default: null },
		},
		transcriptUrl: { type: String, default: "" },
		transcriptMsg: { canal: { type: String, default: "" }, id: { type: String, default: "" } },
	},
	{ timestamps: true }
);
schemaTicket.index({ guildID: 1, status: 1 });
schemaTicket.index({ guildID: 1, userID: 1, status: 1 });
schemaTicket.index({ threadId: 1 });
schemaTicket.index({ guildID: 1, abertoEm: -1 });

module.exports = {
	ticketconfig: mongoose.models.ticketconfig || mongoose.model("ticketconfig", schemaConfig),
	tickets: mongoose.models.tickets || mongoose.model("tickets", schemaTicket),
};
