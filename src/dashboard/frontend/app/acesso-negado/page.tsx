"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Check, Copy, KeyRound } from "lucide-react";
import { TelaCheia } from "@/components/marca/TelaCheia";
import { Button } from "@/components/ui/button";

const MOTIVOS: Record<string, { titulo: string; texto: string }> = {
	sem_permissao: {
		titulo: "Sua conta não tem acesso",
		texto: "Este ID não está em DEVS e não recebeu nenhuma permissão do painel.",
	},
	SEM_ACESSO: {
		titulo: "Sua conta não tem acesso",
		texto: "Este ID não está em DEVS e não recebeu nenhuma permissão do painel.",
	},
	token_invalido: {
		titulo: "Sua sessão expirou",
		texto: "O login não é mais válido (o segredo JWT mudou ou o token expirou). Entre de novo.",
	},
	erro_permissoes: {
		titulo: "Não consegui verificar suas permissões",
		texto: "A API não conseguiu ler as permissões (banco de dados fora do ar?). Veja o terminal do bot.",
	},
};

function Conteudo() {
	const params = useSearchParams();
	const motivo = params.get("motivo") || "sem_permissao";
	const id = params.get("id") || "";
	const info = MOTIVOS[motivo] || MOTIVOS.sem_permissao;
	const [copiado, setCopiado] = useState(false);

	const copiar = () => {
		navigator.clipboard?.writeText(`DEVS=${id}`).then(() => {
			setCopiado(true);
			setTimeout(() => setCopiado(false), 1500);
		});
	};

	return (
		<TelaCheia rotulo="acesso negado" titulo={info.titulo} descricao={info.texto}>
			{id && motivo !== "token_invalido" && (
				<div className="space-y-4 border border-border bg-background p-4">
					<p className="flex items-center gap-2 text-sm font-bold">
						<KeyRound className="h-4 w-4" /> Como liberar
					</p>
					<ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground marker:font-mono marker:text-xs">
						<li>
							Confira se esta é a conta certa. ID usado no login: <code className="break-all font-mono text-xs font-semibold text-foreground">{id}</code>
						</li>
						<li>
							Se for o dono, coloque o ID em <code className="font-mono text-xs text-foreground">DEVS</code> no <code className="font-mono text-xs text-foreground">.env.local</code> <b className="text-foreground">da API</b> (raiz do projeto) e
							reinicie o bot. Vários IDs: separe por vírgula.
						</li>
						<li>
							Se for staff, peça a um dono para te dar uma permissão em <b className="text-foreground">Permissões</b>.
						</li>
					</ol>
					<Button variant="outline" onClick={copiar} className="h-auto min-h-10 w-full whitespace-normal break-all">
						{copiado ? <Check className="mr-2 h-4 w-4 shrink-0" /> : <Copy className="mr-2 h-4 w-4 shrink-0" />}
						{copiado ? "Copiado!" : `Copiar DEVS=${id}`}
					</Button>
					<p className="text-xs leading-relaxed text-muted-foreground">
						Ao iniciar, o bot mostra no terminal quantos donos carregou do DEVS, numa linha com “[RBAC]”. Se aparecer aviso de DEVS vazio, o .env lido não é o que você editou.
					</p>
				</div>
			)}

			<Button asChild variant="cartaz" size="lg" className="w-full">
				<Link href="/login">
					Entrar com outra conta
					<ArrowRight className="ml-3 h-4 w-4" />
				</Link>
			</Button>
			<Button asChild variant="cartazVazado" size="lg" className="w-full">
				<Link href="/">Voltar ao início</Link>
			</Button>
		</TelaCheia>
	);
}

export default function AcessoNegado() {
	return (
		<Suspense fallback={null}>
			<Conteudo />
		</Suspense>
	);
}
