import type { ReactNode } from 'react'

export function Field({
    label,
    error,
    hint,
    required,
    children,
}: {
    label: string
    error?: string
    hint?: string
    required?: boolean
    children: ReactNode
}) {
    return (
        <label className="block">
            <span className="mb-1 block text-xs font-semibold text-text">
                {label}
                {required && <span className="text-primary"> *</span>}
            </span>
            {children}
            {error ? (
                <span className="mt-1 block text-[11px] font-medium text-primary-hover">{error}</span>
            ) : hint ? (
                <span className="mt-1 block text-[11px] text-muted">{hint}</span>
            ) : null}
        </label>
    )
}

export const inputClass = (hasError?: string) =>
    `w-full rounded-lg border bg-surface px-3 py-2 text-sm text-text placeholder:text-muted/70 outline-none transition focus:ring-2 ${hasError
        ? 'border-primary-hover/60 focus:ring-primary-hover/20'
        : 'border-border focus:border-primary focus:ring-primary/20'
    }`

export function Toggle({
    checked,
    onChange,
    label,
    description,
}: {
    checked: boolean
    onChange: (v: boolean) => void
    label: string
    description: string
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            onClick={() => onChange(!checked)}
            className="flex w-full items-start justify-between gap-3 rounded-lg border border-border/80 px-3 py-2.5 text-left transition hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
        >
            <span>
                <span className="block text-xs font-semibold text-text">{label}</span>
                <span className="block text-[11px] text-muted">{description}</span>
            </span>
            <span
                className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 rounded-full transition ${checked ? 'bg-primary' : 'bg-neutral/40'
                    }`}
            >
                <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-all ${checked ? 'left-[18px]' : 'left-0.5'
                        }`}
                />
            </span>
        </button>
    )
}