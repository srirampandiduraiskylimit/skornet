import { useEffect } from 'react'
import { CheckCircle2, AlertCircle, X, Info } from 'lucide-react'

export type ToastType = 'success' | 'error' | 'info'

export interface ToastProps {
    message: string
    type?: ToastType
    title?: string
    onClose: () => void
    duration?: number
}

export default function Toast({
    message,
    type = 'success',
    title = 'Success',
    onClose,
    duration = 3500,
}: ToastProps) {
    useEffect(() => {
        if (!duration) return
        const timer = setTimeout(() => {
            onClose()
        }, duration)
        return () => clearTimeout(timer)
    }, [duration, onClose])

    const getIcon = () => {
        switch (type) {
            case 'error':
                return <AlertCircle size={20} className="text-red-600 shrink-0" />
            case 'info':
                return <Info size={20} className="text-blue-600 shrink-0" />
            case 'success':
            default:
                return <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
        }
    }

    const getBorderAndBg = () => {
        switch (type) {
            case 'error':
                return 'border-red-200 bg-white text-red-950 shadow-red-500/10'
            case 'info':
                return 'border-blue-200 bg-white text-blue-950 shadow-blue-500/10'
            case 'success':
            default:
                return 'border-emerald-200 bg-white text-emerald-950 shadow-emerald-500/10'
        }
    }

    const getIconContainerBg = () => {
        switch (type) {
            case 'error':
                return 'bg-red-50'
            case 'info':
                return 'bg-blue-50'
            case 'success':
            default:
                return 'bg-emerald-50'
        }
    }

    return (
        <div
            role="status"
            aria-live="polite"
            className={`fixed top-5 right-5 z-50 flex max-w-sm sm:max-w-md items-start gap-3 rounded-2xl border p-4 shadow-xl transition-all duration-300 animate-in fade-in slide-in-from-top-4 ${getBorderAndBg()}`}
        >
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${getIconContainerBg()}`}>
                {getIcon()}
            </div>

            <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-sm font-bold text-slate-900">{title}</p>
                <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{message}</p>
            </div>

            <button
                type="button"
                onClick={onClose}
                aria-label="Close notification"
                className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
            >
                <X size={16} />
            </button>
        </div>
    )
}

