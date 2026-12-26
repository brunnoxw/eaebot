const mongoose = require("mongoose");

const CommentSchema = new mongoose.Schema({
	commentID: {
		type: String,
		required: [true, "commentID é obrigatório"],
		validate: {
			validator: function (v) {
				return v && typeof v === "string" && v.trim().length > 0;
			},
			message: "commentID deve ser uma string válida e não vazia",
		},
		trim: true,
	},
	userID: {
		type: String,
		required: [true, "userID é obrigatório"],
	},
	content: {
		type: String,
		required: [true, "Conteúdo do comentário é obrigatório"],
		trim: true,
		maxlength: [500, "Comentário não pode ter mais de 500 caracteres"],
	},
	curtidas: {
		type: Number,
		default: 0,
		min: 0,
	},
	usuariosCurtiram: [
		{
			type: String,
		},
	],
	createdAt: {
		type: Date,
		default: Date.now,
	},
});

const PostIgSchema = new mongoose.Schema({
	postID: {
		type: String,
		required: [true, "postID é obrigatório"],
		validate: {
			validator: function (v) {
				return v && typeof v === "string" && v.trim().length > 0;
			},
			message: "postID deve ser uma string válida e não vazia",
		},
		trim: true,
	},
	postMsgID: {
		type: String,
		required: true,
	},
	mediaUrl: {
		type: String,
		required: true,
	},
	mediaHash: {
		type: String,
		default: null,
		index: true,
	},
	mediaFilename: {
		type: String,
		required: true,
	},
	mediaType: {
		type: String,
		enum: ["image", "video"],
		required: true,
	},
	caption: {
		type: String,
		default: "",
		maxlength: [2000, "Legenda não pode ter mais de 2000 caracteres"],
	},
	curtidas: {
		type: Number,
		default: 0,
		min: 0,
	},
	usuariosCurtiram: [
		{
			type: String,
		},
	],
	comentarios: {
		type: [CommentSchema],
		default: [],
	},
	totalComentarios: {
		type: Number,
		default: 0,
		min: 0,
	},
	createdBy: {
		type: String,
		required: true,
	},
	createdAt: {
		type: Date,
		default: Date.now,
	},
});

const InstagramSchema = new mongoose.Schema(
	{
		guildID: {
			type: String,
			required: true,
		},
		userID: {
			type: String,
			required: true,
		},
		posts: {
			type: [PostIgSchema],
			validate: {
				validator: function (posts) {
					return posts.every(
						(post) =>
							post.postID &&
							typeof post.postID === "string" &&
							post.postID.trim().length > 0
					);
				},
				message: "Todos os posts devem ter um postID válido",
			},
			default: [],
		},
		isActive: {
			type: Boolean,
			default: true,
		},
		totalCurtidas: {
			type: Number,
			default: 0,
			min: 0,
		},
		totalPosts: {
			type: Number,
			default: 0,
			min: 0,
		},
		postsHoje: {
			type: Number,
			default: 0,
			min: 0,
		},
		ultimaResetData: {
			type: Date,
			default: Date.now,
		},
		instagramUsername: {
			type: String,
			default: null,
			trim: true,
		},
		tiktokUsername: {
			type: String,
			default: null,
			trim: true,
		},
		dataVisibility: {
			type: Boolean,
			default: true,
		},
	},
	{
		timestamps: true,
		collection: "instagrams",
	}
);

InstagramSchema.index({ guildID: 1, userID: 1 });
InstagramSchema.index({ totalCurtidas: -1 });

InstagramSchema.pre("save", function (next) {
	if (this.posts && Array.isArray(this.posts)) {
		this.posts = this.posts.filter(
			(post) =>
				post.postID &&
				typeof post.postID === "string" &&
				post.postID.trim().length > 0
		);
		this.totalPosts = this.posts.length;
		this.totalCurtidas = this.posts.reduce(
			(acc, p) => acc + (p.curtidas || 0),
			0
		);
	}
	next();
});

InstagramSchema.pre(["updateOne", "findOneAndUpdate"], function (next) {
	const update = this.getUpdate();
	if (update.$set && update.$set.posts) {
		update.$set.posts = update.$set.posts.filter(
			(post) =>
				post.postID &&
				typeof post.postID === "string" &&
				post.postID.trim().length > 0
		);
		update.$set.totalPosts = update.$set.posts.length;
		update.$set.totalCurtidas = update.$set.posts.reduce(
			(acc, p) => acc + (p.curtidas || 0),
			0
		);
	}
	if (update.$push && update.$push.posts) {
		const newPost = update.$push.posts;
		if (
			!newPost.postID ||
			typeof newPost.postID !== "string" ||
			newPost.postID.trim().length === 0
		) {
			return next(new Error("Post deve ter um postID válido"));
		}
	}
	next();
});

const InstagramConfigSchema = new mongoose.Schema(
	{
		guildID: {
			type: String,
			required: true,
			unique: true,
		},
		canalInstagram: {
			type: String,
			default: null,
		},
		cargoNecessario: {
			type: String,
			default: null,
		},
		ativo: {
			type: Boolean,
			default: false,
		},
		limitePostsDia: {
			type: Number,
			default: 5,
			min: 1,
			max: 50,
		},
		aprovarAntes: {
			type: Boolean,
			default: false,
		},
		canalAprovacao: {
			type: String,
			default: null,
		},
		avisarRecusa: { type: Boolean, default: true },
		avisarSemCargo: { type: Boolean, default: true },
		cargosAprovadores: {
			type: [String],
			default: [],
		},
		mensagens: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
	},
	{
		timestamps: true,
		collection: "instagram_configs",
	}
);

const InstagramPendenteSchema = new mongoose.Schema(
	{
		guildID: { type: String, required: true },
		userID: { type: String, required: true },
		mediaUrl: { type: String, required: true },
		mediaHash: { type: String, default: null },
		mediaFilename: { type: String, default: "instagram-post" },
		mediaType: { type: String, enum: ["image", "video"], default: "image" },
		caption: { type: String, default: "", maxlength: 2000 },
		canalAprovacaoID: { type: String, default: null },
		aprovacaoMsgID: { type: String, default: null },
		status: {
			type: String,
			enum: ["pendente", "processando", "aprovado", "recusado", "removido"],
			default: "pendente",
		},
		decididoPor: { type: String, default: null },
		postID: { type: String, default: null },
	},
	{
		timestamps: true,
		collection: "instagram_pendentes",
	}
);
InstagramPendenteSchema.index({ guildID: 1, status: 1, userID: 1 });
InstagramPendenteSchema.index({ guildID: 1, mediaHash: 1 });
InstagramPendenteSchema.index({ aprovacaoMsgID: 1 });

module.exports = {
	InstagramPendente:
		mongoose.models.InstagramPendente ||
		mongoose.model("InstagramPendente", InstagramPendenteSchema),
	Instagram:
		mongoose.models.Instagram || mongoose.model("Instagram", InstagramSchema),
	InstagramConfig:
		mongoose.models.InstagramConfig ||
		mongoose.model("InstagramConfig", InstagramConfigSchema),
};
