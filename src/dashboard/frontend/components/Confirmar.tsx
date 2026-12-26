"use client";

import { useEffect, useState } from "react";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";

interface Pedido {
	titulo: string;
	descricao?: string;
	acao?: string;
	perigo?: boolean;
}

type PedidoAberto = Pedido & { responder: (ok: boolean) => void };

let abrir: ((p: PedidoAberto) => void) | null = null;

export function confirmar(pedido: Pedido): Promise<boolean> {
	return new Promise((responder) => {
		if (abrir) abrir({ ...pedido, responder });
		else responder(false);
	});
}

export function ConfirmarHost() {
	const [pedido, setPedido] = useState<PedidoAberto | null>(null);
	const [aberto, setAberto] = useState(false);

	useEffect(() => {
		abrir = (p) => {
			setPedido((anterior) => {
				anterior?.responder(false);
				return p;
			});
			setAberto(true);
		};
		return () => {
			abrir = null;
		};
	}, []);

	const fechar = (ok: boolean) => {
		pedido?.responder(ok);
		setAberto(false);
	};

	return (
		<AlertDialog open={aberto} onOpenChange={(v) => !v && fechar(false)}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{pedido?.titulo}</AlertDialogTitle>
					<AlertDialogDescription className="whitespace-pre-line">
						{pedido?.descricao || "Confirme para continuar."}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>Cancelar</AlertDialogCancel>
					<AlertDialogAction
						className={pedido?.perigo ? buttonVariants({ variant: "destructive" }) : undefined}
						onClick={() => fechar(true)}
					>
						{pedido?.acao || "Confirmar"}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
