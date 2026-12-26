export type V2 = { type: number; [k: string]: any };

export type AppEmoji = { id: string; name: string; animated: boolean; formato: string; url: string };

export type EmojiCatalogo = AppEmoji & { enviado?: boolean; grupo?: string; label?: string | null };

export type Placeholder = { chave: string; descricao: string; exemplo: string };

export type EmojisResposta = {
	sucesso: boolean;
	emojis: AppEmoji[];
	emojisPadrao: Record<string, string>;
};

export type MsgCatalog = {
	emojis: EmojiCatalogo[];
	emojisPadrao: Record<string, string>;
};

export type MensagemDef = {
	chave: string;
	nome: string;
	descricao: string;
	imagem: boolean;
	acoes: Record<string, string>;
	selects: Record<string, string>;
	listas?: Record<string, string>;
	opcoes?: Record<string, { value: string; label: string; description?: string; emoji?: any }[]>;
	placeholders: Placeholder[];
	padrao: V2[];
	obrigatorias?: string[];
	exigeImagem?: boolean;
};
