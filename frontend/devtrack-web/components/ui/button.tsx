import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: "primary" | "accent" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
};

const variantClasses = {
  primary:
    "border-transparent bg-[var(--cta-bg)] text-[var(--cta-fg)] hover:bg-[var(--cta-hover)] disabled:opacity-40",
  accent:
    "border-transparent bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-40",
  secondary:
    "border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] disabled:opacity-40",
  danger:
    "border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--rose)] hover:opacity-90 disabled:opacity-40",
  ghost:
    "border-transparent bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-40",
} as const;

const sizeClasses = {
  sm: "min-h-8 px-3.5 py-1.5 text-xs gap-1.5 rounded-full",
  md: "min-h-10 px-4 py-2 text-sm gap-2 rounded-full",
  lg: "min-h-11 px-5 py-2.5 text-sm gap-2 rounded-full",
} as const;

export function Button({
  children,
  className = "",
  variant = "secondary",
  size = "md",
  ...props
}: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center border font-semibold transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)] disabled:cursor-not-allowed ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
