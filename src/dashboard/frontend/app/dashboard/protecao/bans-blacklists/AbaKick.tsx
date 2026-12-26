"use client";

import { Crown, RefreshCw, RotateCcw, UserMinus } from "lucide-react";
import { ControlesPagina } from "@/components/Paginacao";
import { Campo, Carregando, EmptyState, FotoUsuario, GlassPanel, Section, SettingRow } from "@/components/dash-ui";
import type { CargoOpcao } from "@/components/seletores";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useListaPaginada } from "./componentes";
import { CargosComLimite, RenovaACada } from "./LimitePorCargo";
import { dataHora, quando, type Ciclo, type ConfigKick } from "./tipos";

interface PessoaKick {
	id: string;
	nome: string;
	avatar: string | null;
}

interface RegistroKick {
	_id: string;
	motivo: string;
	data: string;
	membro: PessoaKick;
	executor: PessoaKick;
}

export function AbaKick({
	kick,
	setKick,
	cargos,
	ciclo,
	onZerarTodos,
}: {
	kick: ConfigKick;
	setKick: (k: ConfigKick) => void;
	cargos: CargoOpcao[];
	ciclo: Ciclo;
	onZerarTodos: () => void;
}) {
	const set = (parcial: Partial<ConfigKick>) => setKick({ ...kick, ...parcial });
	const { itens, paginacao, carregando, pagina, setPagina, recarregar } = useListaPaginada<RegistroKick>("/api/kicks/lista", "kicks");

	return (
		<div className="space-y-6">
			<div className="grid gap-6 lg:grid-cols-2">
				<Section label="Comando de kick" className="min-w-0">
					<GlassPanel title="Funcionamento" description="O /kick e o !kick." icon={UserMinus} bodyClassName="space-y-3">
						<SettingRow label="Ligar o kick" description="Desligado, ninguém expulsa pelo bot.">
							<Switch checked={kick.ativo} onCheckedChange={(v) => set({ ativo: v })} />
						</SettingRow>
						<SettingRow label="Avisar a pessoa na DM" description="Ela recebe o motivo. Mude o texto em Mensagens do Bot.">
							<Switch checked={kick.avisar_dm} onCheckedChange={(v) => set({ avisar_dm: v })} />
						</SettingRow>
						<SettingRow label="Sem limite" description="Os cargos escolhidos expulsam quantos quiserem.">
							<Switch checked={kick.limite_infinito} onCheckedChange={(v) => set({ limite_infinito: v })} />
						</SettingRow>
						{!kick.limite_infinito && (
							<Campo
								caixa
								label="O limite renova a cada"
								ajuda={ciclo.fim ? `Próxima renovação ${quando(ciclo.fim)}. Todo mundo volta para 0.` : `Contando desde ${dataHora(ciclo.inicio)}, não renova sozinho.`}
							>
								<div className="space-y-3">
									<RenovaACada dias={kick.dias_reset} onChange={(v) => set({ dias_reset: v })} />
									<Button size="sm" variant="outline" onClick={onZerarTodos}>
										<RotateCcw className="mr-2 h-4 w-4" />
										Zerar todos agora
									</Button>
								</div>
							</Campo>
						)}
					</GlassPanel>
				</Section>

				<Section label="Quem pode expulsar" className="min-w-0">
					<GlassPanel
						title="Cargos e quantos kicks cada um tem"
						description="Não precisa ligar “Expulsar membros” no Discord. Quem tem vários cargos fica com o maior limite."
						icon={Crown}
						bodyClassName="space-y-3"
					>
						<CargosComLimite
							cargos={cargos}
							valor={kick.cargos}
							onChange={(v) => set({ cargos: v })}
							unidade="kicks"
							semLimite={kick.limite_infinito}
							vazio="Sem cargos aqui, só o dono do servidor consegue expulsar."
						/>
					</GlassPanel>
				</Section>
			</div>

			<GlassPanel
				title="Últimos kicks"
				description="Feitos pelo comando do bot."
				icon={UserMinus}
				bodyClassName="p-0"
				action={
					<Button size="sm" variant="outline" onClick={recarregar} disabled={carregando}>
						<RefreshCw className={cn("mr-2 h-4 w-4", carregando && "animate-spin")} />
						Atualizar
					</Button>
				}
			>
				{carregando && itens.length === 0 ? (
					<Carregando className="min-h-0 py-12" />
				) : itens.length === 0 ? (
					<div className="p-5">
						<EmptyState icon={UserMinus} title="Nenhum kick ainda" description="Os kicks do comando aparecem aqui." />
					</div>
				) : (
					<>
						<div className="divide-y divide-border">
							{itens.map((k) => (
								<div key={k._id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
									<div className="flex min-w-0 flex-1 items-center gap-3">
										<FotoUsuario src={k.membro.avatar} className="h-9 w-9" />
										<div className="min-w-0">
											<p className="truncate text-sm font-medium">{k.membro.nome}</p>
											<p className="truncate text-xs text-muted-foreground" title={k.motivo}>
												{k.motivo}
											</p>
										</div>
									</div>
									<div className="flex items-center gap-2 text-xs text-muted-foreground sm:text-right">
										<FotoUsuario src={k.executor.avatar} className="h-5 w-5" />
										<div>
											<p>por {k.executor.nome}</p>
											<p className="font-mono" title={dataHora(k.data)}>
												{quando(k.data)}
											</p>
										</div>
									</div>
								</div>
							))}
						</div>
						<ControlesPagina paginacao={paginacao} pagina={pagina} setPagina={setPagina} />
					</>
				)}
			</GlassPanel>
		</div>
	);
}
