import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between mb-6">
      <h1 className="flex items-center gap-2.5 text-[1.35rem] font-bold tracking-tight text-slate-900">
        <span className="h-5 w-1.5 rounded-full bg-gradient-to-b from-indigo-400 to-indigo-600" />
        {title}
      </h1>
      {action}
    </div>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/70 shadow-card p-6">
      {children}
    </div>
  );
}

export function LinkButton({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
}) {
  const base =
    "inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium transition-all duration-150 active:scale-[0.98]";
  const styles =
    variant === "primary"
      ? "text-white bg-gradient-to-b from-slate-700 to-slate-900 shadow-sm hover:from-slate-600 hover:to-slate-800 hover:shadow-md"
      : "bg-white text-slate-700 border border-slate-300 shadow-sm hover:bg-slate-50 hover:border-slate-400";
  return (
    <Link href={href} className={`${base} ${styles}`}>
      {children}
    </Link>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
}: {
  children: ReactNode;
  variant?: "primary" | "danger";
}) {
  const base =
    "inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium transition-all duration-150 shadow-sm active:scale-[0.98]";
  const styles =
    variant === "danger"
      ? "text-white bg-gradient-to-b from-red-500 to-red-600 hover:from-red-500 hover:to-red-700 hover:shadow-md"
      : "text-white bg-gradient-to-b from-slate-700 to-slate-900 hover:from-slate-600 hover:to-slate-800 hover:shadow-md";
  return (
    <button type="submit" className={`${base} ${styles}`}>
      {children}
    </button>
  );
}

export function Field({
  label,
  name,
  defaultValue,
  type = "text",
  required = false,
  placeholder,
  step,
}: {
  label: string;
  name: string;
  defaultValue?: string | number;
  type?: string;
  required?: boolean;
  placeholder?: string;
  step?: string;
}) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-slate-700 mb-1">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </span>
      <input
        name={name}
        type={type}
        step={step}
        defaultValue={defaultValue}
        required={required}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm transition-colors focus:border-indigo-500 focus:outline-none"
      />
    </label>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="text-center py-12 text-slate-400 text-sm">{children}</div>
  );
}
