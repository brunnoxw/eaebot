"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { RoleChip, RolePicker } from "@/components/seletores";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { EmojiPicker } from "./EmojiPicker";
import { ESTILOS, type Botao, type CargoBotao, type Estilo, type Resposta } from "./tipos";

export function EditorBotao({
	botao,
	indice,
	total,
	cargos,
	emojis,
	usados,
	onChange,
	onMover,
	onRemover,
}: {
	botao: Botao;
	indice: number;
	total: number;
	cargos: CargoBotao[];
	emojis: Resposta["emojis"];
	usados: string[];
	onChange: (parte: Partial<Botao>) => void;
	onMover: (passo: -1 | 1) => void;
	onRemover: () => void;
}) {
	const cargo = cargos.find((c) => c.id === botao.cargoID);
	const problema = botao.cargoID ? (cargo ? cargo.bloqueio : "Cargo apagado") : null;

	const escolherCargo = (id: string) => {
		const novo = cargos.find((c) => c.id === id);
		const automatico = !botao.rotulo || botao.rotulo === cargo?.nome;
		onChange({ cargoID: id, ...(automatico && novo ? { rotulo: novo.nome.slice(0, 80) } : {}) });
	};

	return (
		<div className="space-y-3 border border-border bg-background p-4">
			<div className="flex items-center justify-between gap-2">
				<span className="rotulo text-muted-foreground">
					Botão {indice + 1}
				</span>
				<div className="flex items-center">
					<Button
						variant="ghost"
						size="icon"
						className="h-8 w-8"
						disabled={indice === 0}
						onClick={() => onMover(-1)}
						aria-label={`Subir botão ${indice + 1}`}
					>
						<ArrowUp className="h-4 w-4" />
					</Button>
					<Button
						variant="ghost"
						size="icon"
						className="h-8 w-8"
						disabled={indice === total - 1}
						onClick={() => onMover(1)}
						aria-label={`Descer botão ${indice + 1}`}
					>
						<ArrowDown className="h-4 w-4" />
					</Button>
					<Button
						variant="ghost"
						size="icon"
						className="h-8 w-8 hover:text-destructive"
						onClick={onRemover}
						aria-label={`Remover botão ${indice + 1}`}
					>
						<Trash2 className="h-4 w-4" />
					</Button>
				</div>
			</div>

			<div className="flex items-center gap-2">
				<EmojiPicker valor={botao.emoji} emojis={emojis} onChange={(emoji) => onChange({ emoji })} />
				<div className="min-w-0 flex-1">
					<Input
						value={botao.rotulo}
						onChange={(e) => onChange({ rotulo: e.target.value })}
						maxLength={80}
						placeholder="Nome do botão (ex.: Valorant)"
						aria-label={`Nome do botão ${indice + 1}`}
						className="h-11"
					/>
				</div>
			</div>

			<div className="space-y-1.5">
				<RolePicker
					cargos={cargos}
					selecionados={botao.cargoID ? [botao.cargoID] : []}
					multiplo={false}
					excluir={[...usados, ...cargos.filter((c) => c.bloqueio).map((c) => c.id)]}
					placeholder={cargo ? "Trocar cargo" : "Escolher o cargo que esse botão dá"}
					onChange={([id]) => escolherCargo(id)}
				/>
				{cargo && (
					<p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
						Dá o cargo <RoleChip cargo={cargo} />
					</p>
				)}
				{problema && <p className="text-xs text-destructive">Esse cargo não funciona em botão: {problema}.</p>}
			</div>

			<div className="flex flex-wrap gap-px">
				{(Object.keys(ESTILOS) as Estilo[]).map((estilo) => (
					<button
						key={estilo}
						type="button"
						aria-pressed={botao.estilo === estilo}
						onClick={() => onChange({ estilo })}
						className={cn(
							"inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-medium transition-colors",
							botao.estilo === estilo
								? "border-primary bg-primary text-primary-foreground"
								: "border-border text-muted-foreground hover:border-forte hover:text-foreground"
						)}
					>
						<span className="h-2.5 w-2.5" style={{ backgroundColor: ESTILOS[estilo].cor }} />
						{ESTILOS[estilo].nome}
					</button>
				))}
			</div>
		</div>
	);
}
