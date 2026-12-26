"use client";

import { AlertTriangle, ImageIcon, ImageOff, Loader2 } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { SeletorCor } from "@/components/SeletorCor";
import { Campo, SettingRow } from "@/components/dash-ui";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export type VisualComum = {
	ativo: boolean;
	tema: "escuro" | "claro";
	fonte: "inter" | "poppins" | "montserrat" | "grotesk" | "bebas";
	textura: "pontos" | "eae" | "grade" | "linhas" | "ondas" | "nenhuma";
	avatar_forma: "quadrado" | "arredondado" | "circulo" | "hexagono";
	cor: string;
	cor2: string;
	cor_fundo: string;
	cor_fundo2: string;
	cor_texto: string;
	cor_suave: string;
	brilho: number;
	fundo: string;
	escurecer: number;
	desfoque: number;
	mostrar_servidor: boolean;
	moldura_raio?: number;
};

const PADRAO = {
	escuro: { destaque: "#FFFFFF", fundo: "#050505", texto: "#FFFFFF", suave: "#A3A3A3" },
	claro: { destaque: "#0A0A0A", fundo: "#FAFAFA", texto: "#0A0A0A", suave: "#5C5C5C" },
};
const NEUTRO = { tema: "escuro", fonte: "inter", textura: "pontos", avatar_forma: "quadrado", cor: "", cor2: "", cor_fundo: "", cor_fundo2: "", cor_texto: "", cor_suave: "", brilho: 0, moldura_raio: 0 } as const;
const COLORIDO = { textura: "ondas", avatar_forma: "circulo", brilho: 1, moldura_raio: 30 } as const;

const MODELOS: { nome: string; visual: Partial<VisualComum> }[] = [
	{ nome: "eae", visual: {} },
	{ nome: "eae claro", visual: { tema: "claro" } },
	{ nome: "Contorno", visual: { textura: "eae" } },
	{ nome: "Neon", visual: { ...COLORIDO, cor: "#01BF35", cor_fundo: "#050806" } },
	{ nome: "Aurora", visual: { ...COLORIDO, cor: "#A855F7", cor2: "#EC4899", cor_fundo: "#14071F", cor_fundo2: "#320B33", fonte: "poppins" } },
	{ nome: "Oceano", visual: { ...COLORIDO, cor: "#22D3EE", cor2: "#3B82F6", cor_fundo: "#04121C", cor_fundo2: "#0A2440", textura: "pontos", avatar_forma: "arredondado" } },
	{ nome: "Pôr do sol", visual: { ...COLORIDO, cor: "#FB923C", cor2: "#F43F5E", cor_fundo: "#1A0A08", cor_fundo2: "#3A0F1E", textura: "linhas", fonte: "grotesk" } },
	{ nome: "Pôster", visual: { ...COLORIDO, cor: "#FFFFFF", cor2: "#9CA3AF", cor_fundo: "#0A0A0A", textura: "nenhuma", brilho: 0.4, fonte: "bebas", avatar_forma: "arredondado" } },
	{ nome: "Claro", visual: { ...COLORIDO, tema: "claro", cor: "#0A9A31", cor_fundo: "#F3F6F4", textura: "pontos" } },
	{ nome: "Doce", visual: { ...COLORIDO, tema: "claro", cor: "#DB2777", cor2: "#8B5CF6", cor_fundo: "#FFF1F7", cor_fundo2: "#EFE7FF", textura: "nenhuma", fonte: "poppins", avatar_forma: "hexagono" } },
	{ nome: "Rubi", visual: { ...COLORIDO, cor: "#EF4444", cor2: "#F97316", cor_fundo: "#0F0505", cor_fundo2: "#2A0909", textura: "grade", avatar_forma: "hexagono" } },
];

