"use client";

import { AlertTriangle, Hash, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState, GlassPanel } from "@/components/dash-ui";
import { ChannelPicker } from "@/components/seletores";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CATEGORIAS, CATEGORIAS_LABEL, chavesDe, eventoDe, TODAS_CHAVES } from "./eventos";

export type CanalLog = { id: string; nome: string; podeEnviar: boolean };
export type MapaLogs = Record<string, string>;

const TODOS = "todos";
const DESLIGADOS = "desligados";
const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const estado = (chaves: string[], marcados: Set<string>) => {
	const n = chaves.filter((c) => marcados.has(c)).length;
	return n === 0 ? false : n === chaves.length ? true : "indeterminate";
};

export function ListaLogs({ mapa, canais, onMudar }: { mapa: MapaLogs; canais: CanalLog[]; onMudar: (chaves: string[], canal: string) => void }) {
	const [marcados, setMarcados] = useState<Set<string>>(new Set());
	const [filtro, setFiltro] = useState(TODOS);
	const [busca, setBusca] = useState("");
	const porId = useMemo(() => new Map(canais.map((c) => [c.id, c])), [canais]);

	const usados = useMemo(() => {
		const total = new Map<string, number>();
		for (const c of TODAS_CHAVES) if (mapa[c]) total.set(mapa[c], (total.get(mapa[c]) || 0) + 1);
		return [...total].sort((a, b) => b[1] - a[1]);
	}, [mapa]);
	const desligados = TODAS_CHAVES.filter((c) => !mapa[c]).length;
	const filtroAtual = filtro === TODOS || filtro === DESLIGADOS || usados.some(([id]) => id === filtro) ? filtro : TODOS;

	const problema = (id: string) => (!id ? "" : !porId.has(id) ? "Este canal foi apagado. Escolha outro." : porId.get(id)?.podeEnviar ? "" : "O bot não consegue enviar mensagens neste canal.");
	const visivel = (chave: string) => {
		const e = eventoDe(chave);
		const canal = mapa[chave];
		if (filtroAtual === DESLIGADOS ? canal : filtroAtual !== TODOS && canal !== filtroAtual) return false;
		return !busca.trim() || semAcento(`${e.name} ${e.desc} ${porId.get(canal)?.nome || ""}`).includes(semAcento(busca.trim()));
	};
	const grupos = CATEGORIAS.map((cat) => ({ cat, chaves: chavesDe(cat).filter(visivel) })).filter((g) => g.chaves.length);
	const visiveis = grupos.flatMap((g) => g.chaves);
	const escolhidos = visiveis.filter((c) => marcados.has(c));

	const marcar = (chaves: string[], sim: boolean) =>
		setMarcados((antes) => {
			const novo = new Set(antes);
			for (const c of chaves) sim ? novo.add(c) : novo.delete(c);
			return novo;
		});
	const aplicar = (canal: string) => {
		onMudar(escolhidos, canal);
		setMarcados(new Set());
		if (filtroAtual !== TODOS) setFiltro(TODOS);
	};

	const chip = (id: string, nome: string, total: number, aviso?: string) => (
		<button
			key={id}
			type="button"
			aria-pressed={filtroAtual === id}
			title={aviso || undefined}
			onClick={() => {
				setFiltro(filtroAtual === id ? TODOS : id);
				setMarcados(new Set());
			}}
			className={cn("inline-flex max-w-full items-center gap-1.5 border px-2.5 py-1.5 text-xs transition-colors", filtroAtual === id ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary")}
		>
			{aviso ? <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> : ![TODOS, DESLIGADOS].includes(id) && <Hash className="h-3.5 w-3.5 shrink-0 opacity-60" />}
			<span className="truncate">{nome}</span>
			<span className="numero font-semibold">{total}</span>
		</button>
	);

	return (
		<GlassPanel title="O que registrar" description="Marque os logs, escolha o canal e pronto. Log sem canal fica desligado." bodyClassName="p-0">
			<div className="space-y-3 px-5 py-4">
				<div className="relative">
					<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
					<Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar um log, como ban, call ou cargo" className="h-11 pl-10" aria-label="Buscar log" />
				</div>
				<div className="flex flex-wrap gap-1.5">
					{chip(TODOS, "Todos", TODAS_CHAVES.length)}
					{usados.map(([id, n]) => chip(id, porId.get(id)?.nome || "Canal apagado", n, problema(id)))}
					{desligados > 0 && chip(DESLIGADOS, "Desligados", desligados)}
				</div>
			</div>

			<div className={cn("sticky top-16 z-20 flex flex-wrap items-center gap-x-4 gap-y-3 border-y bg-card px-5 py-3", escolhidos.length ? "border-primary" : "border-border")}>
				<label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-sm">
					<Checkbox checked={visiveis.length ? estado(visiveis, marcados) : false} onCheckedChange={(v) => marcar(visiveis, v === true)} disabled={!visiveis.length} />
					<span className="font-medium" aria-live="polite">
						{escolhidos.length ? `${escolhidos.length} ${escolhidos.length === 1 ? "marcado" : "marcados"}` : "Marcar todos"}
					</span>
				</label>
				<div className="flex w-full items-center gap-2 sm:w-auto">
					<div className="min-w-0 flex-1 sm:w-64 sm:flex-none">
						<ChannelPicker canais={canais} multiplo={false} selecionados={[]} onChange={(ids) => ids[0] && aplicar(ids[0])} placeholder="Escolher canal" disabled={!escolhidos.length} />
					</div>
					<Button variant="outline" className="h-11" disabled={!escolhidos.some((c) => mapa[c])} onClick={() => aplicar("")}>
						Desligar
					</Button>
				</div>
			</div>

			{!grupos.length && <EmptyState icon={Search} title="Nenhum log encontrado" description="Tente outra palavra ou limpe o filtro." className="m-5" />}
			{grupos.map(({ cat, chaves }) => {
				const todas = chavesDe(cat);
				return (
					<section key={cat} aria-label={CATEGORIAS_LABEL[cat]} className="border-b border-border last:border-b-0">
						<label className="flex cursor-pointer items-center gap-3 border-b border-border bg-secondary px-5 py-3">
							<Checkbox checked={estado(chaves, marcados)} onCheckedChange={(v) => marcar(chaves, v === true)} aria-label={`Marcar todos de ${CATEGORIAS_LABEL[cat]}`} />
							<span className="font-bold tracking-tight">{CATEGORIAS_LABEL[cat]}</span>
							<span className="ml-auto text-xs text-muted-foreground">
								{todas.filter((c) => mapa[c]).length} de {todas.length} ligados
							</span>
						</label>
						<ul className="divide-y divide-border">
							{chaves.map((chave) => {
								const e = eventoDe(chave);
								const Icone = e.icon;
								const canal = mapa[chave];
								const aviso = problema(canal);
								return (
									<li key={chave} className={cn("flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-3 transition-colors", marcados.has(chave) && "bg-accent")}>
										<label className="flex min-w-0 flex-1 basis-60 cursor-pointer items-center gap-3">
											<Checkbox checked={marcados.has(chave)} onCheckedChange={(v) => marcar([chave], v === true)} />
											<Icone className={cn("h-4 w-4 shrink-0", canal ? "text-foreground" : "text-muted-foreground")} />
											<span className="min-w-0">
												<span className={cn("block text-sm font-medium", !canal && "text-muted-foreground")}>{e.name}</span>
												<span className="block text-xs text-muted-foreground">{e.desc}</span>
											</span>
										</label>
										<div className="w-full space-y-1.5 md:w-72">
											<div className="flex items-center gap-2">
												<ChannelPicker
													canais={canais}
													multiplo={false}
													selecionados={canal ? [canal] : []}
													onChange={(ids) => ids[0] && onMudar([chave], ids[0])}
													placeholder={canal ? "Canal apagado" : "Desligado"}
													className="min-w-0 flex-1"
												/>
												<Button variant="ghost" size="icon" className={cn("h-11 w-11 shrink-0", !canal && "invisible")} onClick={() => onMudar([chave], "")} aria-label={`Desligar ${e.name}`} title="Desligar">
													<X className="h-4 w-4" />
												</Button>
											</div>
											{aviso && (
												<p className="flex items-center gap-1.5 text-xs text-destructive">
													<AlertTriangle className="h-3.5 w-3.5 shrink-0" />
													{aviso}
												</p>
											)}
										</div>
									</li>
								);
							})}
						</ul>
					</section>
				);
			})}
		</GlassPanel>
	);
}
