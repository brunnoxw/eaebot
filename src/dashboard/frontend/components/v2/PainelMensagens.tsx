"use client";

import { useState } from "react";
import { GlassPanel, Segmentos } from "@/components/dash-ui";
import type { MensagemDef, V2 } from "@/lib/types-v2";
import { EditorMensagem } from "./EditorMensagem";

export const FOTO_EXEMPLO = `data:image/svg+xml,${encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800"><rect width="800" height="800" fill="#171717"/><circle cx="570" cy="250" r="90" fill="#fff"/><path d="M0 610 230 350l150 170 110-120 310 260v140H0z" fill="#5c5c5c"/><path d="M0 700 180 560l160 120 200-150 260 170v100H0z" fill="#262626"/></svg>'
)}`;

export function PainelMensagens({
	titulo = "Mensagens",
	descricao = "Mude textos, cores, botões e emojis de tudo o que o bot envia aqui.",
	defs,
	grupos,
	valores,
	onChange,
	cor,
	imagemUrl = FOTO_EXEMPLO,
	efemeras = [],
	disabled,
}: {
	titulo?: string;
	descricao?: string;
	defs: Record<string, MensagemDef>;
	grupos: { titulo: string; chaves: string[] }[];
	valores: Record<string, V2[] | null>;
	onChange: (chave: string, valor: V2[] | null) => void;
	cor?: string;
	imagemUrl?: string | null;
	efemeras?: string[];
	disabled?: boolean;
}) {
	const [chave, setChave] = useState(grupos[0].chaves[0]);
	const def = defs[chave];
	if (!def) return null;
	const total = grupos.reduce((n, g) => n + g.chaves.length, 0);
	return (
		<GlassPanel title={titulo} description={descricao}>
			<div className="space-y-5">
				{total > 1 && (
					<div className="flex flex-wrap gap-x-6 gap-y-3">
						{grupos.map((g) => (
							<div key={g.titulo} className="space-y-1.5">
								<p className="text-xs text-muted-foreground">{g.titulo}</p>
								<Segmentos valor={chave} onChange={setChave} opcoes={g.chaves.map((id) => ({ id, label: defs[id].nome }))} />
							</div>
						))}
					</div>
				)}
				<p className="text-sm text-muted-foreground">{def.descricao}</p>
				<EditorMensagem
					key={chave}
					def={def}
					value={valores[chave] ?? null}
					onChange={(v) => onChange(chave, v)}
					onRestaurar={() => onChange(chave, null)}
					imagemUrl={def.imagem ? imagemUrl : null}
					efemera={efemeras.includes(chave)}
					cor={cor}
					disabled={disabled}
				/>
			</div>
		</GlassPanel>
	);
}
