import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";
import { Rotulo } from "@/components/marca/Rotulo";

interface PageHeaderProps {
	title: string;
	description?: string;
	eyebrow?: string;
	icon?: LucideIcon;
	actions?: ReactNode;
	className?: string;
}

export function PageHeader({
	title,
	description,
	eyebrow,
	icon: Icon,
	actions,
	className,
}: PageHeaderProps) {
	return (
		<div
			className={cn(
				"flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between",
				className,
			)}
		>
			<div className="flex items-center gap-4 min-w-0">
				{Icon && (
					<span className="flex h-12 w-12 shrink-0 items-center justify-center self-start border border-border bg-card text-foreground">
						<Icon className="h-5 w-5" />
					</span>
				)}
				<div className="min-w-0 space-y-1.5">
					{eyebrow && (
						<Rotulo>{eyebrow}</Rotulo>
					)}
					<h1 className="titulo truncate">
						{title}
					</h1>
					{description && (
						<p className="text-sm text-muted-foreground leading-relaxed">
							{description}
						</p>
					)}
				</div>
			</div>
			{actions && (
				<div className="flex items-center gap-2 shrink-0">{actions}</div>
			)}
		</div>
	);
}
