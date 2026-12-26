"use client";

import { useState, type ReactNode } from "react";
import { Eraser, Loader2, Lock, LockOpen, Megaphone, RefreshCw, Timer, type LucideIcon } from "lucide-react";
import { Campo, Section } from "@/components/dash-ui";
import { CampoNumero } from "@/components/CampoNumero";
import { CanalUnico } from "@/components/PaginaConfig";
import { SelectSimples } from "@/components/SelectSimples";
import type { CanalOpcao } from "@/components/seletores";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";

type Canal = CanalOpcao & { trancado: boolean; lento: number };
export type AcoesDisponiveis = { canais: boolean; limpar: boolean; aviso: boolean; paineis: boolean; lista_canais: Canal[] };
type Janela = "aviso" | "trancar" | "lento" | "limpar";

const TEMPOS = [
	[0, "Desligado"],
	[5, "5 segundos"],
	[10, "10 segundos"],
	[30, "30 segundos"],
	[60, "1 minuto"],
	[300, "5 minutos"],
	[900, "15 minutos"],
	[3600, "1 hora"],
	[21600, "6 horas"],
] as const;

export function AcoesRapidas({ acoes, aoMudar }: { acoes: AcoesDisponiveis; aoMudar: () => void }) {
	const { toast } = useToast();
	const [janela, setJanela] = useState<Janela | null>(null);
	const [ocupado, setOcupado] = useState(false);
	const [canal, setCanal] = useState("");
	const [titulo, setTitulo] = useState("");
	const [texto, setTexto] = useState("");
	const [quantidade, setQuantidade] = useState(50);
	const [segundos, setSegundos] = useState(10);
	const escolhido = acoes.lista_canais.find((c) => c.id === canal);

	const executar = async (acao: string, dados: object = {}) => {
		try {
			setOcupado(true);
			toast({ title: (await api.post(`/api/dashboard/acoes/${acao}`, dados)).mensagem });
			setJanela(null);
			setTitulo("");
			setTexto("");
			aoMudar();
		} catch (e: any) {
			toast({ title: "Não deu certo", description: e?.message, variant: "destructive" });
		} finally {
			setOcupado(false);
		}
	};
	const abrir = (j: Janela) => {
		setCanal("");
		setJanela(j);
	};

	const botoes = [
		acoes.aviso && { icone: Megaphone, nome: "Enviar aviso", texto: "Mensagem do bot num canal", fazer: () => abrir("aviso") },
		acoes.canais && { icone: Lock, nome: "Trancar canal", texto: "Trava ou libera as mensagens", fazer: () => abrir("trancar") },
		acoes.canais && { icone: Timer, nome: "Modo lento", texto: "Tempo entre mensagens", fazer: () => abrir("lento") },
		acoes.limpar && { icone: Eraser, nome: "Limpar chat", texto: "Apaga até 100 mensagens", fazer: () => abrir("limpar") },
		acoes.paineis && { icone: RefreshCw, nome: "Atualizar painéis", texto: "Refaz os painéis publicados", fazer: () => executar("paineis") },
	].filter(Boolean) as { icone: LucideIcon; nome: string; texto: string; fazer: () => void }[];
	if (!botoes.length) return null;

	const janelas: Record<Janela, { titulo: string; descricao: string; corpo?: ReactNode; botao: string; perigo?: boolean; pronto?: boolean; fazer: () => void }> = {
		aviso: {
			titulo: "Enviar aviso",
			descricao: "O bot envia na hora, sem marcar ninguém.",
			corpo: (
				<>
					<Campo label="Título (opcional)">
						<Input value={titulo} maxLength={100} onChange={(e) => setTitulo(e.target.value)} />
					</Campo>
					<Campo label="Aviso">
						<Textarea value={texto} maxLength={3000} rows={5} onChange={(e) => setTexto(e.target.value)} />
					</Campo>
				</>
			),
			botao: "Enviar",
			pronto: !!texto.trim(),
			fazer: () => executar("aviso", { canal, titulo, texto }),
		},
		trancar: {
			titulo: escolhido?.trancado ? "Destrancar canal" : "Trancar canal",
			descricao: escolhido?.trancado ? "Este canal está trancado. Destrancar volta ao normal." : "Ninguém escreve no canal, menos cargos com permissão própria.",
			botao: escolhido?.trancado ? "Destrancar" : "Trancar",
			fazer: () => executar("canal", { canal, acao: escolhido?.trancado ? "destrancar" : "trancar" }),
		},
		lento: {
			titulo: "Modo lento",
			descricao: escolhido?.lento ? `Hoje: ${TEMPOS.find(([s]) => s === escolhido.lento)?.[1] || `${escolhido.lento} segundos`}.` : "Cada pessoa espera um tempo entre as mensagens.",
			corpo: (
				<Campo label="Tempo entre mensagens">
					<SelectSimples rotulo="Tempo entre mensagens" valor={String(segundos)} onChange={(v) => setSegundos(Number(v))} opcoes={TEMPOS.map(([s, label]) => ({ valor: String(s), label }))} />
				</Campo>
			),
			botao: "Aplicar",
			fazer: () => executar("canal", { canal, acao: "lento", segundos }),
		},
		limpar: {
			titulo: "Limpar chat",
			descricao: "Apaga as mensagens mais recentes. Não dá para desfazer.",
			corpo: (
				<Campo label="Quantas mensagens" ajuda="Só as dos últimos 14 dias, por limite do Discord.">
					<CampoNumero valor={quantidade} min={1} max={100} className="w-28" onChange={setQuantidade} />
				</Campo>
			),
			botao: `Apagar ${quantidade}`,
			perigo: true,
			fazer: () => executar("limpar", { canal, quantidade }),
		},
	};
	const j = janela && janelas[janela];

	return (
		<Section label="Ações rápidas">
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
				{botoes.map(({ icone: Icone, nome, texto: legenda, fazer }) => (
					<button key={nome} type="button" disabled={ocupado} onClick={fazer} className="flex items-center gap-3 border border-border bg-card p-4 text-left transition-colors hover:border-forte hover:bg-accent disabled:opacity-60">
						<span className="flex h-10 w-10 shrink-0 items-center justify-center border border-border text-foreground">
							<Icone className="h-5 w-5" />
						</span>
						<span className="min-w-0">
							<span className="block text-sm font-bold">{nome}</span>
							<span className="block text-xs text-muted-foreground">{legenda}</span>
						</span>
					</button>
				))}
			</div>
			<Dialog open={!!j} onOpenChange={(v) => !v && !ocupado && setJanela(null)}>
				{j && (
					<DialogContent className="sm:max-w-md">
						<DialogHeader>
							<DialogTitle>{j.titulo}</DialogTitle>
							<DialogDescription>{j.descricao}</DialogDescription>
						</DialogHeader>
						<div className="space-y-4">
							<Campo label="Canal">
								<CanalUnico canais={acoes.lista_canais} valor={canal} onChange={setCanal} />
							</Campo>
							{j.corpo}
						</div>
						<DialogFooter>
							<Button variant="outline" disabled={ocupado} onClick={() => setJanela(null)}>
								Cancelar
							</Button>
							<Button variant={j.perigo ? "destructive" : "default"} disabled={ocupado || !canal || j.pronto === false} onClick={j.fazer}>
								{ocupado ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : janela === "trancar" && escolhido?.trancado ? <LockOpen className="mr-2 h-4 w-4" /> : null}
								{j.botao}
							</Button>
						</DialogFooter>
					</DialogContent>
				)}
			</Dialog>
		</Section>
	);
}
