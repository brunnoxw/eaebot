"use client";

import { useMemo, useState } from "react";
import { Search, Shield } from "lucide-react";
import { EmptyState, FotoUsuario } from "@/components/dash-ui";
import { Etiqueta } from "@/components/marca/Rotulo";
import { corDoCargo } from "@/components/seletores";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ehAdministrador, listarPermissoes } from "../../permissoes";
import { ICONE_CANAL, hex, plural, type RespostaBackup } from "../../tipos";

const LIMITE_MEMBROS = 48;

export function ListaCargos({ dados, falta }: { dados: RespostaBackup; falta: Set<string> }) {
	const { backup, servidor, pessoas } = dados;
	const [busca, setBusca] = useState("");
	const [escolhido, setEscolhido] = useState<string | null>(null);
	const pessoaPorId = useMemo(() => new Map(pessoas.map((p) => [p.id, p])), [pessoas]);

	const termo = busca.trim().toLowerCase();
	const cargos = backup.cargos.filter((c) => c.nome.toLowerCase().includes(termo));
	const cargo = cargos.find((c) => c.id === escolhido) || cargos[0];
	const maior = Math.max(1, ...backup.cargos.map((c) => c.membros.length));

	const canais = cargo ? backup.canais.filter((c) => c.overwrites.some((o) => o.id === cargo.id)) : [];
	const grupos = cargo ? listarPermissoes(cargo.permissoes) : [];
	const membros = cargo ? [...cargo.membros].sort((a, b) => Number(pessoaPorId.has(b)) - Number(pessoaPorId.has(a))) : [];
	const cores = cargo ? cargo.cores.filter((c): c is number => !!c).map(hex) : [];

	return (
		<div className="grid gap-6 lg:grid-cols-2">
			<div className="min-w-0 self-start border border-border bg-card">
				<div className="relative border-b border-border p-3">
					<Search className="pointer-events-none absolute left-6 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
					<Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar cargo" aria-label="Buscar cargo" className="pl-10" />
				</div>
				<div className="scrollbar-thin max-h-[360px] divide-y divide-border overflow-y-auto lg:max-h-[680px]">
					{cargos.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">Nenhum cargo com esse nome.</p>}
					{cargos.map((c) => {
						const ativo = cargo?.id === c.id;
						return (
							<button
								key={c.id}
								type="button"
								aria-pressed={ativo}
								onClick={() => setEscolhido(c.id)}
								className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors", ativo ? "bg-primary text-primary-foreground" : "hover:bg-accent")}
							>
								<span className={cn("h-3 w-3 shrink-0", ativo && "ring-1 ring-primary-foreground")} style={{ backgroundColor: corDoCargo(hex(c.cores?.[0])) }} />
								<span className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium">
									<span className="truncate">
										{c.emoji && `${c.emoji} `}
										{c.nome}
									</span>
									{ehAdministrador(c) && <span className="shrink-0 border border-current px-1 font-mono text-[11px] font-semibold">ADM</span>}
									{falta.has(c.id) && <span className="shrink-0 border border-destructive bg-background px-1 font-mono text-[11px] font-semibold text-destructive">apagado</span>}
								</span>
								{c.id !== servidor.id && (
									<span className="flex shrink-0 items-center gap-3">
										<span aria-hidden className="hidden h-1 w-20 border border-current opacity-60 sm:block">
											<span className="block h-full bg-current" style={{ width: `${(c.membros.length / maior) * 100}%` }} />
										</span>
										<span className="numero w-10 text-right text-xs">{c.membros.length.toLocaleString("pt-BR")}</span>
									</span>
								)}
							</button>
						);
					})}
				</div>
			</div>

			{cargo ? (
				<div className="min-w-0 self-start border border-border bg-card">
					<div className="h-2" style={{ background: cores.length > 1 ? `linear-gradient(90deg, ${cores.join(", ")})` : corDoCargo(cores[0]) }} />
					<div className="space-y-4 border-b border-border p-5">
						<h3 className="titulo break-words">
							{cargo.emoji && `${cargo.emoji} `}
							{cargo.nome}
						</h3>
						<div className="flex flex-wrap gap-1.5">
							{falta.has(cargo.id) && <Etiqueta className="border-destructive text-destructive">apagado</Etiqueta>}
							{ehAdministrador(cargo) && <Etiqueta cheia>administrador</Etiqueta>}
							<Etiqueta>{cores.length ? cores.join(" → ") : "sem cor"}</Etiqueta>
							{cargo.id !== servidor.id && <Etiqueta>posição {cargo.posicao}</Etiqueta>}
							{cargo.hoist && <Etiqueta>separado na lista</Etiqueta>}
							{cargo.mencionavel && <Etiqueta>mencionável</Etiqueta>}
						</div>
					</div>

					<div className="space-y-4 border-b border-border p-5">
						<h4 className="font-bold">Permissões</h4>
						{grupos.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma permissão própria.</p>}
						{grupos.map((g) => (
							<div key={g.titulo}>
								<p className="mb-2 text-xs text-muted-foreground">{g.titulo}</p>
								<div className="flex flex-wrap gap-1.5">
									{g.itens.map((nome) => (
										<span key={nome} className={cn("border px-2 py-1 text-xs font-medium", nome === "Administrador" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background")}>
											{nome}
										</span>
									))}
								</div>
							</div>
						))}
					</div>

					{canais.length > 0 && (
						<div className="border-b border-border p-5">
							<h4 className="font-bold">Permissão especial em {plural(canais.length, "canal", "canais")}</h4>
							<div className="scrollbar-thin mt-3 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
								{canais.map((c) => {
									const Icone = ICONE_CANAL[c.tipo] || ICONE_CANAL[0];
									return (
										<span key={c.id} className="inline-flex max-w-full items-center gap-1.5 border border-border bg-background px-2 py-1 text-xs font-medium">
											<Icone className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
											<span className="truncate">{c.nome}</span>
										</span>
									);
								})}
							</div>
						</div>
					)}

					{cargo.id !== servidor.id && (
						<div className="p-5">
							<h4 className="font-bold">{membros.length ? plural(membros.length, "membro", "membros") : "Membros"}</h4>
							{membros.length === 0 && (
								<p className="mt-1 text-sm text-muted-foreground">
									{backup.totais.membros ? "Ninguém tinha este cargo." : "Este backup foi feito sem guardar os membros dos cargos."}
								</p>
							)}
							<div className="mt-3 grid gap-x-4 gap-y-2 sm:grid-cols-2">
								{membros.slice(0, LIMITE_MEMBROS).map((id) => {
									const pessoa = pessoaPorId.get(id);
									return (
										<div key={id} className="flex min-w-0 items-center gap-2.5">
											<FotoUsuario src={pessoa?.avatar} className="h-7 w-7" />
											<span className="min-w-0">
												<span className="block truncate text-sm font-medium">{pessoa?.nome || "Saiu do servidor"}</span>
												<span className="block truncate font-mono text-[11px] text-muted-foreground">{pessoa?.username ? `@${pessoa.username}` : id}</span>
											</span>
										</div>
									);
								})}
							</div>
							{membros.length > LIMITE_MEMBROS && <p className="mt-3 text-xs text-muted-foreground">e mais {(membros.length - LIMITE_MEMBROS).toLocaleString("pt-BR")}</p>}
						</div>
					)}
				</div>
			) : (
				<EmptyState icon={Shield} title="Nenhum cargo escolhido" description="Mude a busca para ver os cargos deste backup." />
			)}
		</div>
	);
}