export function Escolha<T extends string>({ label, valor, opcoes, onChange, disabled }: { label: string; valor: T; opcoes: [T, string][]; onChange: (v: T) => void; disabled?: boolean }) {
	return (
		<Campo label={label}>
			<div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
				{opcoes.map(([id, nome]) => (
					<button
						key={id}
						type="button"
						role="radio"
						aria-checked={valor === id}
						disabled={disabled}
						onClick={() => onChange(id)}
						className={cn(
							"border px-3 py-2 text-sm font-medium transition-colors disabled:opacity-45",
							valor === id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:border-forte hover:text-foreground",
						)}
					>
						{nome}
					</button>
				))}
			</div>
		</Campo>
	);
}

export function Deslizante({ label, valor, min, max, passo, onChange, disabled, mostrar = (v) => `${Math.round(v * 100)}%` }: {
	label: string;
	valor: number;
	min: number;
	max: number;
	passo: number;
	onChange: (v: number) => void;
	disabled?: boolean;
	mostrar?: (v: number) => string;
}) {
	return (
		<label className="block space-y-2">
			<span className="flex items-center justify-between text-sm font-medium">
				{label}
				<span className="numero text-xs text-muted-foreground">{mostrar(valor)}</span>
			</span>
			<input type="range" min={min} max={max} step={passo} value={valor} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} style={{ "--pct": `${((valor - min) / (max - min)) * 100}%` } as CSSProperties} className="deslizante" />
		</label>
	);
}

async function reduzirImagem(arquivo: File): Promise<string> {
	const bmp = await createImageBitmap(arquivo);
	for (const [largura, qualidade] of [[1200, 0.85], [1200, 0.65], [900, 0.6], [640, 0.5]]) {
		const e = Math.min(1, largura / bmp.width, largura / bmp.height);
		const cv = document.createElement("canvas");
		cv.width = Math.round(bmp.width * e);
		cv.height = Math.round(bmp.height * e);
		cv.getContext("2d")?.drawImage(bmp, 0, 0, cv.width, cv.height);
		const uri = cv.toDataURL("image/webp", qualidade);
		if (uri.length <= 690_000) return uri;
	}
	throw new Error("grande");
}

function ImagemDeFundo({ valor, onChange, disabled }: { valor: string; onChange: (v: string) => void; disabled?: boolean }) {
	const ref = useRef<HTMLInputElement>(null);
	const [arrastando, setArrastando] = useState(false);
	const [erro, setErro] = useState("");
	const enviada = valor.startsWith("data:");
	const abrir = async (f?: File) => {
		if (!f) return;
		try {
			setErro("");
			onChange(await reduzirImagem(f));
		} catch {
			setErro("Não consegui abrir essa imagem. Tente um PNG, JPG ou WebP.");
		}
	};
	return (
		<Campo label="Imagem de fundo" ajuda="A imagem enviada fica guardada no painel e não vence. Também dá para colar um link https direto.">
			<div className="space-y-2">
				<button
					type="button"
					disabled={disabled}
					onClick={() => ref.current?.click()}
					onDragOver={(e) => (e.preventDefault(), setArrastando(true))}
					onDragLeave={() => setArrastando(false)}
					onDrop={(e) => (e.preventDefault(), setArrastando(false), !disabled && abrir(e.dataTransfer.files[0]))}
					className={cn("flex w-full items-center gap-3 border border-dashed border-forte bg-background p-3 text-left text-sm transition-colors hover:border-primary disabled:opacity-50", arrastando && "border-primary bg-secondary")}
				>
					{valor ? <img src={valor} alt="" className="h-12 w-20 shrink-0 object-cover" /> : <span className="flex h-12 w-20 shrink-0 items-center justify-center border border-border text-foreground"><ImageIcon className="h-5 w-5" /></span>}
					<span>
						<span className="block font-medium">{valor ? "Trocar imagem" : "Enviar imagem"}</span>
						<span className="block text-xs text-muted-foreground">Clique ou arraste · PNG, JPG ou WebP</span>
					</span>
				</button>
				<input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => (abrir(e.target.files?.[0]), (e.target.value = ""))} />
				{enviada ? (
					<button type="button" disabled={disabled} onClick={() => onChange("")} className="text-xs text-muted-foreground transition-colors hover:text-destructive">Tirar a imagem enviada</button>
				) : (
					<Input value={valor} disabled={disabled} maxLength={512} placeholder="ou cole um link https://…" onChange={(e) => onChange(e.target.value.trim())} />
				)}
				{erro && <p className="text-xs text-destructive">{erro}</p>}
			</div>
		</Campo>
	);
}

