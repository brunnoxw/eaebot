"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { cn } from "@/lib/utils";

const curto = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

export function BarrasPorDia({ dados, campo, rotulo, unidade = "", className }: { dados: Record<string, any>[]; campo: string; rotulo: string; unidade?: string; className?: string }) {
	return (
		<ChartContainer config={{ [campo]: { label: rotulo, color: "oklch(var(--chart-1))" } }} className={cn("aspect-auto h-[200px] w-full", className)}>
			<BarChart data={dados} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} accessibilityLayer>
				<CartesianGrid vertical={false} className="stroke-border" />
				<XAxis dataKey="dia" tickFormatter={curto} tickLine={false} axisLine={false} minTickGap={16} />
				<YAxis width={40} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={(v: number) => `${v}${unidade}`} />
				<ChartTooltip cursor={{ fill: "oklch(var(--muted))" }} content={<ChartTooltipContent labelFormatter={(_, p) => (p?.[0]?.payload?.dia ? curto(p[0].payload.dia) : "")} />} />
				<Bar dataKey={campo} fill={`var(--color-${campo})`} maxBarSize={28} isAnimationActive={false} />
			</BarChart>
		</ChartContainer>
	);
}
