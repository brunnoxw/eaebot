"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Archive, ArrowLeft, ChevronLeft, ChevronRight, Download, Loader2, Recycle, Server, Shield, Trash2, TriangleAlert } from "lucide-react";
import { Abas, Carregando, EmptyState } from "@/components/dash-ui";
import { Etiqueta, Rotulo } from "@/components/marca/Rotulo";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { dataHora, plural, rotaBackup, salvarJson, tamanhoLegivel, type RespostaBackup } from "../../tipos";
import { ItensFaltando } from "./ItensFaltando";
import { ListaCargos } from "./ListaCargos";
import { PreviaServidor } from "./PreviaServidor";

const LISTA = "/dashboard/protecao/recriacao";
const ABAS = ["servidor", "cargos", "faltando"] as const;
type Aba = (typeof ABAS)[number];

export default function BackupPage() {
	const { id } = useParams<{ id: string }>();
	const parametros = useSearchParams();
	const router = useRouter();
	const { toast } = useToast();
	const { can } = useAuth();
	const podeGerenciar = can("recriacao_gerenciar");

	const pedida = parametros.get("aba") as Aba;
	const [aba, setAba] = useState<Aba>(ABAS.includes(pedida) ? pedida : "servidor");
	const [dados, setDados] = useState<RespostaBackup | null>(null);
	const [erro, setErro] = useState<string | null>(null);
	const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
	const [confirmar, setConfirmar] = useState<{ tipo: "apagar" } | { tipo: "restaurar"; ids: string[] | null } | null>(null);
	const [enviando, setEnviando] = useState(false);

	const carregar = useCallback(async () => {
		const res = await api.get(`/api/recriacao/backups/${id}`);
		if (!res?.sucesso) throw new Error(res?.erro || "Falha ao abrir o backup");
		setDados(res);
	}, [id]);

	useEffect(() => {
		setErro(null);
		carregar().catch((e: any) => setErro(e?.message || "Falha ao abrir o backup"));
	}, [carregar]);

	const restaurando = !!dados?.restauracao;
	useEffect(() => {
		if (!restaurando) return;
		const t = setInterval(async () => {
			try {
				const res = await api.get("/api/recriacao/config");
				const restauracao = res?.estado?.restauracao || null;
				if (restauracao) setDados((d) => (d ? { ...d, restauracao } : d));
				else await carregar();
			} catch {}
		}, 3000);
		return () => clearInterval(t);
	}, [restaurando, carregar]);

	const falta = useMemo(
		() => new Set([...(dados?.faltando?.cargos || []), ...(dados?.faltando?.canais || [])].map((i) => i.id)),
		[dados]
	);

	const voltar = (
		<Link href={LISTA} className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground">
			<ArrowLeft className="h-4 w-4" />
			Todos os backups
		</Link>
	);

	if (erro) {
		return (
			<div className="space-y-6 p-4 md:p-6">
				{voltar}
				<EmptyState icon={Archive} title="Não deu para abrir este backup" description={erro} className="min-h-[50vh]" />
			</div>
		);
	}
	if (!dados) return <Carregando texto="Abrindo o backup" className="min-h-[70vh]" />;

	const { backup, servidor, vizinhos, autor, restauracao } = dados;
	const { totais } = backup;
	const totalItens = totais.cargos + totais.canais + totais.categorias;
	const existem = Math.max(0, totalItens - falta.size);
	const criado = new Date(backup.criado);
	const ocupado = enviando || restaurando;

	const executar = async () => {
		if (!confirmar) return;
		const acao = confirmar;
		setConfirmar(null);
		try {
			setEnviando(true);
			if (acao.tipo === "apagar") {
				const res = await api.delete(`/api/recriacao/backups/${id}`);
				if (!res?.sucesso) throw new Error(res?.erro || "Falha ao apagar");
				toast({ title: "Backup apagado" });
				router.push(LISTA);
				return;
			}
			const res = await api.post("/api/recriacao/restaurar", { backupId: id, ids: acao.ids });
			if (!res?.sucesso) throw new Error(res?.erro || "Falha ao restaurar");
			toast({ title: "Restauração iniciada", description: `${plural(res.total, "item", "itens")} na fila.` });
			setSelecionados(new Set());
			setDados((d) => (d ? { ...d, restauracao: { total: res.total, feitos: 0, falhas: 0 } } : d));
		} catch (e: any) {
			toast({ title: "Erro", description: e?.message, variant: "destructive" });
		} finally {
			setEnviando(false);
		}
	};

	const vizinho = (destino: string | null, rotulo: string, Icone: typeof ChevronLeft) =>
		destino ? (
			<Button asChild variant="outline" size="icon" className="h-9 w-9">
				<Link href={rotaBackup(destino)} aria-label={rotulo} title={rotulo}>
					<Icone className="h-4 w-4" />
				</Link>
			</Button>
		) : (
			<Button variant="outline" size="icon" className="h-9 w-9" disabled aria-label={rotulo}>
				<Icone className="h-4 w-4" />
			</Button>
		);

	const numeros: [string, string][] = [
		["Cargos", totais.cargos.toLocaleString("pt-BR")],
		["Categorias", totais.categorias.toLocaleString("pt-BR")],
		["Canais", totais.canais.toLocaleString("pt-BR")],
		["Permissões de canal", totais.overwrites.toLocaleString("pt-BR")],
		["Tamanho", tamanhoLegivel(backup.tamanho)],
	];

	return (
		<div className="space-y-6 p-4 md:p-6">
			<div className="flex items-center justify-between gap-3">
				{voltar}
				<div className="flex gap-1.5">
					{vizinho(vizinhos.anterior, "Backup anterior", ChevronLeft)}
					{vizinho(vizinhos.proximo, "Backup seguinte", ChevronRight)}
				</div>
			</div>

			<section className="border border-border bg-card">
				<div className="pontos flex flex-col gap-6 p-5 sm:p-7 lg:flex-row lg:items-center lg:justify-between">
					<div className="flex min-w-0 items-center gap-5">
						{servidor.icone ? (
							<img src={servidor.icone} alt="" className="h-16 w-16 shrink-0 rounded-foto object-cover sm:h-20 sm:w-20" />
						) : (
							<span className="flex h-16 w-16 shrink-0 items-center justify-center border border-forte bg-background sm:h-20 sm:w-20">
								<Archive className="h-7 w-7" />
							</span>
						)}
						<div className="min-w-0">
							<Rotulo className="truncate">Backup de {servidor.nome}</Rotulo>
							<h1 className="titulo mt-1.5">
								{criado.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" })}
								<span className="whitespace-nowrap text-muted-foreground"> às {criado.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
							</h1>
							<div className="mt-3 flex flex-wrap gap-1.5">
								{!vizinhos.proximo && <Etiqueta cheia>mais recente</Etiqueta>}
								<Etiqueta className="bg-card">{backup.origem === "manual" ? `manual${autor ? ` · ${autor.nome}` : ""}` : "automático"}</Etiqueta>
							</div>
						</div>
					</div>
					<div className="flex shrink-0 flex-wrap gap-2">
						{podeGerenciar && falta.size > 0 && (
							<Button className="w-full sm:w-auto" disabled={ocupado} onClick={() => setConfirmar({ tipo: "restaurar", ids: null })}>
								<Recycle className="mr-2 h-4 w-4" />
								Recriar tudo que falta
							</Button>
						)}
						<Button variant="outline" className="bg-card" onClick={() => salvarJson(backup)}>
							<Download className="mr-2 h-4 w-4" />
							Baixar
						</Button>
						{podeGerenciar && (
							<Button variant="outline" size="icon" className="bg-card hover:border-destructive hover:text-destructive" disabled={ocupado} onClick={() => setConfirmar({ tipo: "apagar" })} aria-label="Apagar backup" title="Apagar backup">
								<Trash2 className="h-4 w-4" />
							</Button>
						)}
					</div>
				</div>

				<dl className="grid grid-cols-2 gap-px border-y border-border bg-border sm:grid-cols-3 lg:grid-cols-5">
					{numeros.map(([nome, valor]) => (
						<div key={nome} className="flex flex-col-reverse justify-end gap-1.5 bg-card px-5 py-4 last:col-span-2 lg:last:col-span-1">
							<dt className="text-xs text-muted-foreground">{nome}</dt>
							<dd className="numero text-2xl leading-none">{valor}</dd>
						</div>
					))}
				</dl>

				<div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4">
					{restauracao ? (
						<p className="flex items-center gap-2 text-sm font-medium" role="status">
							<Loader2 className="h-4 w-4 animate-spin" />
							Recriando {restauracao.feitos} de {restauracao.total}
							{restauracao.falhas > 0 && <span className="text-destructive">({plural(restauracao.falhas, "falhou", "falharam")})</span>}
						</p>
					) : (
						<p className="text-sm">
							<b className="numero">{existem.toLocaleString("pt-BR")}</b> de <b className="numero">{totalItens.toLocaleString("pt-BR")}</b> itens ainda existem no servidor
						</p>
					)}
					<div className="h-2 min-w-40 flex-1 border border-forte">
						<div
							className="h-full bg-primary transition-[width] duration-500"
							style={{ width: `${restauracao ? (restauracao.feitos / Math.max(1, restauracao.total)) * 100 : (existem / Math.max(1, totalItens)) * 100}%` }}
						/>
					</div>
					{!restauracao && falta.size > 0 && aba !== "faltando" && (
						<button type="button" onClick={() => setAba("faltando")} className="text-sm font-semibold underline underline-offset-4 hover:text-muted-foreground">
							Ver {plural(falta.size, "item apagado", "itens apagados")}
						</button>
					)}
				</div>
			</section>

			<Abas
				abas={[
					{ id: "servidor", label: "Servidor", icone: Server },
					{ id: "cargos", label: "Cargos", icone: Shield },
					{ id: "faltando", label: "Faltando", icone: TriangleAlert, total: falta.size },
				]}
				valor={aba}
				onChange={setAba}
				className="grid-cols-3"
			/>

			{aba === "servidor" && <PreviaServidor key={backup.id} dados={dados} falta={falta} />}
			{aba === "cargos" && <ListaCargos key={backup.id} dados={dados} falta={falta} />}
			{aba === "faltando" && (
				<ItensFaltando
					faltando={dados.faltando}
					selecionados={selecionados}
					onSelecionar={setSelecionados}
					podeRecriar={podeGerenciar}
					ocupado={ocupado}
					onRecriar={(ids) => setConfirmar({ tipo: "restaurar", ids })}
				/>
			)}

			<AlertDialog open={!!confirmar} onOpenChange={(v) => !v && setConfirmar(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							{confirmar?.tipo === "restaurar"
								? confirmar.ids
									? `Recriar ${plural(confirmar.ids.length, "item", "itens")}?`
									: "Recriar tudo que falta?"
								: "Apagar este backup?"}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{confirmar?.tipo === "restaurar"
								? "O bot cria os cargos primeiro, depois as categorias e os canais, com as permissões e os membros salvos no backup. Pode levar alguns minutos por causa dos limites do Discord."
								: `O backup de ${dataHora(backup.criado)} some para sempre. Os outros continuam salvos.`}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancelar</AlertDialogCancel>
						<AlertDialogAction
							onClick={executar}
							className={confirmar?.tipo === "apagar" ? "border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined}
						>
							{confirmar?.tipo === "apagar" ? "Apagar backup" : "Recriar"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
