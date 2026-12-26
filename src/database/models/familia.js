const mongoose = require("mongoose");
const FamiliaSchema = new mongoose.Schema(
	{
		ownerID: {
			type: String,
			required: true,
		},
		nome: {
			type: String,
		},
		call: {
			id: {
				type: String,
				default: null,
			},
			limite: {
				type: Number,
				default: 0,
				min: 0,
				max: 99,
			},
		},
		recordCall: {
			type: Number,
			default: 0,
			min: 0,
		},
		tempoTotalCall: {
			type: Number,
			default: 0,
			min: 0,
		},
		recordTempo: {
			type: Number,
			default: 0,
			min: 0,
		},
		ultimaAtualizacaoTempo: {
			type: Date,
			default: null,
		},
		membrosAtuaisCall: {
			type: Number,
			default: 0,
			min: 0,
		},
		cargo: {
			id: {
				type: String,
				default: null,
			},
		},
		avisadoSemDono: { type: String, default: null },
		subOwners: {
			type: [String],
			default: [],
		},
	},
	{
		timestamps: true,
		collection: "familias",
	}
);
FamiliaSchema.index({ ownerID: 1 });
FamiliaSchema.index({ "call.id": 1 });
FamiliaSchema.index({ "cargo.id": 1 });
FamiliaSchema.index({ tempoTotalCall: -1 });
FamiliaSchema.index({ recordCall: -1 });
FamiliaSchema.index({ recordTempo: -1 });
module.exports =
	mongoose.models.Familia || mongoose.model("Familia", FamiliaSchema);
