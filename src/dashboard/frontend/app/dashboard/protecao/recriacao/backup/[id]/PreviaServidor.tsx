"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, Check, ChevronDown, ChevronRight, Lock, Search, Users, X, type LucideIcon } from "lucide-react";
import { RolePicker, corDoCargo } from "@/components/seletores";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { UsuarioOpcao } from "@/components/UserPicker";
import { cn } from "@/lib/utils";
import { cargoVeCanal, ehPrivado, permissoesDoCanal } from "../../permissoes";
import { CATEGORIA, ICONE_CANAL, NOME_CANAL, ehVoz, hex, plural, type CanalBackup, type Overwrite, type RespostaBackup } from "../../tipos";

const LIMITE_POR_GRUPO = 25;

const duracao = (segundos: number) =>
	segundos >= 3600 ? `${Math.round(segundos / 360) / 10}h` : segundos >= 60 ? `${Math.round(segundos / 60)} min` : `${segundos}s`;

const doisDigitos = (n: number) => String(n).padStart(2, "0");

export function FotoDiscord({ pessoa, className }: { pessoa?: UsuarioOpcao; className?: string }) {
	const classe = cn("h-8 w-8 shrink-0 rounded-discord", className);
	if (pessoa?.avatar) return <img src={pessoa.avatar} alt="" loading="lazy" className={cn(classe, "object-cover")} />;
	return (
		<span className={cn(classe, "flex items-center justify-center bg-[#5865f2] text-xs font-semibold text-white")}>
			{(pessoa?.nome || "?").slice(0, 1).toUpperCase()}
		</span>
	);
}

function Apagado() {
	return <span className="shrink-0 rounded-foto bg-[#da373c] px-1.5 text-[11px] font-semibold leading-4 text-white">apagado</span>;
}

function LinhaPermissoes({ icone: Icone, titulo, cor, itens }: { icone: LucideIcon; titulo: string; cor: string; itens: string[] }) {
	if (!itens.length) return null;
	return (
		<div>
			<p className="text-xs font-semibold text-[#b5bac1]">{titulo}</p>
			<ul className="mt-1.5 grid gap-x-4 gap-y-1 sm:grid-cols-2">
				{itens.map((nome) => (
					<li key={nome} className="flex items-start gap-2 text-sm text-[#dbdee1]">
						<Icone className="mt-0.5 h-4 w-4 shrink-0" style={{ color: cor }} strokeWidth={2.5} />
						{nome}
					</li>
				))}
			</ul>
		</div>
	);
}

