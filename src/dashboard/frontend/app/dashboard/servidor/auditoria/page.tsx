"use client";

import { MessageSquareText, ScrollText } from "lucide-react";
import { useMemo, useState } from "react";
import { PaginaConfig } from "@/components/PaginaConfig";
import { Abas } from "@/components/dash-ui";
import { useEmojis } from "@/components/v2/EditorMensagem";
import type { PreviewCtx } from "@/components/v2/discord-preview";
import { useAuth } from "@/hooks/use-auth";
import { useConfig } from "@/hooks/use-config";
import { AbaMensagem } from "./AbaMensagem";
import { AbaRegistros } from "./AbaRegistros";
import type { Config, Resposta } from "./tipos";

type Aba = "registros" | "mensagem";

export default function AuditoriaPage() {
	const { can } = useAuth();
	const podeVer = can("auditoria");
	const podeEditar = can("auditoria_configurar");
	const estado = useConfig<Config, Resposta>("/api/auditoria/config", "O /auditoria já usa a nova aparência.");
	const { dados, config, set } = estado;
	const [escolhida, setAba] = useState<Aba>("registros");
	const aba = !podeVer ? "mensagem" : !podeEditar ? "registros" : escolhida;
	const { emojis, emojisPadrao } = useEmojis();
	const ctx = useMemo<PreviewCtx>(() => ({ vars: {}, emojis: emojis.map((e) => ({ ...e, enviado: true })), emojisPadrao, botName: dados?.previa.bot_nome || "Bot", botAvatar: dados?.previa.bot_avatar }), [emojis, emojisPadrao, dados?.previa]);

	return (
		<PaginaConfig
			estado={estado}
			podeEditar={podeEditar}
			cabecalho={{
				eyebrow: "Moderação",
				title: "Auditoria",
				description: "Veja quem fez o quê no servidor e deixe o /auditoria do seu jeito.",
				icon: ScrollText,
			}}
		>
			{dados && config && (
				<>
					{podeVer && podeEditar && (
						<Abas<Aba>
							valor={aba}
							onChange={setAba}
							abas={[
								{ id: "registros", label: "Registros", icone: ScrollText },
								{ id: "mensagem", label: "Mensagem e emojis", icone: MessageSquareText },
							]}
						/>
					)}
					{aba === "registros" ? <AbaRegistros categorias={dados.categorias} periodos={dados.periodos} ctx={ctx} /> : <AbaMensagem dados={dados} config={config} set={set} podeEditar={podeEditar} ctx={ctx} />}
				</>
			)}
		</PaginaConfig>
	);
}
