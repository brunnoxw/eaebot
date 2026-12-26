"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const VAZIO = "__vazio";

export interface OpcaoSelect {
	valor: string;
	label: string;
}

export function SelectSimples({
	valor,
	opcoes,
	onChange,
	placeholder,
	disabled,
	className,
	rotulo,
}: {
	valor: string;
	opcoes: OpcaoSelect[];
	onChange: (valor: string) => void;
	placeholder?: string;
	disabled?: boolean;
	className?: string;
	rotulo?: string;
}) {
	return (
		<Select value={valor || VAZIO} onValueChange={(v) => onChange(v === VAZIO ? "" : v)} disabled={disabled}>
			<SelectTrigger className={className} aria-label={rotulo}>
				<SelectValue placeholder={placeholder} />
			</SelectTrigger>
			<SelectContent>
				{opcoes.map((o) => (
					<SelectItem key={o.valor || VAZIO} value={o.valor || VAZIO}>
						{o.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
