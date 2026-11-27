import { useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import {
    AlertTriangle,
    CheckCircle2,
    FileSpreadsheet,
    Loader2,
    Trash2,
    UploadCloud,
    X,
} from 'lucide-react'

import { bulkImportJobsService } from '../services/work.service'
import type { BulkImportResponse } from '../types/work.types'

interface BulkImportJobsModalProps {
    isOpen: boolean
    onClose: () => void
    onSuccess: (importedCount: number) => void
}

/**
 * Validates that the file has a .csv extension or text/csv MIME type
 */
function isValidCsvFile(file: File): boolean {
    const fileName = file.name.toLowerCase()
    const fileType = file.type.toLowerCase()
    return fileName.endsWith('.csv') || fileType === 'text/csv' || fileType === 'application/vnd.ms-excel'
}

export default function BulkImportJobsModal({
    isOpen,
    onClose,
    onSuccess,
}: BulkImportJobsModalProps) {
    const fileInputRef = useRef<HTMLInputElement>(null)
    const [selectedFile, setSelectedFile] = useState<File | null>(null)
    const [isDragging, setIsDragging] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [errorMessage, setErrorMessage] = useState<string | null>(null)
    const [successNotice, setSuccessNotice] = useState<string | null>(null)

    // Handle file selection via input
    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        if (!isValidCsvFile(file)) {
            setSelectedFile(null)
            setErrorMessage(`"${file.name}" is not a CSV file. Only CSV (.csv) files are supported. Other file types are not allowed.`)
            setSuccessNotice(null)
            if (fileInputRef.current) {
                fileInputRef.current.value = ''
            }
            return
        }

        setSelectedFile(file)
        setErrorMessage(null)
        setSuccessNotice(null)
    }

    // Drag and drop handlers
    const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault()
        e.stopPropagation()
        setIsDragging(true)
    }

    const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault()
        e.stopPropagation()
        setIsDragging(false)
    }

    const handleDrop = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault()
        e.stopPropagation()
        setIsDragging(false)

        const file = e.dataTransfer.files?.[0]
        if (!file) return

        if (!isValidCsvFile(file)) {
            setSelectedFile(null)
            setErrorMessage(`"${file.name}" is not a CSV file. Only CSV (.csv) files are supported. Other file types are not allowed.`)
            setSuccessNotice(null)
            if (fileInputRef.current) {
                fileInputRef.current.value = ''
            }
            return
        }

        setSelectedFile(file)
        setErrorMessage(null)
        setSuccessNotice(null)
    }

    // Reset file selection
    const handleClear = () => {
        setSelectedFile(null)
        setErrorMessage(null)
        setSuccessNotice(null)
        if (fileInputRef.current) {
            fileInputRef.current.value = ''
        }
    }

    // Close and reset
    const handleModalClose = () => {
        if (isSubmitting) return
        handleClear()
        onClose()
    }

    // Submit import to /api/v1/jobs/bulk-import
    const handleSubmit = async () => {
        if (!selectedFile) {
            setErrorMessage('Please select a CSV file to import.')
            return
        }

        if (!isValidCsvFile(selectedFile)) {
            setErrorMessage(`Only CSV files (.csv) are allowed. "${selectedFile.name}" is not a valid CSV file.`)
            return
        }

        setIsSubmitting(true)
        setErrorMessage(null)
        setSuccessNotice(null)

        try {
            const response: BulkImportResponse = await bulkImportJobsService(selectedFile)

            const count =
                response.imported_count ??
                response.count ??
                response.total_count ??
                response.jobs?.length ??
                response.items?.length ??
                1

            setSuccessNotice(
                `Successfully imported work order${count === 1 ? '' : 's'}!`
            )

            setTimeout(() => {
                onSuccess(count)
                handleClear()
                onClose()
            }, 1000)
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to import work orders'
            setErrorMessage(msg)
        } finally {
            setIsSubmitting(false)
        }
    }

    if (!isOpen) return null

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="bulk-upload-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs animate-in fade-in duration-200"
        >
            <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-border bg-neutral-light/30 px-6 py-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
                            <UploadCloud size={20} />
                        </div>
                        <div>
                            <h2 id="bulk-upload-title" className="text-base font-bold text-text">
                                Bulk Upload Work Orders
                            </h2>
                            <p className="text-xs text-muted">
                                Upload a CSV file to batch import orders (.csv only)
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handleModalClose}
                            disabled={isSubmitting}
                            className="rounded-lg p-1.5 text-muted hover:bg-neutral-light hover:text-text transition cursor-pointer disabled:opacity-50"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Body Content */}
                <div className="p-6 space-y-4 text-xs">
                    {/* Template Download Card */}

                    {/* Notification Banners */}
                    {errorMessage && (
                        <div className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger-light p-3.5 text-xs text-danger animate-in fade-in">
                            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                            <div className="flex-1">
                                <p className="font-bold">File Warning</p>
                                <p className="mt-0.5 leading-relaxed">{errorMessage}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setErrorMessage(null)}
                                className="text-danger hover:opacity-75 cursor-pointer"
                            >
                                <X size={14} />
                            </button>
                        </div>
                    )}

                    {successNotice && (
                        <div className="flex items-center gap-2.5 rounded-xl border border-success/30 bg-success-light p-3.5 text-xs font-semibold text-success animate-in fade-in">
                            <CheckCircle2 size={16} className="shrink-0" />
                            <span>{successNotice}</span>
                        </div>
                    )}

                    {/* File Upload Area */}
                    <div>
                        {!selectedFile ? (
                            <div
                                onDragOver={handleDragOver}
                                onDragLeave={handleDragLeave}
                                onDrop={handleDrop}
                                onClick={() => fileInputRef.current?.click()}
                                className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition cursor-pointer ${isDragging
                                    ? 'border-primary bg-primary/5'
                                    : 'border-border hover:border-primary/50 hover:bg-neutral-light/20'
                                    }`}
                            >
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".csv,text/csv"
                                    onChange={handleFileChange}
                                    className="hidden"
                                />

                                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-light text-primary shadow-2xs mb-3">
                                    <UploadCloud size={28} />
                                </div>

                                <h3 className="text-xs font-bold text-text">
                                    Select CSV file to upload
                                </h3>
                                <p className="mt-1 text-[11px] text-muted">
                                    Drag &amp; drop your CSV file here, or click to browse (<span className="font-semibold text-text">.csv only</span>)
                                </p>

                                <div className="mt-4">
                                    <span className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text shadow-2xs hover:bg-neutral-light transition">
                                        Browse CSV File
                                    </span>
                                </div>
                            </div>
                        ) : (
                            <div className="rounded-2xl border border-border bg-neutral-light/20 p-4 space-y-3">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
                                            <FileSpreadsheet size={20} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-text truncate max-w-[280px]" title={selectedFile.name}>
                                                {selectedFile.name}
                                            </p>
                                            <p className="text-[11px] text-muted font-mono">
                                                {(selectedFile.size / 1024).toFixed(1)} KB • CSV Ready for import
                                            </p>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleClear}
                                        disabled={isSubmitting}
                                        className="rounded-lg p-1.5 text-muted hover:bg-danger-light hover:text-danger transition cursor-pointer disabled:opacity-50"
                                        title="Remove file"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>

                                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-[11px] font-semibold text-emerald-700">
                                    <CheckCircle2 size={14} className="shrink-0" />
                                    <span>CSV loaded. Click &quot;Upload &amp; Import&quot; to submit to /api/v1/jobs/bulk-import.</span>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer Controls */}
                <div className="flex items-center justify-end gap-3 border-t border-border bg-neutral-light/30 px-6 py-4">
                    <button
                        type="button"
                        onClick={handleModalClose}
                        disabled={isSubmitting}
                        className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-text hover:bg-neutral-light transition cursor-pointer disabled:opacity-50"
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={isSubmitting || !selectedFile}
                        className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-primary-hover active:scale-[0.98] transition cursor-pointer disabled:opacity-50"
                    >
                        {isSubmitting ? (
                            <>
                                <Loader2 size={14} className="animate-spin" />
                                <span>Uploading &amp; Importing...</span>
                            </>
                        ) : (
                            <>
                                <UploadCloud size={14} />
                                <span>Upload &amp; Import</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    )
}
