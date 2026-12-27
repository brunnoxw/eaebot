import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ComandoTerminal } from "@/components/marca/Terminal";
import { LINKS } from "@/components/site/dados";
import { Secao } from "@/components/site/Secao";
import { Button } from "@/components/ui/button";

const PASSOS = [
	{ titulo: "Baixa", texto: "Precisa ter o Node.js 20 e o MongoDB.", comandos: [`git clone ${LINKS.codigo}.git`, "cd eaebot", "npm run install:all"] },
	{ titulo: "Põe o token", texto: "Cria o bot no site do Discord e cola os dados dele no .env.local.", comandos: ["cp .env.example .env.local", "cp src/dashboard/frontend/.env.example src/dashboard/frontend/.env.local"] },
	{ titulo: "Liga", texto: "O bot entra no ar e o painel abre em localhost:3000.", comandos: ["npm run dev:all"] },
];

const LIBERDADES = [
	["De graça", "Sem plano pago e sem função trancada."],
	["Na sua máquina", "O bot, o banco e os dados ficam com você."],
	["Pode fuçar", "Lê o código, muda, manda sua ideia no GitHub."],
];

export function CodigoAberto() {
	return (
		<Secao id="instalar" titulo="Leva pra casa." texto="O código está aí para você usar e mudar do seu jeito. Se postar no GitHub, mencione o repositório original. Cópia não vale.">
			<ol className="grid border border-border lg:grid-cols-3">
				{PASSOS.map((p, i) => (
					<li key={p.titulo} className="min-w-0 border-b border-border p-5 last:border-b-0 sm:p-7 lg:border-b-0 lg:border-r lg:last:border-r-0">
						<span aria-hidden className="numero block text-6xl leading-none lg:text-7xl">{i + 1}</span>
						<h3 className="titulo mt-6">{p.titulo}</h3>
						<p className="mt-2 leading-relaxed text-muted-foreground lg:min-h-[3.3rem]">{p.texto}</p>
						<div className="mt-6 space-y-2">
							{p.comandos.map((c) => (
								<ComandoTerminal key={c} comando={c} />
							))}
						</div>
					</li>
				))}
			</ol>
			<div className="mt-10 grid gap-8 lg:mt-14 lg:grid-cols-[1fr_auto] lg:items-end">
				<dl className="grid gap-6 sm:grid-cols-3 sm:gap-8">
					{LIBERDADES.map(([nome, texto]) => (
						<div key={nome}>
							<dt className="text-lg font-extrabold tracking-tight">{nome}</dt>
							<dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{texto}</dd>
						</div>
					))}
				</dl>
				<Button asChild variant="cartazVazado" size="lg" className="h-14 px-7">
					<Link href={`${LINKS.codigo}#começando`} target="_blank">
						Guia completo
						<ArrowUpRight className="ml-3 h-4 w-4" />
					</Link>
				</Button>
			</div>
		</Secao>
	);
}
