import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    Columns3,
    Download,
    EyeOff,
    Menu,
    MoreVertical,
    RotateCcw,
    Search,
    X,
} from 'lucide-react'

/* ------------------------------------------------------------------ */
/* Types & Interfaces                                                 */
/* ------------------------------------------------------------------ */

export type FilterType = 'text' | 'select' | 'number'

export interface ColumnDef<T> {
    id: string
    header: string
    accessorKey?: keyof T
    accessorFn?: (row: T) => any
    exportFn?: (row: T) => string | number | null | undefined
    filterFn?: (row: T, filterValue: string) => boolean
    cell?: (info: { row: T; value: any; isExpanded: boolean; toggleExpand: () => void }) => React.ReactNode
    enableSorting?: boolean
    enableFiltering?: boolean
    enableHiding?: boolean
    enableResizing?: boolean
    enableExport?: boolean
    filterType?: FilterType
    filterOptions?: { label: string; value: string }[]
    align?: 'left' | 'center' | 'right'
    width?: string | number
    minWidth?: number
}

export type TableDensity = 'compact' | 'standard' | 'comfortable'

export interface MuiReactTableProps<T> {
    data: T[]
    columns: ColumnDef<T>[]
    renderSubRow?: (row: T) => React.ReactNode
    getRowCanExpand?: (row: T) => boolean
    getRowId?: (row: T, index: number) => string | number
    title?: React.ReactNode
    subtitle?: string
    topToolbarSlot?: React.ReactNode
    actions?: React.ReactNode
    initialSortColumn?: string
    initialSortDirection?: 'asc' | 'desc'
    pageSizeOptions?: number[]
    initialPageSize?: number
    enableGlobalFilter?: boolean
    enableColumnFilters?: boolean
    enablePagination?: boolean
    enableColumnVisibility?: boolean
    enableDensityToggle?: boolean
    enableColumnResizing?: boolean
    enableExport?: boolean
    exportFileName?: string
    initialDensity?: TableDensity
    emptyMessage?: string
    emptySubMessage?: string
    onRowClick?: (row: T) => void
    expandedRowId?: string | number | null
    onExpandedRowChange?: (id: string | number | null) => void
}

function escapeXml(value: unknown): string {
    const raw =
        value === null || value === undefined
            ? ''
            : Array.isArray(value)
              ? value.join(', ')
              : typeof value === 'object'
                ? JSON.stringify(value)
                : String(value)

    return raw
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;')
}

