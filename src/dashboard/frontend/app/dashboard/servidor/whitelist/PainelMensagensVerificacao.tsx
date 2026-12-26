"use client";

import { useState } from "react";
import { ChevronDown, Loader2, Send } from "lucide-react";
import { Carregando, GlassPanel } from "@/components/dash-ui";
import { EditorMensagem } from "@/components/v2/EditorMensagem";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { V2 } from "@/lib/types-v2";
import { cn } from "@/lib/utils";
import type { ChaveMensagem, DadosMensagens, Mensagens } from "./useMensagens";

const LISTA: { chave: ChaveMensagem; titulo: string; quando: string }[] = [
	{ chave: "painel", titulo: "Painel com o botão Verificar", quando: "Fica fixo no canal de verificação." },
	{ chave: "ficha", titulo: "Ficha para a equipe", quando: "Chega no canal de aprovação a cada pedido." },
	{ chave: "dm_aprovado", titulo: "Aviso de aprovado", quando: "Vai no privado do membro." },
	{ chave: "dm_negado", titulo: "Aviso de negado", quando: "Vai no privado do membro." },
];

export function PainelMensagensVerificacao({
	dados,
	erro,
	onRecarregar,
	valores,
	onMudar,
	canais,
	dms,
	onDm,
	pendente,
	onEnviar,
}: {
	dados: DadosMensagens | null;
	erro: boolean;
	onRecarregar: () => void;
	valores: Mensagens;
	onMudar: (chave: ChaveMensagem, valor: V2[] | null) => void;
	canais: { painel?: string; ficha?: string };
	dms: { dm_aprovado: boolean; dm_negado: boolean };
	onDm: (chave: "dm_aprovado" | "dm_negado", ligada: boolean) => void;
	pendente: boolean;
	onEnviar: () => Promise<void>;
}) {
	const [aberta, setAberta] = useState<ChaveMensagem | null>(null);
	const [enviando, setEnviando] = useState(false);

	const enviar = async () => {
		setEnviando(true);
		try {
			await onEnviar();
		} finally {
			setEnviando(false);
		}
	};

	return (
		<GlassPanel title="Mensagens" description="Tudo o que o bot envia, na ordem em que acontece. Clique em uma para editar." bodyClassName="p-0">
			{!dados ? (
				erro ? (
					<div className="flex flex-wrap items-center justify-between gap-3 p-5">
						<p className="text-sm text-muted-foreground">Não foi possível carregar as mensagens.</p>
						<Button size="sm" variant="outline" onClick={onRecarregar}>
							Tentar de novo
						</Button>
					</div>
				) : (
					<Carregando className="min-h-40" />
				)
			) : (
				<ol className="divide-y divide-border">
					{LISTA.map(({ chave, titulo, quando }, i) => {
						const ehDm = chave === "dm_aprovado" || chave === "dm_negado";
						const desligada = ehDm && !dms[chave];
						const canal = ehDm ? undefined : canais[chave];
						const semCanal = !ehDm && !canal;
						const expandida = aberta === chave;
						return (
							<li key={chave}>
								<div className={cn("relative transition-colors hover:bg-secondary", expandida && "bg-secondary")}>
									<button
										type="button"
										aria-expanded={expandida}
										aria-controls={`mensagem-${chave}`}
										onClick={() => setAberta(expandida ? null : chave)}
										className={cn("flex w-full items-center gap-4 py-4 pl-4 text-left sm:pl-5", ehDm ? "pr-28" : "pr-12")}
									>
										<span className="numero shrink-0 text-xs text-muted-foreground">{i + 1}</span>
										<span className={cn("min-w-0 flex-1", desligada && "opacity-50")}>
											<span className="flex flex-wrap items-center gap-2">
												<span className="text-sm font-bold">{titulo}</span>
												{valores[chave] && <Badge variant="outline">Personalizada</Badge>}
											</span>
											<span className="mt-0.5 block text-sm text-muted-foreground">
												{desligada ? "Desligado: o membro não recebe nada." : semCanal ? "Escolha o canal lá em cima, em Canais." : quando}
												{canal && <span className="text-foreground"> #{canal}</span>}
											</span>
										</span>
										<ChevronDown className={cn("absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-transform sm:right-5", expandida && "rotate-180")} />
									</button>
									{ehDm && <Switch className="absolute right-12 top-1/2 -translate-y-1/2" checked={dms[chave]} onCheckedChange={(v) => onDm(chave, v)} aria-label={`Enviar ${titulo.toLowerCase()}`} />}
								</div>
								{expandida && (
									<div id={`mensagem-${chave}`} className="space-y-4 border-t border-border p-3 sm:p-5">
										{chave === "painel" && (
											<div className="flex flex-wrap items-center justify-between gap-3 border border-border bg-background p-4">
												<p className="min-w-0 flex-1 basis-60 text-sm text-muted-foreground">
													Mudou algo? Envie de novo para aparecer no Discord. O painel antigo não é apagado.
												</p>
												<Button size="sm" onClick={enviar} disabled={enviando || semCanal}>
													{enviando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
													{pendente ? "Salvar e enviar" : "Enviar no canal"}
												</Button>
											</div>
										)}
										{chave === "ficha" && <p className="text-sm text-muted-foreground">Mantenha os botões Aprovar e Negar: sem eles a equipe não consegue responder.</p>}
										<EditorMensagem
											def={dados.defs[chave]}
											value={valores[chave]}
											onChange={(v) => onMudar(chave, v)}
											onRestaurar={() => onMudar(chave, null)}
											cor={dados.previa.cor}
											botName={dados.previa.bot_nome}
											botAvatar={dados.previa.bot_avatar}
										/>
									</div>
								)}
							</li>
						);
					})}
				</ol>
			)}
		</GlassPanel>
	);
}
