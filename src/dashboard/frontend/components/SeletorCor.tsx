"use client";

import { Check, ChevronDown, Copy, Pipette, RotateCcw } from "lucide-react";
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export const SUGESTOES_COR = ["#FFFFFF", "#A3A3A3", "#5C5C5C", "#0A0A0A", "#FF7A7A", "#EF4444", "#F97316", "#FBBF24", "#22C55E", "#3B82F6", "#8B5CF6", "#EC4899"];

type Hsv = { h: number; s: number; v: number };
const ehHex = (v: string) => /^#[0-9a-f]{6}$/i.test(v);
const limitar = (n: number) => Math.min(1, Math.max(0, n));

function paraHsv(hex: string): Hsv {
	const n = Number.parseInt(hex.slice(1), 16);
	const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255);
	const max = Math.max(r, g, b);
	const d = max - Math.min(r, g, b);
	const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return { h: h * 60, s: max ? d / max : 0, v: max };
}
function paraHex({ h, s, v }: Hsv) {
	const canal = (n: number) => {
		const k = (n + h / 60) % 6;
		return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255)
			.toString(16)
			.padStart(2, "0");
	};
	return `#${canal(5)}${canal(3)}${canal(1)}`.toUpperCase();
}

function Arrastavel({ x, y, onMover, className, style, rotulo, valor, corBolinha }: {
	x: number;
	y?: number;
	onMover: (x: number, y: number) => void;
	className?: string;
	style?: React.CSSProperties;
	rotulo: string;
	valor: number;
	corBolinha: string;
}) {
	const mover = (e: PointerEvent<HTMLDivElement>) => {
		const r = e.currentTarget.getBoundingClientRect();
		onMover(limitar((e.clientX - r.left) / r.width), limitar((e.clientY - r.top) / r.height));
	};
	const tecla = (e: KeyboardEvent) => {
		const passo = e.shiftKey ? 0.1 : 0.01;
		const d = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }[e.key];
		if (!d) return;
		e.preventDefault();
		onMover(limitar(x + d[0]), limitar((y ?? 0) + d[1]));
	};
	return (
		<div
			role="slider"
			tabIndex={0}
			aria-label={rotulo}
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={Math.round(valor * 100)}
			onKeyDown={tecla}
			onPointerDown={(e) => {
				e.currentTarget.setPointerCapture(e.pointerId);
				mover(e);
			}}
			onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && mover(e)}
			className={cn("relative cursor-crosshair touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}
			style={style}
		>
			<span
				className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 border-2 border-white outline outline-1 outline-black"
				style={{ left: `${x * 100}%`, top: `${(y ?? 0.5) * 100}%`, background: corBolinha }}
			/>
		</div>
	);
}

export function SeletorCor({ value, onChange, padrao, sugestoes = SUGESTOES_COR, disabled = false, compacto = false, rotulo = "Escolher cor", className }: {
	value: string;
	onChange: (cor: string) => void;
	padrao?: string;
	sugestoes?: string[];
	disabled?: boolean;
	compacto?: boolean;
	rotulo?: string;
	className?: string;
}) {
	const atual = (ehHex(value) ? value : padrao && ehHex(padrao) ? padrao : "#000000").toUpperCase();
	const [hsv, setHsv] = useState<Hsv>(() => paraHsv(atual));
	const [texto, setTexto] = useState(atual);
	const [copiado, setCopiado] = useState(false);
	const [temContaGotas, setTemContaGotas] = useState(false);
	const emitida = useRef(atual);

	useEffect(() => setTemContaGotas("EyeDropper" in window), []);
	useEffect(() => {
		setTexto(atual);
		if (emitida.current !== atual) setHsv(paraHsv(atual));
		emitida.current = atual;
	}, [atual]);

	const emitir = (cor: string) => {
		emitida.current = cor;
		onChange(cor);
	};
	const mudar = (p: Partial<Hsv>) => {
		const novo = { ...hsv, ...p };
		setHsv(novo);
		emitir(paraHex(novo));
	};
	const escolher = (cor: string) => {
		setHsv(paraHsv(cor));
		emitir(cor.toUpperCase());
	};
	const digitar = (v: string) => {
		const t = `#${v.replace(/[^0-9a-f]/gi, "").slice(0, 6)}`.toUpperCase();
		setTexto(t);
		if (ehHex(t)) escolher(t);
	};
	const contaGotas = async () => {
		try {
			const r = await new (window as any).EyeDropper().open();
			if (ehHex(r.sRGBHex)) escolher(r.sRGBHex);
		} catch {
		}
	};
	const copiar = () =>
		navigator.clipboard.writeText(atual).then(() => {
			setCopiado(true);
			setTimeout(() => setCopiado(false), 1500);
		});

	return (
		<Popover>
			<PopoverTrigger asChild>
				<button
					type="button"
					disabled={disabled}
					aria-label={`${rotulo}: ${atual}`}
					className={cn(
						"group flex items-center gap-2.5 border border-forte bg-background outline-none transition-colors hover:border-primary focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45 data-[state=open]:border-primary",
						compacto ? "h-7 p-1" : "h-10 w-full px-2",
						className,
					)}
				>
					<span className={cn("shrink-0 border border-forte", compacto ? "h-5 w-5" : "h-6 w-6")} style={{ background: atual }} />
					{!compacto && (
						<>
							<span className="font-mono text-sm">{atual}</span>
							{padrao && !value && <span className="text-xs text-muted-foreground">padrão</span>}
							<ChevronDown className="ml-auto h-4 w-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
						</>
					)}
				</button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-64 gap-3 p-3">
				<Arrastavel
					rotulo="Saturação e brilho"
					valor={hsv.s}
					x={hsv.s}
					y={1 - hsv.v}
					corBolinha={atual}
					onMover={(s, y) => mudar({ s, v: 1 - y })}
					className="h-36 shrink-0"
					style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), hsl(${hsv.h} 100% 50%)` }}
				/>
				<Arrastavel
					rotulo="Matiz"
					valor={hsv.h / 360}
					x={hsv.h / 360}
					corBolinha={`hsl(${hsv.h} 100% 50%)`}
					onMover={(x) => mudar({ h: Math.min(359.9, x * 360) })}
					className="h-3 shrink-0"
					style={{ background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}
				/>
				<div className="flex gap-1.5">
					<Input value={texto} onChange={(e) => digitar(e.target.value)} onBlur={() => setTexto(atual)} aria-label="Código hex" spellCheck={false} className="h-9 font-mono text-sm" />
					{temContaGotas && (
						<Button type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={contaGotas} aria-label="Pegar cor da tela">
							<Pipette className="h-4 w-4" />
						</Button>
					)}
					<Button type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={copiar} aria-label="Copiar código">
						{copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
					</Button>
				</div>
				<div className="grid grid-cols-6 gap-1.5">
					{sugestoes.map((cor) => (
						<button
							key={cor}
							type="button"
							aria-label={`Usar ${cor}`}
							aria-pressed={atual === cor.toUpperCase()}
							onClick={() => escolher(cor)}
							className={cn("h-7 border border-forte transition-colors hover:border-primary", atual === cor.toUpperCase() && "outline outline-2 outline-offset-2 outline-primary")}
							style={{ background: cor }}
						/>
					))}
				</div>
				{padrao && value && (
					<Button type="button" variant="ghost" size="sm" onClick={() => onChange("")} className="text-muted-foreground">
						<RotateCcw className="mr-2 h-3.5 w-3.5" /> Voltar ao padrão
					</Button>
				)}
			</PopoverContent>
		</Popover>
	);
}