function buildExcelXml(
    sheetTitle: string,
    headers: string[],
    rows: Array<Array<string | number | null | undefined>>,
): string {
    const safeSheetName =
        sheetTitle
            .replace(/[\\/?*[\]:]/g, ' ')
            .trim()
            .slice(0, 31) || 'Records'

    const headerCells = headers
        .map(
            (h) =>
                `<Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`,
        )
        .join('')

    const dataRows = rows
        .map((row) => {
            const cells = row
                .map((val) => {
                    if (typeof val === 'number' && Number.isFinite(val)) {
                        return `<Cell><Data ss:Type="Number">${val}</Data></Cell>`
                    }
                    return `<Cell><Data ss:Type="String">${escapeXml(val)}</Data></Cell>`
                })
                .join('')
            return `<Row>${cells}</Row>`
        })
        .join('\n')

    return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Color="#1E293B"/>
  </Style>
  <Style ss:ID="HeaderStyle">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#133D6B"/>
   <Interior ss:Color="#DBE5F2" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="${escapeXml(safeSheetName)}">
  <Table>
   <Row ss:Height="24">${headerCells}</Row>
   ${dataRows}
  </Table>
 </Worksheet>
</Workbook>`
}

/* ------------------------------------------------------------------ */
/* Component: MuiReactTable                                           */
/* ------------------------------------------------------------------ */

export default function MuiReactTable<T>({
    data,
    columns,
    renderSubRow,
    getRowCanExpand,
    getRowId = (_, i) => i,
    title,
    subtitle,
    topToolbarSlot,
    actions,
    initialSortColumn,
    initialSortDirection,
    pageSizeOptions = [5, 10, 15],
    initialPageSize = 10,
    enableColumnFilters = true,
    enablePagination = true,
    enableColumnVisibility = true,
    enableDensityToggle = true,
    enableColumnResizing = true,
    enableExport = true,
    exportFileName,
    initialDensity = 'standard',
    emptyMessage = 'No matching records found',
    emptySubMessage = 'Try clearing your search or adjusting filters to view results.',
    onRowClick,
    expandedRowId: controlledExpandedId,
    onExpandedRowChange,
}: MuiReactTableProps<T>) {
    // 1. Density State
    const [density, setDensity] = useState<TableDensity>(initialDensity)
    const [isDensityMenuOpen, setIsDensityMenuOpen] = useState(false)

    // 2. Column Visibility State
    const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(() => {
        const initial: Record<string, boolean> = {}
        columns.forEach((col) => {
            initial[col.id] = true
        })
        return initial
    })
    const [isColVisibilityOpen, setIsColVisibilityOpen] = useState(false)
    const [colSearchQuery, setColSearchQuery] = useState('')

    // 3. Sorting State
    const [sortColumn, setSortColumn] = useState<string | null>(initialSortColumn ?? null)
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc' | null>(initialSortDirection ?? null)

    // 4. Per-Column Search State (Always visible directly below headers)
    const [columnFilters, setColumnFilters] = useState<Record<string, string>>({})

    // 5. Column Options Menu State (⋮)
    const [activeMenuColId, setActiveMenuColId] = useState<string | null>(null)

    // 6. Column Resizing State
    const [columnWidths, setColumnWidths] = useState<Record<string, number>>({})
    const resizingColRef = useRef<{ id: string; startX: number; startWidth: number } | null>(null)

    // 7. Pagination State
    const [page, setPage] = useState(1)
    const [pageSize, setPageSize] = useState(initialPageSize)

    // 8. Expandable Row State
    const [internalExpandedId, setInternalExpandedId] = useState<string | number | null>(null)
    const isControlledExpand = controlledExpandedId !== undefined
    const activeExpandedId = isControlledExpand ? controlledExpandedId : internalExpandedId

    const setExpandedId = (id: string | number | null) => {
        if (isControlledExpand) {
            onExpandedRowChange?.(id)
        } else {
            setInternalExpandedId(id)
        }
    }

    // Close all open popups on outside click or escape
    const containerRef = useRef<HTMLDivElement>(null)
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsDensityMenuOpen(false)
                setIsColVisibilityOpen(false)
                setActiveMenuColId(null)
            }
        }
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsDensityMenuOpen(false)
                setIsColVisibilityOpen(false)
                setActiveMenuColId(null)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        document.addEventListener('keydown', handleKeyDown)
        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
            document.removeEventListener('keydown', handleKeyDown)
        }
    }, [])

    // Column resizing mouse event listeners
    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!resizingColRef.current) return
            const { id, startX, startWidth } = resizingColRef.current
            const delta = e.clientX - startX
            const newWidth = Math.max(60, startWidth + delta)
            setColumnWidths((prev) => ({ ...prev, [id]: newWidth }))
        }

        const handleMouseUp = () => {
            resizingColRef.current = null
            document.body.style.cursor = ''
            document.body.style.userSelect = ''
        }

        document.addEventListener('mousemove', handleMouseMove)
        document.addEventListener('mouseup', handleMouseUp)
        return () => {
            document.removeEventListener('mousemove', handleMouseMove)
            document.removeEventListener('mouseup', handleMouseUp)
        }
    }, [])

    const handleResizeStart = (colId: string, e: React.MouseEvent) => {
        e.preventDefault()
        e.stopPropagation()
        const thElement = e.currentTarget.parentElement as HTMLElement
        const currentWidth = thElement ? thElement.offsetWidth : 150
        resizingColRef.current = {
            id: colId,
            startX: e.clientX,
            startWidth: currentWidth,
        }
        document.body.style.cursor = 'col-resize'
        document.body.style.userSelect = 'none'
    }

    // Helper: get row value for a column
    const getRowValue = (row: T, col: ColumnDef<T>) => {
        if (col.accessorFn) return col.accessorFn(row)
        if (col.accessorKey) return row[col.accessorKey]
        return (row as any)[col.id]
    }

    // Auto-derived select options if filterOptions are not provided
    const derivedFilterOptions = useMemo(() => {
        const result: Record<string, { label: string; value: string }[]> = {}
        columns.forEach((col) => {
            if (col.filterType === 'select') {
                if (col.filterOptions) {
                    result[col.id] = col.filterOptions
                } else {
                    const unique = new Set<string>()
                    data.forEach((row) => {
                        const val = getRowValue(row, col)
                        if (val !== undefined && val !== null && val !== '') {
                            unique.add(String(val))
                        }
                    })
                    result[col.id] = Array.from(unique).map((u) => ({ label: u, value: u }))
                }
            }
        })
        return result
    }, [columns, data])

    // Visible columns list
    const displayedColumns = useMemo(() => {
        return columns.filter((col) => visibleColumns[col.id] !== false)
    }, [columns, visibleColumns])

    // Handle sort click on column header or menu
    const handleSort = (colId: string, direction?: 'asc' | 'desc') => {
        if (direction) {
            setSortColumn(colId)
            setSortDirection(direction)
            return
        }
        if (sortColumn === colId) {
            if (sortDirection === 'asc') setSortDirection('desc')
            else if (sortDirection === 'desc') {
                setSortColumn(null)
                setSortDirection(null)
            } else {
                setSortDirection('asc')
            }
        } else {
            setSortColumn(colId)
            setSortDirection('asc')
        }
    }

    const clearSort = () => {
        setSortColumn(null)
        setSortDirection(null)
    }

    // Reset all column searches
    const handleResetFilters = () => {
        setColumnFilters({})
        setPage(1)
    }

    const activeFilterCount = Object.values(columnFilters).filter(
        (v) => v !== '' && v !== undefined,
    ).length

    // Filter data using per-column search inputs
    const filteredData = useMemo(() => {
        return data.filter((row) => {
            for (const col of displayedColumns) {
                const filterVal = columnFilters[col.id]?.trim() ?? ''
                if (!filterVal) continue

                if (col.filterFn) {
                    if (!col.filterFn(row, filterVal)) return false
                    continue
                }

                const rowVal = getRowValue(row, col)
                if (rowVal === null || rowVal === undefined) return false

                if (col.filterType === 'select') {
                    if (String(rowVal).toLowerCase() !== filterVal.toLowerCase()) {
                        return false
                    }
                } else {
                    if (!String(rowVal).toLowerCase().includes(filterVal.toLowerCase())) {
                        return false
                    }
                }
            }

            return true
        })
    }, [data, displayedColumns, columnFilters])

    // Sort filtered data
    const sortedData = useMemo(() => {
        if (!sortColumn || !sortDirection) return filteredData

        const col = columns.find((c) => c.id === sortColumn)
        if (!col) return filteredData

        return [...filteredData].sort((a, b) => {
            const valA = getRowValue(a, col)
            const valB = getRowValue(b, col)

            if (valA === valB) return 0
            if (valA === null || valA === undefined) return 1
            if (valB === null || valB === undefined) return -1

            let comp = 0
            if (typeof valA === 'number' && typeof valB === 'number') {
                comp = valA - valB
            } else if (typeof valA === 'boolean' && typeof valB === 'boolean') {
                comp = valA === valB ? 0 : valA ? -1 : 1
            } else {
                comp = String(valA).localeCompare(String(valB), undefined, { numeric: true })
            }

            return sortDirection === 'asc' ? comp : -comp
        })
    }, [filteredData, sortColumn, sortDirection, columns])

    // Export ONLY the currently searched & filtered records (sortedData) as an Excel workbook (.xls)
    const handleDownloadExcel = () => {
        if (sortedData.length === 0) return

        const exportableCols = displayedColumns.filter(
            (col) => col.id !== 'actions' && col.id !== 'action' && col.enableExport !== false,
        )

        const headers = exportableCols.map((col) => col.header)
        const rows = sortedData.map((row) =>
            exportableCols.map((col) => {
                const val = col.exportFn ? col.exportFn(row) : getRowValue(row, col)
                return val === undefined ? '' : val
            }),
        )

        const baseName =
            exportFileName ||
            (typeof title === 'string' && title.trim()
                ? title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
                : 'filtered-records')

        const xmlWorkbook = buildExcelXml(baseName, headers, rows)
        const blob = new Blob([xmlWorkbook], {
            type: 'application/vnd.ms-excel;charset=utf-8;',
        })
        const url = URL.createObjectURL(blob)

        const dateStamp = new Date().toISOString().slice(0, 10)
        const suffix = activeFilterCount > 0 || sortedData.length !== data.length ? '-filtered' : ''

        const link = document.createElement('a')
        link.href = url
        link.download = `${baseName}${suffix}-${dateStamp}.xls`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)
    }

    // Pagination calculations
    const totalCount = sortedData.length
    const pageCount = Math.max(1, Math.ceil(totalCount / pageSize))
    const safePage = Math.min(page, pageCount)
    const paginatedData = enablePagination
        ? sortedData.slice((safePage - 1) * pageSize, safePage * pageSize)
        : sortedData

    const startIdx = totalCount === 0 ? 0 : (safePage - 1) * pageSize + 1
    const endIdx = Math.min(safePage * pageSize, totalCount)

    const hasSubRows = Boolean(renderSubRow)
    const totalColSpan = displayedColumns.length + (hasSubRows ? 1 : 0)

    // Density padding classes
    const densityClasses = {
        compact: 'py-1.5 px-4 text-xs',
        standard: 'py-2.5 px-4 text-sm',
        comfortable: 'py-3.5 px-4 text-sm',
    }[density]

    return (
        <section
            ref={containerRef}
            className="relative overflow-hidden rounded-xl border border-border/80 bg-surface shadow-xs transition-all"
        >
            {/* ------------------------------------------------------------------ */}
            {/* Top Toolbar (Tabs on Left, Excel Download + Columns + Density)     */}
            {/* ------------------------------------------------------------------ */}
            <div className="flex flex-col gap-3 border-b border-border/70 p-3 sm:flex-row sm:items-center sm:justify-between">
                {/* Left side: Title, Subtitle, or custom Slot */}
                <div className="flex flex-wrap items-center gap-2.5">
                    {title && (
                        <div>
                            <h2 className="text-base font-bold text-text sm:text-lg">{title}</h2>
                            {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
                        </div>
                    )}
                    {topToolbarSlot}
                </div>

                {/* Right side: Filtered Excel Download Button, Columns, Density, Reset */}
                <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-auto">
                    {enableExport && (
                        <button
                            type="button"
                            onClick={handleDownloadExcel}
                            disabled={sortedData.length === 0}
                            title={
                                sortedData.length === 0
                                    ? 'No matching records to download'
                                    : `Download ${sortedData.length} filtered record${sortedData.length === 1 ? '' : 's'} as Excel`
                            }
                            aria-label="Download filtered Excel"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary-light/70 px-3 py-1.5 text-xs font-bold text-primary shadow-2xs transition hover:bg-primary hover:text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                        >
                            <Download size={14} strokeWidth={2.4} />
                            <span>Download</span>
                            <span className="rounded-md bg-white/85 px-1.5 py-0.2 text-[10px] font-extrabold text-primary tabular-nums">
                                {sortedData.length}
                            </span>
                        </button>
                    )}

                    {/* Columns Visibility Icon */}
                    {enableColumnVisibility && (
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsColVisibilityOpen((prev) => !prev)
                                    setIsDensityMenuOpen(false)
                                    setActiveMenuColId(null)
                                }}
                                className={`rounded-lg p-2 transition cursor-pointer ${
                                    isColVisibilityOpen
                                        ? 'bg-neutral-light text-text'
                                        : 'text-muted hover:bg-neutral-light hover:text-text'
                                }`}
                                title="Show / Hide columns"
                                aria-label="Show / Hide columns"
                            >
                                <Columns3 size={16} />
                            </button>

                            {isColVisibilityOpen && (
                                <div className="absolute right-0 top-full z-40 mt-1.5 w-64 rounded-xl border border-border bg-surface p-2.5 shadow-lg animate-in fade-in zoom-in-95">
                                    <div className="flex items-center justify-between border-b border-border/70 pb-2">
                                        <span className="text-xs font-bold text-text">Columns</span>
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const allVisible: Record<string, boolean> = {}
                                                    columns.forEach((c) => (allVisible[c.id] = true))
                                                    setVisibleColumns(allVisible)
                                                }}
                                                className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                                            >
                                                Show all
                                            </button>
                                            <span className="text-muted/40">·</span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const hideAll: Record<string, boolean> = {}
                                                    columns.forEach((c, idx) => (hideAll[c.id] = idx === 0))
                                                    setVisibleColumns(hideAll)
                                                }}
                                                className="text-[11px] font-medium text-muted hover:text-text cursor-pointer"
                                            >
                                                Hide all
                                            </button>
                                        </div>
                                    </div>

                                    {columns.length > 5 && (
                                        <div className="mt-2">
                                            <input
                                                type="text"
                                                value={colSearchQuery}
                                                onChange={(e) => setColSearchQuery(e.target.value)}
                                                placeholder="Find column..."
                                                className="w-full rounded-md border border-border bg-neutral-light/50 px-2.5 py-1 text-xs text-text outline-none focus:border-primary"
                                            />
                                        </div>
                                    )}

                                    <div className="mt-2 max-h-56 overflow-y-auto space-y-1">
                                        {columns
                                            .filter((c) =>
                                                colSearchQuery
                                                    ? c.header.toLowerCase().includes(colSearchQuery.toLowerCase())
                                                    : true,
                                            )
                                            .map((col) => {
                                                const isVisible = visibleColumns[col.id] !== false
                                                const visibleCount = Object.values(visibleColumns).filter(Boolean).length
                                                const isOnlyVisible = isVisible && visibleCount <= 1

                                                return (
                                                    <label
                                                        key={col.id}
                                                        className={`flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-xs transition hover:bg-neutral-light ${
                                                            isOnlyVisible ? 'cursor-not-allowed opacity-50' : ''
                                                        }`}
                                                    >
                                                        <span className="truncate text-text font-medium">
                                                            {col.header}
                                                        </span>
                                                        <input
                                                            type="checkbox"
                                                            checked={isVisible}
                                                            disabled={isOnlyVisible}
                                                            onChange={(e) => {
                                                                if (isOnlyVisible && !e.target.checked) return
                                                                setVisibleColumns((prev) => ({
                                                                    ...prev,
                                                                    [col.id]: e.target.checked,
                                                                }))
                                                            }}
                                                            className="h-3.5 w-3.5 rounded border-border text-primary focus:ring-primary/20"
                                                        />
                                                    </label>
                                                )
                                            })}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Density Toggle Icon */}
                    {enableDensityToggle && (
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsDensityMenuOpen((prev) => !prev)
                                    setIsColVisibilityOpen(false)
                                    setActiveMenuColId(null)
                                }}
                                className={`rounded-lg p-2 transition cursor-pointer ${
                                    isDensityMenuOpen
                                        ? 'bg-neutral-light text-text'
                                        : 'text-muted hover:bg-neutral-light hover:text-text'
                                }`}
                                title="Toggle table density"
                                aria-label="Toggle table density"
                            >
                                <Menu size={16} />
                            </button>

                            {isDensityMenuOpen && (
                                <div className="absolute right-0 top-full z-40 mt-1.5 w-36 rounded-xl border border-border bg-surface p-1.5 shadow-lg animate-in fade-in zoom-in-95">
                                    {(['compact', 'standard', 'comfortable'] as TableDensity[]).map((d) => (
                                        <button
                                            key={d}
                                            type="button"
                                            onClick={() => {
                                                setDensity(d)
                                                setIsDensityMenuOpen(false)
                                            }}
                                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium capitalize transition cursor-pointer ${
                                                density === d
                                                    ? 'bg-primary-light font-bold text-primary'
                                                    : 'text-text hover:bg-neutral-light'
                                            }`}
                                        >
                                            <span>{d}</span>
                                            {density === d && <Check size={13} className="text-primary font-bold" />}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Reset All Searches & Sorting Button */}
                    {(activeFilterCount > 0 || sortColumn) && (
                        <button
                            type="button"
                            onClick={() => {
                                handleResetFilters()
                                clearSort()
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-surface px-2.5 py-1.5 text-xs font-medium text-muted hover:text-text hover:bg-neutral-light transition cursor-pointer"
                            title="Reset all sorting and column searches"
                        >
                            <RotateCcw size={12} />
                            <span>Reset</span>
                        </button>
                    )}

                    {/* Consumer Actions */}
                    {actions}
                </div>
            </div>

            {/* ------------------------------------------------------------------ */}
            {/* Table Area: Single-Row Header [Title + Sort + ⋮] + Search Inputs   */}
            {/* ------------------------------------------------------------------ */}
            <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                    <thead>
                        {/* Main Header Row: Title + Sort Icon + Three-Dot Menu all inline */}
                        <tr className="bg-[#dbe5f2] text-[#133d6b] border-b border-[#c4d4e6] select-none">
                            {hasSubRows && (
                                <th
                                    scope="col"
                                    className="w-10 border-r border-[#c2d3e4] px-2 py-2.5 text-center text-xs font-bold"
                                />
                            )}
                            {displayedColumns.map((col, colIdx) => {
                                const isActionCol = col.id === 'actions' || col.id === 'action'
                                const canSort = col.enableSorting !== undefined ? col.enableSorting : !isActionCol
                                const isRightEdgeCol = colIdx >= displayedColumns.length - 2

                                const isSorted = sortColumn === col.id
                                const currentFilter = columnFilters[col.id] || ''
                                const isFiltered = currentFilter !== ''

                                const customWidth = columnWidths[col.id] || col.width
                                const alignClass =
                                    col.align === 'right'
                                        ? 'text-right'
                                        : col.align === 'center'
                                          ? 'text-center'
                                          : 'text-left'

                                return (
                                    <th
                                        key={col.id}
                                        scope="col"
                                        style={{
                                            width: typeof customWidth === 'number' ? `${customWidth}px` : customWidth,
                                            minWidth: col.minWidth ? `${col.minWidth}px` : undefined,
                                        }}
                                        className={`relative border-r border-[#c2d3e4] last:border-r-0 px-4 py-2.5 text-xs font-bold transition-colors ${alignClass}`}
                                    >
                                        <div
                                            className={`flex items-center gap-1.5 ${
                                                col.align === 'right'
                                                    ? 'justify-end'
                                                    : col.align === 'center'
                                                      ? 'justify-center'
                                                      : 'justify-between'
                                            }`}
                                        >
                                            {/* Left: Column Title + Sort Icon directly beside it */}
                                            <div className="flex min-w-0 items-center gap-1">
                                                <span
                                                    onClick={() => canSort && handleSort(col.id)}
                                                    className={`truncate font-semibold text-[#133d6b] ${
                                                        canSort ? 'cursor-pointer hover:text-[#0b2746]' : ''
                                                    }`}
                                                    title={col.header}
                                                >
                                                    {col.header}
                                                </span>

                                                {canSort && (
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            handleSort(col.id)
                                                        }}
                                                        className={`shrink-0 rounded p-0.5 transition hover:bg-[#c9dbe9] cursor-pointer ${
                                                            isSorted
                                                                ? 'text-primary font-bold bg-[#c9dbe9]/70'
                                                                : 'text-[#55718f] hover:text-[#133d6b]'
                                                        }`}
                                                        title={`Sort by ${col.header} (${
                                                            isSorted
                                                                ? sortDirection === 'asc'
                                                                    ? 'Ascending'
                                                                    : 'Descending'
                                                                : 'None'
                                                        })`}
                                                        aria-label={`Sort by ${col.header}`}
                                                    >
                                                        {isSorted ? (
                                                            sortDirection === 'asc' ? (
                                                                <ArrowUp size={13} className="text-primary font-bold" />
                                                            ) : (
                                                                <ArrowDown size={13} className="text-primary font-bold" />
                                                            )
                                                        ) : (
                                                            <ArrowUpDown size={13} />
                                                        )}
                                                    </button>
                                                )}
                                            </div>

                                            {/* Right: Three-Dot Column Options Menu (⋮) */}
                                            {!isActionCol && (
                                                <div className="relative shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            setActiveMenuColId(
                                                                activeMenuColId === col.id ? null : col.id,
                                                            )
                                                        }}
                                                        className={`rounded p-0.5 transition hover:bg-[#c9dbe9] cursor-pointer ${
                                                            activeMenuColId === col.id
                                                                ? 'text-[#133d6b] bg-[#c9dbe9]'
                                                                : 'text-[#55718f] hover:text-[#133d6b]'
                                                        }`}
                                                        title="Column options"
                                                        aria-label="Column options"
                                                    >
                                                        <MoreVertical size={13} />
                                                    </button>

                                                    {activeMenuColId === col.id && (
                                                        <div
                                                            onClick={(e) => e.stopPropagation()}
                                                            className={`absolute ${
                                                                isRightEdgeCol ? 'right-0' : 'left-0'
                                                            } top-full z-50 mt-1 w-44 rounded-xl border border-border bg-surface p-1.5 shadow-xl animate-in fade-in zoom-in-95 text-left font-normal`}
                                                        >
                                                            {canSort && (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            handleSort(col.id, 'asc')
                                                                            setActiveMenuColId(null)
                                                                        }}
                                                                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-text transition hover:bg-neutral-light cursor-pointer"
                                                                    >
                                                                        <ArrowUp size={13} className="text-muted" />
                                                                        <span>Sort ascending</span>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            handleSort(col.id, 'desc')
                                                                            setActiveMenuColId(null)
                                                                        }}
                                                                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-text transition hover:bg-neutral-light cursor-pointer"
                                                                    >
                                                                        <ArrowDown size={13} className="text-muted" />
                                                                        <span>Sort descending</span>
                                                                    </button>
                                                                    {isSorted && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                clearSort()
                                                                                setActiveMenuColId(null)
                                                                            }}
                                                                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-muted transition hover:bg-neutral-light hover:text-text cursor-pointer"
                                                                        >
                                                                            <RotateCcw size={13} />
                                                                            <span>Clear sort</span>
                                                                        </button>
                                                                    )}
                                                                    <div className="my-1 border-t border-border/70" />
                                                                </>
                                                            )}

                                                            {enableColumnVisibility && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setVisibleColumns((prev) => ({
                                                                            ...prev,
                                                                            [col.id]: false,
                                                                        }))
                                                                        setActiveMenuColId(null)
                                                                    }}
                                                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-text transition hover:bg-neutral-light cursor-pointer"
                                                                >
                                                                    <EyeOff size={13} className="text-muted" />
                                                                    <span>Hide column</span>
                                                                </button>
                                                            )}

                                                            {isFiltered && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setColumnFilters((prev) => ({
                                                                            ...prev,
                                                                            [col.id]: '',
                                                                        }))
                                                                        setActiveMenuColId(null)
                                                                    }}
                                                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-danger transition hover:bg-danger-light cursor-pointer"
                                                                >
                                                                    <X size={13} />
                                                                    <span>Clear search</span>
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        {/* Column Resizing Handle */}
                                        {enableColumnResizing && col.enableResizing !== false && (
                                            <div
                                                onMouseDown={(e) => handleResizeStart(col.id, e)}
                                                className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-primary/50 transition-colors"
                                                title="Drag to resize column"
                                            />
                                        )}
                                    </th>
                                )
                            })}
                        </tr>

                        {/* Per-Column Search Inputs Row (Always visible directly below headers) */}
                        {enableColumnFilters && (
                            <tr className="border-b border-[#c4d4e6] bg-[#edf3f8] text-xs">
                                {hasSubRows && <td className="border-r border-[#c4d4e6] px-2 py-2 text-center" />}
                                {displayedColumns.map((col) => {
                                    const isActionCol = col.id === 'actions' || col.id === 'action'
                                    const canFilter =
                                        col.enableFiltering !== undefined ? col.enableFiltering : !isActionCol
                                    const filterVal = columnFilters[col.id] || ''

                                    return (
                                        <td
                                            key={`filter-${col.id}`}
                                            className="border-r border-[#c4d4e6] last:border-r-0 px-3 py-1.5"
                                        >
                                            {canFilter ? (
                                                col.filterType === 'select' ? (
                                                    <select
                                                        value={filterVal}
                                                        onChange={(e) => {
                                                            setColumnFilters((prev) => ({
                                                                ...prev,
                                                                [col.id]: e.target.value,
                                                            }))
                                                            setPage(1)
                                                        }}
                                                        aria-label={`Search ${col.header}`}
                                                        className="w-full rounded-md border border-border bg-surface px-2 py-1 text-xs font-medium text-text outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 cursor-pointer"
                                                    >
                                                        <option value="">All</option>
                                                        {(derivedFilterOptions[col.id] || []).map((opt) => (
                                                            <option key={opt.value} value={opt.value}>
                                                                {opt.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    <div className="relative flex items-center">
                                                        <Search
                                                            size={11}
                                                            className="pointer-events-none absolute left-2 text-muted/70"
                                                        />
                                                        <input
                                                            type="text"
                                                            value={filterVal}
                                                            onChange={(e) => {
                                                                setColumnFilters((prev) => ({
                                                                    ...prev,
                                                                    [col.id]: e.target.value,
                                                                }))
                                                                setPage(1)
                                                            }}
                                                            placeholder={`Search ${col.header}...`}
                                                            aria-label={`Search ${col.header}`}
                                                            className="w-full rounded-md border border-border bg-surface py-1 pl-6 pr-6 text-xs text-text placeholder:text-muted/65 outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
                                                        />
                                                        {filterVal && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setColumnFilters((prev) => ({
                                                                        ...prev,
                                                                        [col.id]: '',
                                                                    }))
                                                                    setPage(1)
                                                                }}
                                                                className="absolute right-1.5 text-muted hover:text-text cursor-pointer"
                                                                title="Clear search"
                                                            >
                                                                <X size={11} />
                                                            </button>
                                                        )}
                                                    </div>
                                                )
                                            ) : (
                                                <div className="h-6" />
                                            )}
                                        </td>
                                    )
                                })}
                            </tr>
                        )}
                    </thead>

                    {/* Table Body */}
                    <tbody className="divide-y divide-border/60">
                        {paginatedData.map((row, idx) => {
                            const rowId = getRowId(row, idx)
                            const isExpanded = activeExpandedId === rowId
                            const canExpand = hasSubRows && (getRowCanExpand ? getRowCanExpand(row) : true)

                            const toggleExpand = () => {
                                setExpandedId(isExpanded ? null : rowId)
                            }

                            return (
                                <React.Fragment key={String(rowId)}>
                                    <tr
                                        onClick={() => onRowClick?.(row)}
                                        className={`transition-colors hover:bg-surface-hover ${
                                            onRowClick ? 'cursor-pointer' : ''
                                        } ${isExpanded ? 'bg-surface-hover/70' : ''}`}
                                    >
                                        {hasSubRows && (
                                            <td className="w-10 px-2 text-center border-r border-border/40">
                                                {canExpand ? (
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            toggleExpand()
                                                        }}
                                                        aria-label={isExpanded ? 'Collapse row' : 'Expand row'}
                                                        className="rounded-md p-1 text-muted transition hover:bg-neutral-light hover:text-text cursor-pointer"
                                                    >
                                                        {isExpanded ? (
                                                            <ChevronDown size={15} />
                                                        ) : (
                                                            <ChevronRight size={15} />
                                                        )}
                                                    </button>
                                                ) : null}
                                            </td>
                                        )}

                                        {displayedColumns.map((col) => {
                                            const val = getRowValue(row, col)
                                            const alignClass =
                                                col.align === 'right'
                                                    ? 'text-right'
                                                    : col.align === 'center'
                                                      ? 'text-center'
                                                      : 'text-left'

                                            return (
                                                <td
                                                    key={col.id}
                                                    className={`${densityClasses} ${alignClass} border-r border-border/30 last:border-r-0`}
                                                >
                                                    {col.cell
                                                        ? col.cell({ row, value: val, isExpanded, toggleExpand })
                                                        : val ?? '—'}
                                                </td>
                                            )
                                        })}
                                    </tr>

                                    {hasSubRows && isExpanded && (
                                        <tr className="border-b border-border/80 bg-neutral-light/25">
                                            <td colSpan={totalColSpan} className="p-0">
                                                {renderSubRow?.(row)}
                                            </td>
                                        </tr>
                                    )}
                                </React.Fragment>
                            )
                        })}

                        {/* Empty State */}
                        {paginatedData.length === 0 && (
                            <tr>
                                <td colSpan={totalColSpan} className="px-4 py-12 text-center">
                                    <div className="mx-auto flex max-w-sm flex-col items-center">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-light text-muted">
                                            <Search size={20} />
                                        </div>
                                        <p className="mt-3 text-sm font-bold text-text">{emptyMessage}</p>
                                        <p className="mt-1 text-xs text-muted">{emptySubMessage}</p>
                                        {(activeFilterCount > 0 || sortColumn) && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    handleResetFilters()
                                                    clearSort()
                                                }}
                                                className="mt-3.5 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover cursor-pointer"
                                            >
                                                <RotateCcw size={12} />
                                                <span>Reset all searches</span>
                                            </button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* ------------------------------------------------------------------ */}
            {/* Pagination Footer                                                  */}
            {/* ------------------------------------------------------------------ */}
            {enablePagination && (
                <div className="flex flex-col gap-3 border-t border-border/70 px-4 py-3 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="tabular-nums">
                            {totalCount === 0
                                ? '0 records'
                                : `Showing ${startIdx}–${endIdx} of ${totalCount}`}
                        </span>

                        <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-muted">Rows per page:</span>
                            <select
                                value={pageSize}
                                onChange={(e) => {
                                    setPageSize(Number(e.target.value))
                                    setPage(1)
                                }}
                                aria-label="Rows per page"
                                className="rounded-md border border-border bg-surface px-2 py-1 text-xs font-semibold text-text outline-none focus:border-primary cursor-pointer"
                            >
                                {pageSizeOptions.map((sz) => (
                                    <option key={sz} value={sz}>
                                        {sz}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            disabled={safePage <= 1}
                            onClick={() => setPage(1)}
                            aria-label="First page"
                            title="First page"
                            className="rounded-lg border border-border p-1.5 text-text transition hover:bg-neutral-light disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent cursor-pointer"
                        >
                            <ChevronsLeft size={14} />
                        </button>
                        <button
                            type="button"
                            disabled={safePage <= 1}
                            onClick={() => setPage(safePage - 1)}
                            aria-label="Previous page"
                            title="Previous page"
                            className="rounded-lg border border-border p-1.5 text-text transition hover:bg-neutral-light disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent cursor-pointer"
                        >
                            <ChevronLeft size={14} />
                        </button>

                        <span className="px-2 font-semibold tabular-nums text-text">
                            Page {safePage} of {pageCount}
                        </span>

                        <button
                            type="button"
                            disabled={safePage >= pageCount}
                            onClick={() => setPage(safePage + 1)}
                            aria-label="Next page"
                            title="Next page"
                            className="rounded-lg border border-border p-1.5 text-text transition hover:bg-neutral-light disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent cursor-pointer"
                        >
                            <ChevronRight size={14} />
                        </button>
                        <button
                            type="button"
                            disabled={safePage >= pageCount}
                            onClick={() => setPage(pageCount)}
                            aria-label="Last page"
                            title="Last page"
                            className="rounded-lg border border-border p-1.5 text-text transition hover:bg-neutral-light disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent cursor-pointer"
                        >
                            <ChevronsRight size={14} />
                        </button>
                    </div>
                </div>
            )}
        </section>
    )
}