import type { InputHTMLAttributes } from "react";

type InputProps = InputHTMLAttributes<HTMLInputElement>;

export function Input({ className = "", ...props }: InputProps) {
  return (
    <input
      className={`w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm shadow-slate-200/50 outline-none transition focus:border-blue-300 focus:ring-4 focus:ring-blue-100 ${className}`}
      {...props}
    />
  );
}
