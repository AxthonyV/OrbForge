import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-[12.5px] font-medium transition-all duration-150 focus-ring disabled:pointer-events-none disabled:opacity-45 active:translate-y-[0.5px] select-none",
  {
    variants: {
      variant: {
        primary: "btn-primary",
        secondary:
          "border border-line bg-elevated text-ink hover:border-[#2b3360] hover:bg-[#1c2140]",
        ghost: "text-dim hover:bg-white/[0.05] hover:text-ink",
        outline:
          "border border-[#2b3360] bg-transparent text-accent hover:border-primary/60 hover:bg-primary/10",
        danger:
          "border border-danger/35 bg-danger/10 text-danger hover:border-danger/60 hover:bg-danger/15",
        subtle:
          "border border-line bg-surface text-dim hover:bg-elevated hover:text-ink",
      },
      size: {
        sm: "h-7 px-2.5 text-[11.5px]",
        md: "h-9 px-3.5",
        lg: "h-10 px-5",
        icon: "h-8 w-8",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);
Button.displayName = "Button";

export { buttonVariants };
