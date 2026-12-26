"use client";

import { EmojiVisual } from "./EmojiPicker";
import { ESTILOS, type Painel } from "./tipos";

export function Previa({ painel }: { painel: Painel }) {
	const linhas = [];
	for (let i = 0; i < painel.botoes.length; i += 5) linhas.push(painel.botoes.slice(i, i + 5));
	const cor = /^#[0-9a-f]{6}$/i.test(painel.cor) ? painel.cor : "#4e5058";

	return (
		<div className="dark rounded-[8px] bg-[#313338] font-sans p-4 text-[#dbdee1]">
			<div className="space-y-3 overflow-hidden rounded-[4px] border-l-4 bg-[#2b2d31] p-4" style={{ borderLeftColor: cor }}>
				{painel.titulo && <p className="break-words text-lg font-bold text-white">{painel.titulo}</p>}
				{painel.texto && <p className="whitespace-pre-wrap break-words text-sm">{painel.texto}</p>}
				{painel.imagem.startsWith("https://") && (
					<img src={painel.imagem} alt="" className="max-h-64 w-full rounded-[4px] object-cover" />
				)}
				<hr className="border-[#3f4147]" />
				{linhas.map((linha, i) => (
					<div key={i} className="flex flex-wrap gap-2">
						{linha.map((b) => (
							<span
								key={b.chave}
								className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-sm font-medium text-white"
								style={{ backgroundColor: ESTILOS[b.estilo].cor }}
							>
								{b.emoji.nome && <EmojiVisual emoji={b.emoji} />}
								{(b.rotulo || !b.emoji.nome) && <span className="truncate">{b.rotulo || "Novo botão"}</span>}
							</span>
						))}
					</div>
				))}
			</div>
		</div>
	);
}
