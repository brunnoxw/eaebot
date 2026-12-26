import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TelaCheia } from "@/components/marca/TelaCheia";
import { Button } from "@/components/ui/button";

export default function NotFound() {
	return (
		<TelaCheia rotulo="404" titulo="Essa página não existe" descricao="O endereço mudou ou nunca existiu.">
			<Button asChild variant="cartaz" size="lg" className="w-full">
				<Link href="/">
					Voltar ao início
					<ArrowRight className="ml-3 h-4 w-4" />
				</Link>
			</Button>
		</TelaCheia>
	);
}
