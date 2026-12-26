"use client";

import type { ComponentProps, ReactNode } from "react";
import { AlertTriangle, Loader2, RefreshCw, Send } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Carregando, EmptyState } from "@/components/dash-ui";
import { UnsavedChangesAlert } from "@/components/UnsavedChangesAlert";
import { ChannelPicker, RoleChip, RolePicker, type CanalOpcao, type CargoOpcao } from "@/components/seletores";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PaginaConfig({
	cabecalho,
	estado,
	podeEditar = true,
	children,
}: {
	cabecalho: ComponentProps<typeof PageHeader>;
	estado: {
		carregando: boolean;
		erro: string | null;
		config: unknown;
		alterado: boolean;
		salvando: boolean;
		salvar: () => Promise<void>;
		descartar: () => void;
		recarregar: () => Promise<void>;
	};
	podeEditar?: boolean;
	children: ReactNode;
}) {
	return (
		<div className={cn("relative space-y-6 p-4 md:p-6", estado.alterado && "pb-24")}>
			<PageHeader {...cabecalho} />
			{estado.carregando ? (
				<Carregando />
			) : !estado.config ? (
				<EmptyState
					icon={AlertTriangle}
					title="Não consegui carregar"
					description={estado.erro || "Tente novamente em alguns instantes."}
					action={
						<Button variant="outline" onClick={() => estado.recarregar()}>
							<RefreshCw className="mr-2 h-4 w-4" /> Tentar de novo
						</Button>
					}
				/>
			) : (
				<>
					{podeEditar && <UnsavedChangesAlert show={estado.alterado} onSave={estado.salvar} onDiscard={estado.descartar} loading={estado.salvando} />}
					{children}
				</>
			)}
		</div>
	);
}

export function BotaoPublicar({ publicado, alterado, temCanal, ocupado, disabled, onClick, nome = "painel" }: { publicado: boolean; alterado: boolean; temCanal: boolean; ocupado: boolean; disabled?: boolean; onClick: () => void; nome?: string }) {
	return (
		<div className="flex flex-wrap items-center gap-3">
			<Button onClick={onClick} disabled={disabled || alterado || !temCanal || ocupado}>
				{ocupado ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
				{publicado ? "Atualizar" : "Publicar"} {nome}
			</Button>
			{(alterado || !temCanal) && <span className="text-xs text-muted-foreground">{alterado ? "Salve antes de publicar." : "Escolha o canal e salve para publicar."}</span>}
		</div>
	);
}

export function CanalUnico({ canais, valor, onChange, placeholder = "Escolher canal", disabled }: { canais: CanalOpcao[]; valor: string; onChange: (id: string) => void; placeholder?: string; disabled?: boolean }) {
	return <ChannelPicker canais={canais} multiplo={false} selecionados={valor ? [valor] : []} onChange={(ids) => onChange(ids[0] || "")} placeholder={placeholder} disabled={disabled} />;
}

export function CargoUnico({ cargos, valor, onChange, placeholder = "Escolher cargo", disabled }: { cargos: CargoOpcao[]; valor: string; onChange: (id: string) => void; placeholder?: string; disabled?: boolean }) {
	return <RolePicker cargos={cargos} paraDar multiplo={false} selecionados={valor ? [valor] : []} onChange={(ids) => onChange(ids[0] || "")} placeholder={placeholder} disabled={disabled} />;
}

export function ListaCargos({
	cargos,
	valor,
	onChange,
	placeholder = "Adicionar cargo",
	vazio,
	paraDar = false,
	disabled,
}: {
	cargos: CargoOpcao[];
	valor: string[];
	onChange: (ids: string[]) => void;
	placeholder?: string;
	vazio?: string;
	paraDar?: boolean;
	disabled?: boolean;
}) {
	const porId = new Map(cargos.map((c) => [c.id, c]));
	return (
		<div className="space-y-2">
			<RolePicker cargos={cargos} paraDar={paraDar} selecionados={valor} onChange={onChange} placeholder={placeholder} disabled={disabled} />
			{valor.length > 0 ? (
				<div className="flex flex-wrap gap-1.5">
					{valor.map((id) => (
						<RoleChip key={id} cargo={porId.get(id) || { id, nome: "Cargo apagado", cor: "#000000" }} onRemove={disabled ? undefined : () => onChange(valor.filter((x) => x !== id))} />
					))}
				</div>
			) : (
				vazio && <p className="text-xs text-muted-foreground">{vazio}</p>
			)}
		</div>
	);
}
