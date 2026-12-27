import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "btn press inline-flex shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-[18px]",
  {
    variants: {
      variant: {
        default: "btn-primary bg-primary text-white hover:bg-primary-hover",
        ink: "btn-ink bg-foreground text-background hover:opacity-92",
        outline: "btn-outline border border-line bg-panel text-foreground hover:bg-soft",
        ghost: "btn-ghost text-muted hover:bg-soft hover:text-foreground",
        soft: "btn-soft bg-tint text-accent",
      },
      size: { default: "min-h-11 px-5 py-2", icon: "size-11", small: "min-h-11 px-3.5" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export function Button({
  className,
  variant,
  size,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
