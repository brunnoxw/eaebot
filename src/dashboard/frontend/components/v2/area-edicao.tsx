"use client";

import { DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useSensor, useSensors } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export type PecaNova = { nome: string; icone: React.ComponentType<{ className?: string }>; amostra: ReactNode; criar: () => any };
type Arrastando = { tipo: "novo"; peca: PecaNova } | { tipo: "bloco"; indice: number };

const FOLGA = 24;

function posicaoNaMensagem(raiz: HTMLElement | null, x: number, y: number) {
	const areas = [...(raiz?.querySelectorAll("[data-area-edicao]") ?? [])];
	const dentro = (folga: number) =>
		areas.find((a) => {
			const r = a.getBoundingClientRect();
			return x >= r.left - folga && x <= r.right + folga && y >= r.top - folga && y <= r.bottom + folga;
		});
	const area = dentro(0) ?? dentro(FOLGA);
	if (!area) return null;
	return [...area.querySelectorAll("[data-bloco]")].filter((b) => {
		const c = b.getBoundingClientRect();
		return c.top + c.height / 2 < y;
	}).length;
}

export function AreaEdicao({
	onSoltarNovo,
	onMover,
	desenhar,
	children,
}: {
	onSoltarNovo: (peca: PecaNova, posicao: number) => void;
	onMover: (de: number, para: number) => void;
	desenhar: (indice: number) => ReactNode;
	children: (linha: number | null, arrastando: number | null) => ReactNode;
}) {
	const raiz = useRef<HTMLDivElement>(null);
	const ponteiro = useRef({ x: 0, y: 0 });
	const [item, setItem] = useState<Arrastando | null>(null);
	const [linha, setLinha] = useState<number | null>(null);
	const sensores = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }));

	useEffect(() => {
		const mouse = (e: MouseEvent) => {
			ponteiro.current = { x: e.clientX, y: e.clientY };
		};
		const toque = (e: TouchEvent) => {
			if (e.touches[0]) ponteiro.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
		};
		window.addEventListener("mousemove", mouse, true);
		window.addEventListener("touchstart", toque, { capture: true, passive: true });
		window.addEventListener("touchmove", toque, { capture: true, passive: true });
		return () => {
			window.removeEventListener("mousemove", mouse, true);
			window.removeEventListener("touchstart", toque, true);
			window.removeEventListener("touchmove", toque, true);
		};
	}, []);

	const onde = () => posicaoNaMensagem(raiz.current, ponteiro.current.x, ponteiro.current.y);
	const limpar = () => {
		setItem(null);
		setLinha(null);
	};
	const soltar = () => {
		const pos = onde();
		if (item && pos !== null) {
			if (item.tipo === "novo") onSoltarNovo(item.peca, pos);
			else {
				const para = pos > item.indice ? pos - 1 : pos;
				if (para !== item.indice) onMover(item.indice, para);
			}
		}
		limpar();
	};
	const parado = item?.tipo === "bloco" && (linha === item.indice || linha === item.indice + 1);

	return (
		<DndContext sensors={sensores} onDragStart={(e) => setItem(e.active.data.current as Arrastando)} onDragMove={() => setLinha(onde())} onDragEnd={soltar} onDragCancel={limpar}>
			<div ref={raiz}>{children(parado ? null : linha, item?.tipo === "bloco" ? item.indice : null)}</div>
			{typeof document !== "undefined" &&
				createPortal(
					<DragOverlay dropAnimation={null} zIndex={100} className="cursor-grabbing">
						{item?.tipo === "novo" ? (
							<div className="mx-auto flex min-h-12 w-fit items-center rounded-[6px] bg-[#2b2d31] px-4 py-3 outline outline-2 outline-[#5865f2]">{item.peca.amostra}</div>
						) : item ? (
							<div className="rounded-[6px] bg-[#2b2d31] px-2 py-1 opacity-90 outline outline-2 outline-[#5865f2]">{desenhar(item.indice)}</div>
						) : null}
					</DragOverlay>,
					document.body
				)}
		</DndContext>
	);
}

export function PecaArrastavel({ peca, bloqueio, onAdicionar }: { peca: PecaNova; bloqueio?: string; onAdicionar: () => void }) {
	const { setNodeRef, listeners, isDragging } = useDraggable({ id: `novo-${peca.nome}`, disabled: !!bloqueio, data: { tipo: "novo", peca } satisfies Arrastando });
	return (
		<button
			ref={setNodeRef}
			type="button"
			{...listeners}
			onClick={onAdicionar}
			disabled={!!bloqueio}
			title={bloqueio ?? "Arraste para a mensagem ou clique para pôr no fim"}
			className={cn(
				"group/peca min-w-0 cursor-grab touch-manipulation select-none border border-border bg-card text-left transition-colors [-webkit-touch-callout:none] hover:border-primary active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-border",
				isDragging && "opacity-40"
			)}
		>
			<span className="hidden h-20 items-center justify-center overflow-hidden bg-[#2b2d31] px-4 [@container(min-width:34rem)]:flex">{peca.amostra}</span>
			<span className="flex h-10 items-center gap-2 px-2.5 text-xs font-bold">
				<peca.icone className="h-4 w-4 shrink-0 text-muted-foreground" />
				<span className="min-w-0 flex-1 truncate">{peca.nome}</span>
				<GripVertical className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover/peca:text-foreground" />
			</span>
		</button>
	);
}

export function Linha({ onde }: { onde: "antes" | "depois" }) {
	return (
		<span className={cn("pointer-events-none absolute inset-x-0 z-20 h-1 rounded-discord bg-[#5865f2]", onde === "antes" ? "-top-0.5" : "-bottom-0.5")}>
			<span className="absolute -left-1 -top-1 h-3 w-3 rounded-discord bg-[#5865f2]" />
		</span>
	);
}

export function useBlocoArrastavel(indice: number) {
	const { setNodeRef, listeners } = useDraggable({ id: `bloco-${indice}`, data: { tipo: "bloco", indice } satisfies Arrastando });
	const livre = (e: React.SyntheticEvent<HTMLElement>) => {
		const alvo = e.target as HTMLElement;
		return e.currentTarget.contains(alvo) && !alvo.closest("input, textarea, button, [data-editor]");
	};
	return {
		setNodeRef,
		pegar: {
			onMouseDown: (e: React.MouseEvent<HTMLElement>) => livre(e) && listeners?.onMouseDown?.(e),
			onTouchStart: (e: React.TouchEvent<HTMLElement>) => livre(e) && listeners?.onTouchStart?.(e),
		},
	};
}
