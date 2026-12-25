import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "press inline-flex shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-[18px]",
  {
    variants: {
      variant: {
        default: "bg-primary text-white hover:bg-primary-hover",
        ink: "bg-foreground text-background hover:opacity-90",
        outline: "border border-line bg-panel hover:bg-tint",
        ghost: "text-muted hover:bg-soft hover:text-foreground",
        soft: "bg-tint text-accent hover:opacity-85",
      },
      size: { default: "min-h-11 px-5 py-2", icon: "size-11", small: "min-h-11 px-3" },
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
