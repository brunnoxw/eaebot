const mongoose = require("mongoose");
const PostSchema = new mongoose.Schema({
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
	mediaFilename: {
		type: String,
		required: true,
	},
	mediaType: {
		type: String,
		enum: ["image", "video"],
		required: true,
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
	createdBy: {
		type: String,
		required: true,
	},
	createdAt: {
		type: Date,
		default: Date.now,
	},
});
const InfluencerSchema = new mongoose.Schema(
	{
		guildID: {
			type: String,
			required: true,
		},
		userID: {
			type: String,
			required: true,
		},
		username: {
			type: String,
			required: true,
		},
		displayName: {
			type: String,
			required: true,
		},
		tag: {
			type: String,
			required: true,
		},
		instagram: {
			username: { type: String, default: null },
		},
		tiktok: {
			username: { type: String, default: null },
		},
		posts: {
			type: [PostSchema],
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
		createdBy: {
			type: String,
			required: true,
		},
	},
	{
		timestamps: true,
		collection: "influencers",
	}
);
InfluencerSchema.index({ createdBy: 1 });
InfluencerSchema.index({ totalCurtidas: -1 });
InfluencerSchema.pre("save", function (next) {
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
InfluencerSchema.pre(["updateOne", "findOneAndUpdate"], function (next) {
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
const InfluencerConfigSchema = new mongoose.Schema(
	{
		guildID: {
			type: String,
			required: true,
			unique: true,
		},
		canal_influencers: {
			type: String,
			default: null,
		},
		mensagem_post: { type: mongoose.Schema.Types.Mixed, default: null },
		webhook_config: {
			prefixo_nome_webhook: {
				type: String,
				default: "",
			},
			usar_avatar_usuario: {
				type: Boolean,
				default: true,
			},
		},
		permissoes: {
			tipo_permissao: {
				type: String,
				enum: ["cargo", "usuario"],
				default: "cargo",
			},
			cargos_autorizados: [
				{
					type: String,
				},
			],
			usuarios_autorizados: [
				{
					type: String,
				},
			],
		},
		cargos_permissao: [
			{
				type: String,
			},
		],
	},
	{
		timestamps: true,
		collection: "influencer_configs",
	}
);

module.exports = {
	Influencer:
		mongoose.models.Influencer ||
		mongoose.model("Influencer", InfluencerSchema),
	InfluencerConfig:
		mongoose.models.InfluencerConfig ||
		mongoose.model("InfluencerConfig", InfluencerConfigSchema),
};
