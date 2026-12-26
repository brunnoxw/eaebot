"use client";

import { Button } from "@/components/ui/button";
import { AlertTriangle, Check, Loader2, Save, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface UnsavedChangesAlertProps {
	onSave: () => Promise<void> | void;
	onDiscard: () => void;
	loading?: boolean;
	show: boolean;
}

export function UnsavedChangesAlert({
	onSave,
	onDiscard,
	loading = false,
	show,
}: UnsavedChangesAlertProps) {
	const [montado, setMontado] = useState(show);
	const [salvando, setSalvando] = useState(false);
	const [salvo, setSalvo] = useState(false);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const ocupado = loading || salvando;
	const visivel = show || salvo;

	useEffect(() => {
		if (timer.current) clearTimeout(timer.current);
		if (visivel) {
			setMontado(true);
		} else {
			timer.current = setTimeout(() => setMontado(false), 300);
		}
		return () => {
			if (timer.current) clearTimeout(timer.current);
		};
	}, [visivel]);

	const salvar = async () => {
		if (ocupado || !show) return;
		setSalvando(true);
		try {
			await onSave();
			setSalvo(true);
			setTimeout(() => setSalvo(false), 1200);
		} catch (e) {
			console.error("Erro ao salvar:", e);
		} finally {
			setSalvando(false);
		}
	};

	const salvarRef = useRef(salvar);
	salvarRef.current = salvar;
	useEffect(() => {
		if (!show) return;
		const onKey = (e: KeyboardEvent) => {
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
				e.preventDefault();
				salvarRef.current();
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [show]);

	if (!montado) return null;

	return (
		<div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center p-3 md:p-5">
			<div
				role="status"
				className={cn(
					"pointer-events-auto flex w-full max-w-3xl flex-col gap-3 border bg-card p-3 transition-all duration-300 ease-out sm:flex-row sm:items-center sm:justify-between sm:pl-4",
					salvo ? "border-primary" : "border-forte",
					visivel ? "translate-y-0 opacity-100" : "translate-y-[120%] opacity-0",
				)}
			>
				<div className="flex min-w-0 items-center gap-3">
					<span
						className={cn(
							"flex h-9 w-9 shrink-0 items-center justify-center border",
							salvo
								? "border-primary bg-primary text-primary-foreground"
								: "border-forte text-foreground",
						)}
					>
						{salvo ? <Check className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
					</span>
					<div className="min-w-0">
						<p className="text-sm font-bold">
							{salvo ? "Alterações salvas!" : "Você tem alterações não salvas"}
						</p>
						{!salvo && (
							<p className="text-xs text-muted-foreground">
								Salve ou descarte antes de sair · <kbd className="border border-border px-1 font-mono text-[11px]">Ctrl+S</kbd>
							</p>
						)}
					</div>
				</div>

				{!salvo && (
					<div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
						<Button
							variant="ghost"
							size="sm"
							onClick={() => !ocupado && onDiscard()}
							disabled={ocupado}
							className="text-muted-foreground hover:text-destructive"
						>
							<X className="mr-1 h-4 w-4" />
							Descartar
						</Button>
						<Button size="sm" onClick={salvar} disabled={ocupado} className="min-w-28">
							{ocupado ? (
								<>
									<Loader2 className="mr-2 h-4 w-4 animate-spin" />
									Salvando...
								</>
							) : (
								<>
									<Save className="mr-2 h-4 w-4" />
									Salvar
								</>
							)}
						</Button>
					</div>
				)}
			</div>
		</div>
	);
}
