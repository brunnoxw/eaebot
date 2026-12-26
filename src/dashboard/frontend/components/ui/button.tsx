import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
	"inline-flex items-center justify-center whitespace-nowrap border border-transparent text-sm font-bold transition-[background-color,border-color,color,opacity,box-shadow] duration-150 disabled:pointer-events-none disabled:opacity-45",
	{
		variants: {
			variant: {
				default: "border-primary bg-primary text-primary-foreground hover:opacity-85",
				destructive:
					"border-destructive bg-transparent text-destructive hover:bg-destructive hover:text-destructive-foreground",
				outline:
					"border-forte bg-transparent hover:bg-accent",
				secondary:
					"border-border bg-secondary text-secondary-foreground hover:border-forte",
				ghost: "hover:bg-accent hover:text-accent-foreground",
				link: "text-foreground underline underline-offset-[6px] decoration-2 hover:text-muted-foreground",
				cartaz: "pilha border-primary bg-primary font-extrabold uppercase tracking-[0.06em] text-primary-foreground",
				cartazVazado: "border-forte bg-transparent font-extrabold uppercase tracking-[0.06em] hover:bg-accent",
			},
			size: {
				default: "h-10 px-4 py-2",
				sm: "h-9 px-3",
				lg: "h-12 px-6",
				icon: "h-10 w-10",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	}
);

export interface ButtonProps
	extends React.ButtonHTMLAttributes<HTMLButtonElement>,
		VariantProps<typeof buttonVariants> {
	asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
	({ className, variant, size, asChild = false, ...props }, ref) => {
		const Comp = asChild ? Slot : "button";
		return (
			<Comp
				className={cn(buttonVariants({ variant, size, className }))}
				ref={ref}
				{...props}
			/>
		);
	}
);
Button.displayName = "Button";

export { Button, buttonVariants };
