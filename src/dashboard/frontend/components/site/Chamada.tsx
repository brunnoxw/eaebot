import Link from "next/link";
import { ArrowUpRight, Github } from "lucide-react";
import { LINKS } from "@/components/site/dados";
import { LARGURA } from "@/components/site/Secao";
import { FundoMovimento } from "@/components/marca/FundoMovimento";
import { Button } from "@/components/ui/button";

export function Chamada() {
	return (
		<section className="pontos relative overflow-hidden border-b border-border">
			<FundoMovimento cena="chamada" />
			<div className={`${LARGURA} relative z-[1] py-24 text-center lg:py-36`}>
				<h2 className="font-extrabold tracking-[-0.05em]">
					<span className="block text-[clamp(44px,8vw,104px)] leading-none">Tá esperando o quê?</span>
				</h2>
				<p className="mx-auto mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">Baixa, liga e chama a galera. Travou em alguma coisa? Cola no nosso Discord que a gente ajuda.</p>
				<div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
					<Button asChild variant="cartaz" size="lg" className="h-14 px-7">
						<Link href={LINKS.codigo} target="_blank">
							<Github className="mr-3 h-4 w-4" />
							Pegar no GitHub
						</Link>
					</Button>
					<Button asChild variant="cartazVazado" size="lg" className="h-14 bg-background px-7">
						<Link href={LINKS.discord} target="_blank">
							Colar no Discord
							<ArrowUpRight className="ml-3 h-4 w-4" />
						</Link>
					</Button>
				</div>
			</div>
		</section>
	);
}
