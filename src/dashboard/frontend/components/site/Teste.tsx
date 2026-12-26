import { Secao } from "@/components/site/Secao";
import { ServidorDiscord } from "@/components/site/ServidorDiscord";
import type { ComandoBot } from "@/components/site/dados";

export function Teste({ comandos }: { comandos: ComandoBot[] }) {
	return (
		<Secao id="testar" titulo="Mexe aí, não quebra nada." texto="Troca de canal, escolhe um comando, aperta os botões. As respostas são as mesmas que o bot manda.">
			<ServidorDiscord comandos={comandos} />
		</Secao>
	);
}
