interface LoadingSpinnerProps {
  label?: string;
  size?: "sm" | "md";
}

export default function LoadingSpinner({ label, size = "md" }: LoadingSpinnerProps) {
  const dimension = size === "sm" ? "h-4 w-4" : "h-8 w-8";

  return (
    <div className="flex items-center justify-center gap-3 text-slate-500">
      <span
        aria-hidden="true"
        className={`${dimension} animate-spin rounded-full border-2 border-slate-200 border-t-brand`}
      />
      {label ? <span className="text-sm">{label}</span> : null}
    </div>
  );
}