function LinhaOverwrite({ overwrite, nome, marca }: { overwrite: Overwrite; nome: string; marca: ReactNode }) {
	const [aberta, setAberta] = useState(false);
	const permite = permissoesDoCanal(overwrite.allow);
	const nega = permissoesDoCanal(overwrite.deny);
	const vazio = !permite.length && !nega.length;
	return (
		<div className="overflow-hidden rounded-foto bg-[#2b2d31]">
			<button
				type="button"
				disabled={vazio}
				aria-expanded={aberta}
				onClick={() => setAberta(!aberta)}
				className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors enabled:hover:bg-[#35373c]"
			>
				{marca}
				<span className="min-w-0 flex-1 truncate text-sm font-medium text-[#f2f3f5]">{nome}</span>
				{vazio && <span className="text-xs text-[#949ba4]">sem mudanças</span>}
				{permite.length > 0 && (
					<span className="flex items-center gap-1 text-xs font-semibold text-[#23a55a]" title="Permissões liberadas">
						<Check className="h-3.5 w-3.5" strokeWidth={3} />
						{permite.length}
					</span>
				)}
				{nega.length > 0 && (
					<span className="flex items-center gap-1 text-xs font-semibold text-[#f87171]" title="Permissões negadas">
						<X className="h-3.5 w-3.5" strokeWidth={3} />
						{nega.length}
					</span>
				)}
				{!vazio && <ChevronDown className={cn("h-4 w-4 shrink-0 text-[#949ba4] transition-transform", aberta && "rotate-180")} />}
			</button>
			{aberta && (
				<div className="space-y-4 border-t border-[#1e1f22] px-3 py-3">
					<LinhaPermissoes icone={Check} titulo="Liberado" cor="#23a55a" itens={permite} />
					<LinhaPermissoes icone={X} titulo="Negado" cor="#f87171" itens={nega} />
				</div>
			)}
		</div>
	);
}

export function PreviaServidor({ dados, falta }: { dados: RespostaBackup; falta: Set<string> }) {
	const { backup, servidor, pessoas, cargos_fora } = dados;
	const [busca, setBusca] = useState("");
	const [verComo, setVerComo] = useState<string | null>(null);
	const [fechadas, setFechadas] = useState<Set<string>>(new Set());
	const [escolhido, setEscolhido] = useState<string | null>(null);
	const [detalheNoCelular, setDetalheNoCelular] = useState(false);

	const pessoaPorId = useMemo(() => new Map(pessoas.map((p) => [p.id, p])), [pessoas]);
	const cargoPorId = useMemo(() => new Map(backup.cargos.map((c) => [c.id, c])), [backup]);
	const foraPorId = useMemo(() => new Map(cargos_fora.map((c) => [c.id, c])), [cargos_fora]);
	const everyone = cargoPorId.get(servidor.id);
	const cargoVisao = verComo ? cargoPorId.get(verComo) : undefined;

	const grupos = useMemo(() => {
		const termo = busca.trim().toLowerCase();
		const categorias = backup.canais.filter((c) => c.tipo === CATEGORIA);
		const ids = new Set(categorias.map((c) => c.id));
		const canais = backup.canais
			.filter((c) => c.tipo !== CATEGORIA)
			.filter((c) => !cargoVisao || cargoVeCanal(c, cargoVisao, everyone))
			.sort((a, b) => Number(ehVoz(a.tipo)) - Number(ehVoz(b.tipo)) || a.posicao - b.posicao);
		const lista: { categoria: CanalBackup | null; canais: CanalBackup[] }[] = [
			{ categoria: null, canais: canais.filter((c) => !c.parentId || !ids.has(c.parentId)) },
			...categorias.map((categoria) => ({ categoria, canais: canais.filter((c) => c.parentId === categoria.id) })),
		];
		return lista
			.map((g) =>
				termo && !g.categoria?.nome.toLowerCase().includes(termo)
					? { ...g, canais: g.canais.filter((c) => c.nome.toLowerCase().includes(termo)) }
					: g
			)
			.filter((g) => g.canais.length > 0 || (g.categoria && !cargoVisao && (!termo || g.categoria.nome.toLowerCase().includes(termo))));
	}, [backup, busca, cargoVisao, everyone]);

	const membrosPorCargo = useMemo(() => {
		const vistos = new Set<string>();
		return backup.cargos
			.filter((c) => c.hoist && c.id !== servidor.id)
			.map((cargo) => {
				const ids = cargo.membros.filter((id) => !vistos.has(id));
				for (const id of ids) vistos.add(id);
				return { cargo, ids: ids.sort((a, b) => Number(pessoaPorId.has(b)) - Number(pessoaPorId.has(a))) };
			})
			.filter((g) => g.ids.length > 0);
	}, [backup, servidor.id, pessoaPorId]);

	const visiveis = grupos.flatMap((g) => [...(g.categoria ? [g.categoria] : []), ...g.canais]);
	const naoCategorias = visiveis.filter((c) => c.tipo !== CATEGORIA);
	const canal = visiveis.find((c) => c.id === escolhido) || naoCategorias.find((c) => c.topico || c.overwrites.length) || naoCategorias[0] || visiveis[0];

	const abrir = (id: string) => {
		setEscolhido(id);
		setDetalheNoCelular(true);
	};
	const alternar = (id: string) =>
		setFechadas((s) => {
			const n = new Set(s);
			if (!n.delete(id)) n.add(id);
			return n;
		});

	const opcoesCargo = backup.cargos.map((c) => ({
		id: c.id,
		nome: c.nome,
		cor: hex(c.cores?.[0]),
		membros: c.id === servidor.id ? undefined : c.membros.length,
	}));

	const linhaCanal = (c: CanalBackup) => {
		const Icone = ICONE_CANAL[c.tipo] || ICONE_CANAL[0];
		const ativo = canal?.id === c.id;
		return (
			<button
				key={c.id}
				type="button"
				aria-current={ativo || undefined}
				onClick={() => abrir(c.id)}
				className={cn(
					"flex w-full items-center gap-1.5 rounded-foto px-2 py-1.5 text-left text-[15px] font-medium transition-colors",
					ativo ? "bg-[#404249] text-white" : "text-[#949ba4] hover:bg-[#35373c] hover:text-[#dbdee1]"
				)}
			>
				<span className="relative shrink-0">
					<Icone className="h-5 w-5 text-[#80848e]" />
					{ehPrivado(c, servidor.id) && <Lock className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 fill-[#2b2d31] text-[#b5bac1]" strokeWidth={3} aria-label="Canal privado" />}
				</span>
				<span className={cn("min-w-0 flex-1 truncate", falta.has(c.id) && "line-through decoration-[#f87171]")}>{c.nome}</span>
				{falta.has(c.id) && <Apagado />}
				{!!c.limite && ehVoz(c.tipo) && (
					<span className="shrink-0 rounded-foto bg-[#1e1f22] px-1.5 text-[11px] tabular-nums leading-4">00 / {doisDigitos(c.limite)}</span>
				)}
			</button>
		);
	};

	const detalhes = canal
		? [
				["Tipo", NOME_CANAL[canal.tipo] || "Canal"],
				canal.slowmode ? ["Modo lento", duracao(canal.slowmode)] : null,
				ehVoz(canal.tipo) ? ["Limite de pessoas", canal.limite ? String(canal.limite) : "Sem limite"] : null,
				canal.bitrate ? ["Qualidade do áudio", `${Math.round(canal.bitrate / 1000)} kbps`] : null,
				ehVoz(canal.tipo) ? ["Região", canal.regiao || "Automática"] : null,
				canal.arquivamento ? ["Arquivar tópicos em", duracao(canal.arquivamento * 60)] : null,
				["Acesso", ehPrivado(canal, servidor.id) ? "Privado" : "Aberto a todos"],
				canal.nsfw ? ["Restrição de idade", "Ligada"] : null,
			].filter((d): d is string[] => !!d)
		: [];

	const infoOverwrite = (o: Overwrite) => {
		if (o.tipo === 1) {
			const pessoa = pessoaPorId.get(o.id);
			return { nome: pessoa?.nome || `Membro ${o.id}`, marca: <FotoDiscord pessoa={pessoa} className="h-5 w-5 text-[10px]" /> };
		}
		const cargo = cargoPorId.get(o.id);
		const fora = foraPorId.get(o.id);
		const cor = cargo ? hex(cargo.cores?.[0]) : fora?.cor;
		return {
			nome: cargo?.nome || fora?.nome || "Cargo apagado",
			marca: <span className="mx-1 h-3 w-3 shrink-0 rounded-discord" style={{ backgroundColor: cor && cor !== "#000000" ? cor : "#99aab5" }} />,
		};
	};

	const Icone = canal ? ICONE_CANAL[canal.tipo] || ICONE_CANAL[0] : null;
	const overwrites = canal
		? [...canal.overwrites].sort(
				(a, b) =>
					Number(b.id === servidor.id) - Number(a.id === servidor.id) ||
					a.tipo - b.tipo ||
					(cargoPorId.get(b.id)?.posicao ?? 0) - (cargoPorId.get(a.id)?.posicao ?? 0)
			)
		: [];

	return (
		<div className="space-y-3">
			<div className="grid gap-3 lg:grid-cols-2">
				<div className="relative">
					<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
					<Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar canal ou categoria" aria-label="Buscar canal ou categoria" className="h-11 pl-10" />
				</div>
				<div className="flex gap-2">
					<RolePicker cargos={opcoesCargo} selecionados={verComo ? [verComo] : []} onChange={([id]) => setVerComo(id || null)} multiplo={false} paraDar={false} placeholder="Ver o servidor como um cargo" />
					{verComo && (
						<Button variant="outline" size="icon" className="h-11 w-11 shrink-0" onClick={() => setVerComo(null)} aria-label="Voltar a ver tudo">
							<X className="h-4 w-4" />
						</Button>
					)}
				</div>
			</div>

			<div className="overflow-hidden border border-forte bg-[#313338] text-[#dbdee1]">
				{cargoVisao && (
					<div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-[#5865f2] px-4 py-2 text-sm font-medium text-white">
						<span>
							Você está vendo o servidor com o cargo <b>{cargoVisao.nome}</b>
						</span>
						<button type="button" onClick={() => setVerComo(null)} className="rounded-foto border border-white px-2 py-0.5 text-xs font-semibold hover:bg-white hover:text-[#5865f2]">
							Ver tudo
						</button>
					</div>
				)}
				<div className="grid grid-cols-[minmax(0,1fr)] md:h-[clamp(480px,calc(100vh-14rem),820px)] md:grid-cols-[260px_minmax(0,1fr)] 2xl:grid-cols-[280px_minmax(0,1fr)_250px]">
					<div className={cn("min-h-0 flex-col bg-[#2b2d31] md:flex", detalheNoCelular ? "hidden" : "flex")}>
						<div className="flex h-12 shrink-0 items-center gap-2.5 border-b border-[#1e1f22] px-4">
							{servidor.icone && <img src={servidor.icone} alt="" className="h-6 w-6 rounded-foto" />}
							<span className="min-w-0 flex-1 truncate font-semibold text-[#f2f3f5]">{servidor.nome}</span>
						</div>
						<div className="scrollbar-thin max-h-[70vh] min-h-0 flex-1 space-y-4 overflow-y-auto px-2 py-3 md:max-h-none">
							{grupos.length === 0 && (
								<p className="px-2 py-6 text-center text-sm text-[#949ba4]">{busca ? "Nenhum canal com esse nome." : "Esse cargo não vê nenhum canal."}</p>
							)}
							{grupos.map(({ categoria, canais }) => {
								if (!categoria) return <div key="soltos" className="space-y-0.5">{canais.map(linhaCanal)}</div>;
								const aberta = !!busca || !fechadas.has(categoria.id);
								return (
									<div key={categoria.id}>
										<div className={cn("flex items-center rounded-foto text-[#949ba4] hover:text-[#dbdee1]", canal?.id === categoria.id && "bg-[#404249] text-white")}>
											<button type="button" onClick={() => alternar(categoria.id)} aria-expanded={aberta} aria-label={`${aberta ? "Fechar" : "Abrir"} ${categoria.nome}`} className="shrink-0 p-1.5">
												{aberta ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
											</button>
											<button type="button" onClick={() => abrir(categoria.id)} className={cn("min-w-0 flex-1 truncate py-1 text-left text-[13px] font-semibold", falta.has(categoria.id) && "line-through decoration-[#f87171]")}>
												{categoria.nome}
											</button>
											<span className="flex items-center gap-1.5 px-2">
												{falta.has(categoria.id) && <Apagado />}
												<span className="text-[11px] tabular-nums">{canais.length}</span>
											</span>
										</div>
										{aberta && <div className="mt-0.5 space-y-0.5">{canais.map(linhaCanal)}</div>}
									</div>
								);
							})}
						</div>
					</div>

					<div className={cn("min-h-0 min-w-0 flex-col md:flex", detalheNoCelular ? "flex" : "hidden")}>
						{canal && Icone ? (
							<>
								<div className="flex h-12 shrink-0 items-center gap-2 border-b border-[#1e1f22] px-4">
									<button type="button" onClick={() => setDetalheNoCelular(false)} aria-label="Voltar para os canais" className="-ml-2 p-2 text-[#b5bac1] md:hidden">
										<ArrowLeft className="h-5 w-5" />
									</button>
									<Icone className="h-5 w-5 shrink-0 text-[#80848e]" />
									<span className="truncate font-semibold text-[#f2f3f5]">{canal.nome}</span>
									{canal.topico && <span className="hidden min-w-0 flex-1 truncate border-l border-[#4e5058] pl-3 text-sm text-[#949ba4] lg:block">{canal.topico}</span>}
								</div>
								<div key={canal.id} className="scrollbar-thin min-h-0 flex-1 space-y-7 overflow-y-auto p-4 sm:p-6">
									<div>
										<span className="flex h-16 w-16 items-center justify-center rounded-discord bg-[#41434a] text-white">
											<Icone className="h-9 w-9" />
										</span>
										<div className="mt-3 flex flex-wrap items-center gap-3">
											<h3 className="break-words text-2xl font-bold text-[#f2f3f5] sm:text-3xl">{canal.nome}</h3>
											{falta.has(canal.id) && <Apagado />}
										</div>
										<p className="mt-1.5 max-w-2xl whitespace-pre-wrap break-words text-[15px] leading-relaxed text-[#b5bac1]">
											{canal.topico ||
												(canal.tipo === CATEGORIA
													? `Guarda ${plural(backup.canais.filter((c) => c.parentId === canal.id).length, "canal", "canais")} neste backup.`
													: falta.has(canal.id)
														? "Este canal foi apagado do servidor e pode ser recriado."
														: "Este canal não tinha tópico quando o backup foi feito.")}
										</p>
									</div>

									<dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-[#3f4147] py-5 lg:grid-cols-3">
										{detalhes.map(([nome, valor]) => (
											<div key={nome} className="min-w-0">
												<dt className="text-xs font-medium text-[#949ba4]">{nome}</dt>
												<dd className="mt-0.5 truncate text-[15px] font-semibold text-[#f2f3f5]">{valor}</dd>
											</div>
										))}
									</dl>

									<div>
										<h4 className="font-semibold text-[#f2f3f5]">Permissões salvas</h4>
										<p className="mt-0.5 text-sm text-[#949ba4]">
											{overwrites.length ? "Toque em um cargo ou membro para ver o que ele pode fazer aqui." : "Usa as permissões normais dos cargos, sem nada especial."}
										</p>
										<div className="mt-3 space-y-1.5">
											{overwrites.map((o) => (
												<LinhaOverwrite key={o.id} overwrite={o} {...infoOverwrite(o)} />
											))}
										</div>
									</div>
								</div>
							</>
						) : (
							<p className="m-auto p-10 text-sm text-[#949ba4]">Nenhum canal para mostrar.</p>
						)}
					</div>

					<div className="hidden min-h-0 flex-col border-l border-[#1e1f22] bg-[#2b2d31] 2xl:flex">
						<div className="flex h-12 shrink-0 items-center gap-2 border-b border-[#1e1f22] px-4 text-sm font-semibold text-[#f2f3f5]">
							<Users className="h-4 w-4 text-[#b5bac1]" />
							Membros
						</div>
						<div className="scrollbar-thin min-h-0 flex-1 space-y-5 overflow-y-auto px-2 py-4">
							{membrosPorCargo.length === 0 && (
								<p className="px-2 text-sm leading-relaxed text-[#949ba4]">
									{backup.totais.membros ? "Nenhum cargo aparece separado na lista de membros." : "Este backup foi feito sem guardar os membros dos cargos."}
								</p>
							)}
							{membrosPorCargo.map(({ cargo, ids }) => (
								<div key={cargo.id}>
									<p className="truncate px-2 pb-1 text-[13px] font-semibold text-[#949ba4]">
										{cargo.nome} — {ids.length}
									</p>
									{ids.slice(0, LIMITE_POR_GRUPO).map((id) => {
										const pessoa = pessoaPorId.get(id);
										return (
											<div key={id} className="flex items-center gap-3 rounded-foto px-2 py-1 hover:bg-[#35373c]">
												<FotoDiscord pessoa={pessoa} />
												<span className="truncate text-[15px] font-medium" style={{ color: cargo.cores?.[0] ? corDoCargo(hex(cargo.cores[0])) : "#dbdee1" }}>
													{pessoa?.nome || "Saiu do servidor"}
												</span>
											</div>
										);
									})}
									{ids.length > LIMITE_POR_GRUPO && <p className="px-2 pt-1 text-xs text-[#949ba4]">e mais {(ids.length - LIMITE_POR_GRUPO).toLocaleString("pt-BR")}</p>}
								</div>
							))}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
