import type { HTMLAttributes, ReactNode } from "react";

type CardProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
};

export function Card({ children, className = "", ...props }: CardProps) {
  return (
    <div
      className={`rounded-[20px] border border-white/70 bg-white/90 p-3.5 shadow-md shadow-slate-200/70 backdrop-blur-sm transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-200/80 sm:p-4 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
