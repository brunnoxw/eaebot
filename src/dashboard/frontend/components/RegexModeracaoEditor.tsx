"use client";

import { useRef, useState, type ChangeEvent } from "react";
import {
	Braces,
	Check,
	FlaskConical,
	Loader2,
	Pencil,
	Plus,
	Trash2,
	Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const MAX_REGEX = 10;
const EXEMPLO = String.raw`\b(gr[a4]tis|n[i1]tro)\b`;

export function RegexModeracaoEditor({
	padroes,
	onChange,
}: { padroes: string[]; onChange: (padroes: string[]) => void }) {
	const arquivoRef = useRef<HTMLInputElement>(null);
	const [rascunho, setRascunho] = useState("");
	const [editando, setEditando] = useState<number | null>(null);
	const [ocupado, setOcupado] = useState(false);
	const [erro, setErro] = useState("");
	const [texto, setTexto] = useState("");
	const [resultado, setResultado] = useState<{
		texto: string;
		padroes: string[];
		encontrados: string[];
	} | null>(null);
	const resultadoAtual =
		resultado &&
		resultado.texto === texto &&
		JSON.stringify(resultado.padroes) === JSON.stringify(padroes)
			? resultado
			: null;

	const validar = async (lista: string[], mensagem = "") => {
		const res = await api.post("/api/moderacao/regex/testar", {
			padroes: lista,
			texto: mensagem,
		});
		if (!res?.sucesso)
			throw new Error(res?.erro || "Não foi possível validar as expressões.");
		return res as { padroes: string[]; correspondencias: string[] };
	};

	const adicionar = async () => {
		setErro("");
		const novas = rascunho.split(/\r?\n/).map((p) => p.trim()).filter(Boolean);
		if (!novas.length) return;
		if (editando !== null && novas.length !== 1) {
			setErro(
				"Edite uma expressão por vez. Para adicionar várias, cancele a edição."
			);
			return;
		}
		const lista =
			editando === null
				? Array.from(new Set([...padroes, ...novas]))
				: padroes.map((p, i) => (i === editando ? novas[0] : p));
		setOcupado(true);
		try {
			const res = await validar(lista);
			onChange(res.padroes);
			setRascunho("");
			setEditando(null);
		} catch (e) {
			setErro(
				e instanceof Error ? e.message : "Erro ao validar as expressões."
			);
		} finally {
			setOcupado(false);
		}
	};

	const importar = async (event: ChangeEvent<HTMLInputElement>) => {
		const arquivo = event.target.files?.[0];
		event.target.value = "";
		if (!arquivo) return;
		setErro("");
		setOcupado(true);
		try {
			if (arquivo.size > 64 * 1024)
				throw new Error("Use um arquivo TXT ou JSON de até 64 KB.");
			const conteudo = (await arquivo.text()).replace(/^\uFEFF/, "");
			const linhas: unknown = arquivo.name.toLowerCase().endsWith(".json")
				? JSON.parse(conteudo)
				: conteudo.split(/\r?\n/).map((p) => p.trim()).filter(Boolean);
			if (!Array.isArray(linhas) || !linhas.every((p) => typeof p === "string"))
				throw new Error(
					"No JSON, use uma lista de textos. No TXT, use uma regex por linha."
				);
			if (!linhas.length)
				throw new Error("O arquivo não contém expressões regulares.");
			const res = await validar(Array.from(new Set([...padroes, ...linhas])));
			onChange(res.padroes);
			setResultado(null);
		} catch (e) {
			setErro(
				e instanceof Error ? e.message : "Não foi possível importar o arquivo."
			);
		} finally {
			setOcupado(false);
		}
	};

	const testar = async () => {
		setErro("");
		setOcupado(true);
		setResultado(null);
		try {
			const res = await validar(padroes, texto);
			setResultado({
				texto,
				padroes: [...padroes],
				encontrados: res.correspondencias,
			});
		} catch (e) {
			setErro(e instanceof Error ? e.message : "Erro ao testar a mensagem.");
		} finally {
			setOcupado(false);
		}
	};

	return (
		<div className="space-y-4 border border-border bg-card p-4">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="flex items-center gap-2.5">
					<span className="flex h-9 w-9 items-center justify-center border border-border text-foreground">
						<Braces className="h-4 w-4" />
					</span>
					<div>
						<h4 className="text-sm font-bold">Expressões regulares</h4>
						<p className="text-xs text-muted-foreground">
							Capture variações com vários padrões, como no AutoMod.
						</p>
					</div>
				</div>
				<span className="numero border border-border px-2.5 py-1 text-[11px] text-muted-foreground">
					{padroes.length}/{MAX_REGEX} padrões
				</span>
			</div>

			<div className="space-y-2">
				<label
					htmlFor="regex-rascunho"
					className="text-xs font-medium text-muted-foreground"
				>
					{editando === null
						? "Adicionar padrões · uma regex por linha"
						: `Editar regex ${editando + 1}`}
				</label>
				<Textarea
					id="regex-rascunho"
					value={rascunho}
					maxLength={4000}
					disabled={ocupado}
					onChange={(e) => {
						setRascunho(e.target.value);
						setErro("");
					}}
					onKeyDown={(e) => {
						if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
							e.preventDefault();
							void adicionar();
						}
					}}
					placeholder={EXEMPLO}
					spellCheck={false}
					className="min-h-[100px] resize-y font-mono text-sm"
				/>
				<div className="flex flex-wrap items-center gap-2">
					<Button
						type="button"
						size="sm"
						disabled={ocupado || !rascunho.trim()}
						onClick={adicionar}
					>
						{ocupado ? (
							<Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
						) : (
							<Plus className="mr-1.5 h-3.5 w-3.5" />
						)}
						{editando === null ? "Validar e adicionar" : "Validar e atualizar"}
					</Button>
					{editando !== null ? (
						<Button
							type="button"
							size="sm"
							variant="ghost"
							disabled={ocupado}
							onClick={() => {
								setEditando(null);
								setRascunho("");
								setErro("");
							}}
						>
							Cancelar edição
						</Button>
					) : (
						<Button
							type="button"
							size="sm"
							variant="outline"
								disabled={ocupado || !!rascunho.trim()}
							onClick={() => arquivoRef.current?.click()}
						>
							<Upload className="mr-1.5 h-3.5 w-3.5" />
							Importar TXT / JSON
						</Button>
					)}
					<input
						ref={arquivoRef}
						type="file"
						accept=".txt,.json,text/plain,application/json"
						className="hidden"
						aria-label="Importar expressões regulares"
						onChange={importar}
					/>
				</div>
				<p className="text-[11px] leading-relaxed text-muted-foreground">
					Até 10 regex de 260 caracteres. Sem barras delimitadoras; ignora
					maiúsculas. Um padrão sem acento também pega a palavra acentuada, e
					letras disfarçadas são reconhecidas. Usa a sintaxe RE2, sem lookaround ou
					referências a grupos. No TXT, uma por linha; no JSON, uma lista de
					textos. Importe e depois salve as alterações.
				</p>
			</div>

			{erro && (
				<p
					role="alert"
					className="border border-destructive px-3 py-2 text-xs text-destructive"
				>
					{erro}
				</p>
			)}

			{padroes.length === 0 ? (
				<div className="border border-dashed border-forte p-5 text-center">
					<p className="text-sm text-muted-foreground">
						Nenhuma expressão adicionada.
					</p>
					<button
						type="button"
						disabled={ocupado}
						className="mt-2 text-xs font-medium underline underline-offset-4 hover:text-muted-foreground"
						onClick={() => {
							setRascunho(EXEMPLO);
							setEditando(null);
						}}
					>
						Experimentar um exemplo
					</button>
				</div>
			) : (
				<div className="space-y-2">
					{padroes.map((padrao, i) => (
						<div
							key={`${i}:${padrao}`}
							className={cn(
								"flex items-start gap-2 border bg-background p-3",
								resultadoAtual?.encontrados.includes(padrao)
									? "border-primary bg-secondary"
									: "border-border"
							)}
						>
							<span className="numero mt-0.5 text-[11px] text-muted-foreground">
								{String(i + 1).padStart(2, "0")}
							</span>
							<code className="min-w-0 flex-1 whitespace-pre-wrap break-all text-xs leading-relaxed">
								{padrao}
							</code>
							<button
								type="button"
								disabled={ocupado}
								aria-label={`Editar regex ${i + 1}`}
								className="p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
								onClick={() => {
									setEditando(i);
									setRascunho(padrao);
									setErro("");
								}}
							>
								<Pencil className="h-3.5 w-3.5" />
							</button>
							<button
								type="button"
								disabled={ocupado || editando !== null}
								aria-label={`Remover regex ${i + 1}`}
								className="p-1 text-muted-foreground hover:text-destructive disabled:opacity-40"
								onClick={() => onChange(padroes.filter((_, j) => j !== i))}
							>
								<Trash2 className="h-3.5 w-3.5" />
							</button>
						</div>
					))}
				</div>
			)}

			<div className="space-y-2 border-t border-border pt-4">
				<label
					htmlFor="regex-teste"
					className="flex items-center gap-1.5 text-xs font-semibold"
				>
					<FlaskConical className="h-3.5 w-3.5 text-muted-foreground" />
					Testar uma mensagem
				</label>
				<Textarea
					id="regex-teste"
					value={texto}
					onChange={(e) => setTexto(e.target.value)}
					maxLength={4000}
					placeholder="Cole uma mensagem e veja quais padrões detectam o conteúdo…"
					className="min-h-[80px]"
				/>
				<div className="flex flex-wrap items-center gap-3">
					<Button
						type="button"
						size="sm"
						variant="secondary"
						disabled={ocupado || !padroes.length || !texto.trim()}
						onClick={testar}
					>
						Testar padrões
					</Button>
					{resultadoAtual && (
						<output
							className={cn(
								"flex items-center gap-1.5 text-xs",
								resultadoAtual.encontrados.length
									? "font-bold text-foreground"
									: "text-muted-foreground"
							)}
						>
							<Check className="h-3.5 w-3.5" />
							{resultadoAtual.encontrados.length
								? `Bloqueada por ${resultadoAtual.encontrados.length} padrão(ões)`
								: "Nenhuma regex detectou esta mensagem"}
						</output>
					)}
				</div>
				<p className="text-[11px] text-muted-foreground">
					Teste apenas das regex adicionadas, com o mesmo detector do bot. Não
					envia mensagens nem aplica punições.
				</p>
			</div>
		</div>
	);
}
