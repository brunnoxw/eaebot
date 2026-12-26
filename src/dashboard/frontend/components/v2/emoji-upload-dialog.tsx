"use client";

import { Check, ImageUp, Loader2, Plus, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import type { AppEmoji } from "@/lib/types-v2";
import { cn } from "@/lib/utils";

const MAX = 256 * 1024;
const MAX_ARQUIVOS = 200;
const TIPOS = ["image/png", "image/jpeg", "image/gif", "image/webp"];
const NOME_RE = /^[a-zA-Z0-9_]{2,32}$/;

type Item = {
	id: number;
	arquivo: File;
	previa: string;
	nome: string;
	estado: "pronto" | "enviando" | "enviado" | "erro";
	erro?: string;
};

const nomeDoArquivo = (arquivo: string) =>
	arquivo
		.replace(/\.[^.]+$/, "")
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.replace(/[^a-zA-Z0-9_]+/g, "_")
		.replace(/^_+|_+$/g, "")
		.slice(0, 32);

async function caber(arquivo: File): Promise<File> {
	if (arquivo.size <= MAX) return arquivo;
	if (arquivo.type === "image/gif") throw new Error("GIF acima de 256 KB. Reduza antes de enviar.");
	const img = await createImageBitmap(arquivo);
	const escala = Math.min(1, 128 / Math.max(img.width, img.height));
	const tela = document.createElement("canvas");
	tela.width = Math.max(1, Math.round(img.width * escala));
	tela.height = Math.max(1, Math.round(img.height * escala));
	tela.getContext("2d")?.drawImage(img, 0, 0, tela.width, tela.height);
	img.close();
	const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/png"));
	if (!blob || blob.size > MAX) throw new Error("A imagem passa de 256 KB.");
	return new File([blob], arquivo.name, { type: "image/png" });
}

async function arquivosSoltos(dt: DataTransfer): Promise<File[]> {
	const entradas = [...dt.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean) as any[];
	if (!entradas.length) return [...dt.files];
	const ler = async (e: any): Promise<File[]> => {
		if (e.isFile) return [await new Promise<File>((ok, falha) => e.file(ok, falha))];
		const leitor = e.createReader();
		const filhos: any[] = [];
		for (;;) {
			const lote: any[] = await new Promise((ok, falha) => leitor.readEntries(ok, falha));
			if (!lote.length) break;
			filhos.push(...lote);
		}
		return (await Promise.all(filhos.map(ler))).flat();
	};
	return (await Promise.all(entradas.map(ler))).flat();
}

let proximoId = 1;

export function EmojiUploadDialog({ onCreated }: { onCreated: (e: AppEmoji) => void }) {
	const [aberto, setAberto] = useState(false);
	const [itens, setItens] = useState<Item[]>([]);
	const [trocar, setTrocar] = useState(false);
	const [enviando, setEnviando] = useState(false);
	const [arrastando, setArrastando] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);
	const parar = useRef(false);
	const itensRef = useRef(itens);
	itensRef.current = itens;

	useEffect(
		() => () => {
			parar.current = true;
			for (const i of itensRef.current) URL.revokeObjectURL(i.previa);
		},
		[]
	);

	const mudar = (id: number, p: Partial<Item>) => setItens((l) => l.map((i) => (i.id === id ? { ...i, ...p } : i)));
	const tirar = (id: number) =>
		setItens((l) => {
			const item = l.find((i) => i.id === id);
			if (item) URL.revokeObjectURL(item.previa);
			return l.filter((i) => i.id !== id);
		});

	const adicionar = (arquivos: File[]) => {
		const imagens = arquivos.filter((f) => TIPOS.includes(f.type));
		const ignorados = arquivos.length - imagens.length;
		if (ignorados) toast.error(`${ignorados} ${ignorados === 1 ? "arquivo ignorado" : "arquivos ignorados"}: use PNG, JPG, GIF ou WEBP.`);
		const livres = MAX_ARQUIVOS - itens.length;
		if (imagens.length > livres) toast.error(`Envie até ${MAX_ARQUIVOS} por vez.`);
		const usados = new Set(itens.map((i) => i.nome.toLowerCase()));
		const novos = imagens.slice(0, livres).map((arquivo): Item => {
			const base = nomeDoArquivo(arquivo.name) || "emoji";
			let nome = base.length < 2 ? `${base}_` : base;
			for (let n = 2; usados.has(nome.toLowerCase()); n++) nome = `${base.slice(0, 29)}_${n}`;
			usados.add(nome.toLowerCase());
			const grande = arquivo.type === "image/gif" && arquivo.size > MAX;
			return { id: proximoId++, arquivo, previa: URL.createObjectURL(arquivo), nome, estado: grande ? "erro" : "pronto", erro: grande ? "GIF acima de 256 KB." : undefined };
		});
		setItens((l) => [...l, ...novos]);
	};

	const contagem = new Map<string, number>();
	for (const i of itens) contagem.set(i.nome, (contagem.get(i.nome) || 0) + 1);
	const problema = (i: Item) => (!NOME_RE.test(i.nome) ? "Use letras, números e _ (2 a 32)." : (contagem.get(i.nome) || 0) > 1 ? "Nome repetido na lista." : null);
	const faltam = itens.filter((i) => i.estado !== "enviado");
	const enviados = itens.length - faltam.length;
	const invalidos = faltam.filter(problema).length;

	const enviar = async (lista = faltam) => {
		setEnviando(true);
		parar.current = false;
		let ok = 0;
		let falhas = 0;
		for (const item of lista) {
			if (parar.current) break;
			mudar(item.id, { estado: "enviando", erro: undefined });
			try {
				const form = new FormData();
				form.append("name", item.nome);
				if (trocar) form.append("substituir", "1");
				form.append("file", await caber(item.arquivo));
				const r: { emoji: AppEmoji } = await api.postFile("/api/emojis", form);
				mudar(item.id, { estado: "enviado" });
				onCreated(r.emoji);
				ok++;
			} catch (e) {
				falhas++;
				mudar(item.id, { estado: "erro", erro: (e as Error)?.message || "Erro ao enviar." });
			}
		}
		setEnviando(false);
		if (ok) toast.success(ok === 1 ? "1 emoji enviado" : `${ok} emojis enviados`);
		if (falhas) toast.error(`${falhas} ${falhas === 1 ? "não foi enviado" : "não foram enviados"}. Veja o motivo na lista.`);
		else if (ok && !parar.current) fechar();
	};

	const fechar = () => {
		for (const i of itensRef.current) URL.revokeObjectURL(i.previa);
		setItens([]);
		setAberto(false);
	};

	return (
		<Dialog
			open={aberto}
			onOpenChange={(v) => {
				if (v) return setAberto(true);
				if (enviando) return void toast.error("Espere o envio terminar ou clique em Parar.");
				fechar();
			}}
		>
			<DialogTrigger asChild>
				<Button size="sm">
					<Plus /> Adicionar emojis
				</Button>
			</DialogTrigger>
			<DialogContent className="sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Adicionar emojis</DialogTitle>
					<DialogDescription>Escolha várias imagens ou arraste uma pasta. O nome do arquivo vira o nome do emoji.</DialogDescription>
				</DialogHeader>

				<button
					type="button"
					disabled={enviando}
					onClick={() => inputRef.current?.click()}
					onDragOver={(e) => {
						e.preventDefault();
						setArrastando(true);
					}}
					onDragLeave={() => setArrastando(false)}
					onDrop={(e) => {
						e.preventDefault();
						setArrastando(false);
						if (!enviando) arquivosSoltos(e.dataTransfer).then(adicionar, () => toast.error("Não consegui ler os arquivos."));
					}}
					className={cn(
						"flex flex-col items-center justify-center gap-2 border border-dashed border-forte text-sm text-muted-foreground transition-colors hover:border-primary disabled:opacity-50",
						itens.length ? "h-20" : "h-40",
						arrastando && "border-primary bg-secondary"
					)}
				>
					<ImageUp className="size-6 text-foreground" />
					{itens.length ? "Adicionar mais imagens" : "Clique ou arraste as imagens"}
					{!itens.length && <span className="text-xs">PNG, JPG, GIF ou WEBP · acima de 256 KB é reduzida sozinha (menos GIF)</span>}
				</button>
				<input
					ref={inputRef}
					type="file"
					multiple
					accept={TIPOS.join(",")}
					className="hidden"
					onChange={(e) => {
						adicionar([...(e.target.files || [])]);
						e.target.value = "";
					}}
				/>

				{itens.length > 0 && (
					<>
						<div className="max-h-[42vh] space-y-2 overflow-y-auto pr-1">
							{itens.map((i) => {
								const aviso = i.estado === "enviado" ? null : i.erro || problema(i);
								return (
									<div key={i.id} className="flex items-center gap-3 border border-border bg-background px-3 py-2">
										<img src={i.previa} alt="" className="size-9 shrink-0 object-contain" />
										<div className="min-w-0 flex-1">
											<Input
												value={i.nome}
												maxLength={32}
												disabled={enviando || i.estado === "enviado"}
												aria-label={`Nome de ${i.arquivo.name}`}
												aria-invalid={!!aviso}
												className="h-8 font-mono text-xs"
												onChange={(e) => mudar(i.id, { nome: e.target.value.replace(/\s/g, "_"), estado: "pronto", erro: undefined })}
											/>
											{aviso && <p className="mt-1 text-xs text-destructive">{aviso}</p>}
										</div>
										<span className="flex w-8 shrink-0 justify-center">
											{i.estado === "enviando" ? (
												<Loader2 className="size-4 animate-spin" />
											) : i.estado === "enviado" ? (
												<Check className="size-4" aria-label="Enviado" />
											) : (
												<Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={enviando} aria-label={`Tirar ${i.nome}`} onClick={() => tirar(i.id)}>
													<X className="size-4" />
												</Button>
											)}
										</span>
									</div>
								);
							})}
						</div>
						{enviando && (
							<div className="h-1.5 overflow-hidden bg-muted" role="progressbar" aria-valuenow={enviados} aria-valuemax={itens.length}>
								<div className="h-full bg-primary transition-all" style={{ width: `${(enviados / itens.length) * 100}%` }} />
							</div>
						)}
						<label className="flex cursor-pointer items-center justify-between gap-4 text-sm">
							<span>
								Trocar os que já existem
								<span className="block text-xs text-muted-foreground">Desligado, um nome que já está em uso dá erro.</span>
							</span>
							<Switch checked={trocar} onCheckedChange={setTrocar} disabled={enviando} />
						</label>
					</>
				)}

				<DialogFooter>
					{enviando ? (
						<Button type="button" variant="outline" onClick={() => (parar.current = true)}>
							Parar ({enviados}/{itens.length})
						</Button>
					) : (
						<>
							{faltam.some((i) => i.estado === "erro") && faltam.some((i) => i.estado === "pronto") && (
								<Button type="button" variant="outline" disabled={!!invalidos} onClick={() => enviar(faltam.filter((i) => i.estado === "erro"))}>
									<RotateCcw className="mr-2 size-4" /> Só os que falharam
								</Button>
							)}
							<Button type="button" disabled={!faltam.length || !!invalidos} onClick={() => enviar()}>
								{faltam.length > 1 ? `Enviar ${faltam.length} emojis` : "Enviar emoji"}
							</Button>
						</>
					)}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