export function Elemento({ label, valor, onChange, disabled }: { label: string; valor: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
	return (
		<SettingRow label={label} className="p-3">
			<Switch aria-label={label} checked={valor} disabled={disabled} onCheckedChange={onChange} />
		</SettingRow>
	);
}

export function usePreviaCard(url: string, corpo: object | null, chave = "card") {
	const [previa, setPrevia] = useState<{ chave: string; imagem: string | null; aviso: string | null }>({ chave, imagem: null, aviso: null });
	const [gerando, setGerando] = useState(false);
	const pedido = useRef(0);
	const assinatura = corpo ? JSON.stringify(corpo) : "";
	useEffect(() => {
		const n = ++pedido.current;
		if (!assinatura) return setGerando(false);
		setGerando(true);
		const timer = setTimeout(async () => {
			try {
				const r = await api.post(url, JSON.parse(assinatura));
				if (n === pedido.current) setPrevia({ chave, imagem: r.imagem, aviso: r.aviso ?? null });
			} catch (e: any) {
				if (n === pedido.current) setPrevia((p) => ({ chave, imagem: p.chave === chave ? p.imagem : null, aviso: e?.message || "Não consegui gerar a prévia." }));
			} finally {
				if (n === pedido.current) setGerando(false);
			}
		}, 350);
		return () => clearTimeout(timer);
	}, [url, assinatura, chave]);
	return previa.chave === chave ? { ...previa, gerando } : { imagem: null, aviso: null, gerando };
}

export function EditorCard<V extends VisualComum>({ visual, onChange, previa, disabled, semImagem, avisoMensagem, comFotoDoMembro = false, layout, textos, elementos }: {
	visual: V;
	onChange: (p: Partial<V>) => void;
	previa: { imagem: string | null; aviso: string | null; gerando: boolean };
	disabled?: boolean;
	semImagem: string;
	avisoMensagem?: string | null;
	comFotoDoMembro?: boolean;
	layout: ReactNode;
	textos: ReactNode;
	elementos: ReactNode;
}) {
	const set = (p: Partial<VisualComum> & { fundo_tipo?: string }) => onChange(p as Partial<V>);
	const base = PADRAO[visual.tema];
	const tipoFundo = (visual as unknown as { fundo_tipo?: string }).fundo_tipo;
	const temImagem = comFotoDoMembro ? tipoFundo !== "cor" : !!visual.fundo;
	const aviso = previa.aviso || avisoMensagem;
	const cor = (label: string, campo: "cor" | "cor2" | "cor_fundo" | "cor_fundo2" | "cor_texto" | "cor_suave", padrao: string) => (
		<Campo label={label}>
			<SeletorCor rotulo={label} value={visual[campo]} padrao={padrao} disabled={disabled} onChange={(v) => set({ [campo]: v })} />
		</Campo>
	);

	return (
		<div className="space-y-5">
			<div role="radiogroup" aria-label="Enviar com ou sem imagem" className="grid gap-2 sm:grid-cols-2">
				{(
					[
						[true, "Com imagem", "O bot desenha o card e envia junto", ImageIcon],
						[false, "Sem imagem", semImagem, ImageOff],
					] as const
				).map(([valor, nome, desc, Icone]) => (
					<button
						key={nome}
						type="button"
						role="radio"
						aria-checked={visual.ativo === valor}
						disabled={disabled}
						onClick={() => set({ ativo: valor })}
						className={cn(
							"flex items-center gap-3 border p-4 text-left transition-colors disabled:opacity-50",
							visual.ativo === valor ? "border-primary bg-secondary" : "border-border bg-background hover:border-forte",
						)}
					>
						<Icone className={cn("h-5 w-5 shrink-0", visual.ativo === valor ? "text-foreground" : "text-muted-foreground")} />
						<span>
							<span className={cn("block text-sm", visual.ativo === valor ? "font-bold" : "font-medium")}>{nome}</span>
							<span className="block text-xs text-muted-foreground">{desc}</span>
						</span>
					</button>
				))}
			</div>

			{visual.ativo && (
				<div className="grid items-start gap-6 lg:grid-cols-2">
					<div className="space-y-3 lg:sticky lg:top-6">
						<div className="relative overflow-hidden border border-border bg-background">
							{previa.imagem ? <img src={previa.imagem} alt="Prévia do card" className="w-full" /> : <div className="aspect-[5/2]" />}
							{previa.gerando && (
								<span className="absolute right-3 top-3 border border-border bg-background p-1.5">
									<Loader2 className="h-4 w-4 animate-spin" />
								</span>
							)}
						</div>
						{aviso && (
							<p className="flex items-start gap-2 border border-forte bg-background p-3 text-xs text-foreground">
								<AlertTriangle className="mt-px h-4 w-4 shrink-0" /> {aviso}
							</p>
						)}
					</div>

					<Tabs defaultValue="modelo" className="min-w-0">
						<TabsList className="grid w-full grid-cols-5">
							{[
								["modelo", "Modelo"],
								["fundo", "Fundo"],
								["cores", "Cores"],
								["layout", "Layout"],
								["textos", "Textos"],
							].map(([id, nome]) => (
								<TabsTrigger key={id} value={id} className="px-1 text-xs sm:text-sm">
									{nome}
								</TabsTrigger>
							))}
						</TabsList>

						<TabsContent value="modelo" className="mt-4 space-y-5">
							<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
								{MODELOS.map(({ nome, visual: m }) => {
									const v = { ...NEUTRO, ...m };
									const alvo = Object.entries(v) as [keyof VisualComum, unknown][];
									const ativo = alvo.every(([k, x]) => visual[k] === x);
									const fundo = v.cor_fundo || PADRAO[v.tema].fundo;
								const destaque = v.cor || PADRAO[v.tema].destaque;
									return (
										<button
											key={nome}
											type="button"
											disabled={disabled}
											aria-pressed={ativo}
											onClick={() => set(v)}
											className={cn("overflow-hidden border text-left transition-colors disabled:opacity-50", ativo ? "border-primary" : "border-border hover:border-forte")}
										>
											<span className="flex h-14 items-center gap-2 px-3" style={{ background: `linear-gradient(135deg, ${fundo}, ${v.cor_fundo2 || fundo})` }}>
												<span className={cn("h-6 w-6 shrink-0", v.avatar_forma === "circulo" ? "rounded-discord" : v.avatar_forma === "arredondado" && "rounded-foto")} style={{ background: `linear-gradient(135deg, ${destaque}, ${v.cor2 || destaque})` }} />
												<span className="flex-1 space-y-1.5">
													<span className="block h-1.5 w-full" style={{ background: PADRAO[v.tema].texto }} />
													<span className="block h-1.5 w-2/3" style={{ background: destaque }} />
												</span>
											</span>
											<span className={cn("block px-3 py-1.5 text-xs font-medium", ativo && "bg-primary font-bold text-primary-foreground")}>{nome}</span>
										</button>
									);
								})}
							</div>
							<Escolha label="Tema" valor={visual.tema} disabled={disabled} onChange={(tema) => set({ tema })} opcoes={[["escuro", "Escuro"], ["claro", "Claro"]]} />
							<Escolha label="Fonte" valor={visual.fonte} disabled={disabled} onChange={(fonte) => set({ fonte })} opcoes={[["inter", "Inter"], ["poppins", "Poppins"], ["montserrat", "Montserrat"], ["grotesk", "Space Grotesk"], ["bebas", "Bebas Neue"]]} />
						</TabsContent>

						<TabsContent value="fundo" className="mt-4 space-y-5">
							{comFotoDoMembro && (
								<Escolha label="Tipo de fundo" valor={tipoFundo as string} disabled={disabled} onChange={(fundo_tipo) => set({ fundo_tipo })} opcoes={[["cor", "Cor ou degradê"], ["imagem", "Imagem"], ["avatar", "Foto da pessoa"]]} />
							)}
							<div className="grid gap-4 sm:grid-cols-2">
								{cor("Cor do fundo", "cor_fundo", base.fundo)}
								{cor("Degradê até", "cor_fundo2", visual.cor_fundo || base.fundo)}
							</div>
							{(!comFotoDoMembro || tipoFundo === "imagem") && (
								<ImagemDeFundo valor={visual.fundo} disabled={disabled} onChange={(fundo) => set({ fundo })} />
							)}
							{temImagem && (
								<div className="grid gap-4 sm:grid-cols-2">
									<Deslizante label="Cobrir com a cor do fundo" valor={visual.escurecer} min={0} max={0.9} passo={0.05} disabled={disabled} onChange={(escurecer) => set({ escurecer })} />
									<Deslizante label="Desfoque" valor={visual.desfoque} min={0} max={30} passo={1} disabled={disabled} mostrar={(v) => `${v}px`} onChange={(desfoque) => set({ desfoque })} />
								</div>
							)}
							<Escolha label="Textura" valor={visual.textura} disabled={disabled} onChange={(textura) => set({ textura })} opcoes={[["pontos", "Pontos"], ["eae", "Contorno eae"], ["grade", "Grade"], ["linhas", "Linhas"], ["ondas", "Ondas"], ["nenhuma", "Nenhuma"]]} />
							<Deslizante label="Brilho das luzes" valor={visual.brilho} min={0} max={2} passo={0.1} disabled={disabled} onChange={(brilho) => set({ brilho })} />
						</TabsContent>

						<TabsContent value="cores" className="mt-4 grid gap-4 sm:grid-cols-2">
							{cor("Destaque", "cor", base.destaque)}
							{cor("Segundo destaque", "cor2", visual.cor || base.destaque)}
							{cor("Texto principal", "cor_texto", base.texto)}
							{cor("Texto secundário", "cor_suave", base.suave)}
						</TabsContent>

						<TabsContent value="layout" className="mt-4 space-y-5">
							{layout}
							<Escolha label="Formato do avatar" valor={visual.avatar_forma} disabled={disabled} onChange={(avatar_forma) => set({ avatar_forma })} opcoes={[["quadrado", "Quadrado"], ["arredondado", "Arredondado"], ["circulo", "Círculo"], ["hexagono", "Hexágono"]]} />
							{visual.moldura_raio !== undefined && (
								<Deslizante label="Cantos da moldura" valor={visual.moldura_raio} min={0} max={40} passo={1} disabled={disabled} mostrar={(v) => (v ? `${v}px` : "Retos")} onChange={(moldura_raio) => set({ moldura_raio })} />
							)}
						</TabsContent>

						<TabsContent value="textos" className="mt-4 space-y-4">
							{textos}
							<div className="grid gap-2 sm:grid-cols-2">
								{elementos}
								<Elemento label="Nome do servidor" valor={visual.mostrar_servidor} disabled={disabled} onChange={(mostrar_servidor) => set({ mostrar_servidor })} />
							</div>
						</TabsContent>
					</Tabs>
				</div>
			)}
		</div>
	);
}
