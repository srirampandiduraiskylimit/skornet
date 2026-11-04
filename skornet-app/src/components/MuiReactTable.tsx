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
    Equal,
    EyeOff,
    Filter,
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

export type FilterOperator =
    | 'contains'
    | 'equals'
    | 'startsWith'
    | 'endsWith'
    | 'gt'
    | 'lt'
    | 'ne'
    | 'empty'
    | 'notEmpty'

export interface ColumnDef<T> {
    id: string
    header: string
    accessorKey?: keyof T
    accessorFn?: (row: T) => any
    filterFn?: (row: T, filterValue: string) => boolean
    cell?: (info: { row: T; value: any; isExpanded: boolean; toggleExpand: () => void }) => React.ReactNode
    enableSorting?: boolean
    enableFiltering?: boolean
    enableHiding?: boolean
    enableResizing?: boolean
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
    initialDensity?: TableDensity
    emptyMessage?: string
    emptySubMessage?: string
    onRowClick?: (row: T) => void
    expandedRowId?: string | number | null
    onExpandedRowChange?: (id: string | number | null) => void
}

const FILTER_OPERATORS: { id: FilterOperator; label: string; symbol: string }[] = [
    { id: 'contains', label: 'Contains', symbol: '~' },
    { id: 'equals', label: 'Equals', symbol: '=' },
    { id: 'startsWith', label: 'Starts with', symbol: 'a..' },
    { id: 'endsWith', label: 'Ends with', symbol: '..a' },
    { id: 'ne', label: 'Not equal', symbol: '≠' },
    { id: 'gt', label: 'Greater than', symbol: '>' },
    { id: 'lt', label: 'Less than', symbol: '<' },
    { id: 'empty', label: 'Is empty', symbol: '∅' },
    { id: 'notEmpty', label: 'Is not empty', symbol: '!' },
]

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
    pageSizeOptions = [5, 10, 20, 50],
    initialPageSize = 10,
    enableGlobalFilter = true,
    enableColumnFilters = true,
    enablePagination = true,
    enableColumnVisibility = true,
    enableDensityToggle = true,
    enableColumnResizing = true,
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

    // 4. Global Search State
    const [globalFilter, setGlobalFilter] = useState('')
    const [isSearchOpen, setIsSearchOpen] = useState(false)
    const searchInputRef = useRef<HTMLInputElement>(null)

    // 5. Column Filter State & Operators
    const [columnFilters, setColumnFilters] = useState<Record<string, string>>({})
    const [columnOperators, setColumnOperators] = useState<Record<string, FilterOperator>>(() => {
        const ops: Record<string, FilterOperator> = {}
        columns.forEach((c) => {
            ops[c.id] = 'contains'
        })
        return ops
    })
    const [showColumnFilters, setShowColumnFilters] = useState(false)
    const [activeFilterPopupColId, setActiveFilterPopupColId] = useState<string | null>(null)

    // 6. Column Options Menu State (⋮)
    const [activeMenuColId, setActiveMenuColId] = useState<string | null>(null)

    // 7. Column Resizing State
    const [columnWidths, setColumnWidths] = useState<Record<string, number>>({})
    const resizingColRef = useRef<{ id: string; startX: number; startWidth: number } | null>(null)

    // 8. Pagination State
    const [page, setPage] = useState(1)
    const [pageSize, setPageSize] = useState(initialPageSize)

    // 9. Expandable Row State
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
                setActiveFilterPopupColId(null)
            }
        }
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsDensityMenuOpen(false)
                setIsColVisibilityOpen(false)
                setActiveMenuColId(null)
                setActiveFilterPopupColId(null)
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
        const thElement = (e.currentTarget.parentElement as HTMLElement)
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

    // Reset all filters
    const handleResetFilters = () => {
        setGlobalFilter('')
        setColumnFilters({})
        setPage(1)
    }

    const activeFilterCount = Object.values(columnFilters).filter((v) => v !== '' && v !== undefined).length

    // Evaluate single column filter with operator
    const evaluateFilter = (rowVal: any, filterVal: string, op: FilterOperator = 'contains'): boolean => {
        if (op === 'empty') {
            return rowVal === null || rowVal === undefined || String(rowVal).trim() === ''
        }
        if (op === 'notEmpty') {
            return rowVal !== null && rowVal !== undefined && String(rowVal).trim() !== ''
        }
        if (!filterVal && filterVal !== '0') return true
        if (rowVal === null || rowVal === undefined) return false

        const sRow = String(rowVal).toLowerCase()
        const sFilter = filterVal.toLowerCase()

        switch (op) {
            case 'equals':
                return sRow === sFilter
            case 'startsWith':
                return sRow.startsWith(sFilter)
            case 'endsWith':
                return sRow.endsWith(sFilter)
            case 'ne':
                return sRow !== sFilter
            case 'gt': {
                const nRow = Number(rowVal)
                const nFilter = Number(filterVal)
                if (!isNaN(nRow) && !isNaN(nFilter)) return nRow > nFilter
                return sRow > sFilter
            }
            case 'lt': {
                const nRow = Number(rowVal)
                const nFilter = Number(filterVal)
                if (!isNaN(nRow) && !isNaN(nFilter)) return nRow < nFilter
                return sRow < sFilter
            }
            case 'contains':
            default:
                return sRow.includes(sFilter)
        }
    }

    // Filter data
    const filteredData = useMemo(() => {
        return data.filter((row) => {
            // Global Filter across visible columns
            if (globalFilter.trim()) {
                const q = globalFilter.trim().toLowerCase()
                const matchesGlobal = displayedColumns.some((col) => {
                    const val = getRowValue(row, col)
                    if (val === null || val === undefined) return false
                    return String(val).toLowerCase().includes(q)
                })
                if (!matchesGlobal) return false
            }

            // Column Filters
            for (const col of displayedColumns) {
                const op = columnOperators[col.id] || 'contains'
                const filterVal = columnFilters[col.id]?.trim() ?? ''

                if (!filterVal && op !== 'empty' && op !== 'notEmpty') {
                    continue
                }

                if (col.filterFn) {
                    if (!col.filterFn(row, filterVal)) return false
                    continue
                }

                const rowVal = getRowValue(row, col)

                if (col.filterType === 'select') {
                    if (filterVal && String(rowVal).toLowerCase() !== filterVal.toLowerCase()) {
                        return false
                    }
                } else {
                    if (!evaluateFilter(rowVal, filterVal, op)) {
                        return false
                    }
                }
            }

            return true
        })
    }, [data, displayedColumns, globalFilter, columnFilters, columnOperators])

    // Sort data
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
        compact: 'py-1.5 px-3 text-xs',
        standard: 'py-2.5 px-4 text-sm',
        comfortable: 'py-3.5 px-4 text-sm',
    }[density]

    return (
        <section
            ref={containerRef}
            className="relative overflow-hidden rounded-xl border border-border/80 bg-surface shadow-xs transition-all"
        >
            {/* ------------------------------------------------------------------ */}
            {/* Top Toolbar (Exact MRT Layout)                                     */}
            {/* ------------------------------------------------------------------ */}
            <div className="flex flex-col gap-3 border-b border-border/70 p-3 sm:flex-row sm:items-center sm:justify-between">
                {/* Left side: Title, Subtitle, or custom Slot (Tabs, Owner selector, etc.) */}
                <div className="flex flex-wrap items-center gap-2.5">
                    {title && (
                        <div>
                            <h2 className="text-base font-bold text-text sm:text-lg">{title}</h2>
                            {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
                        </div>
                    )}
                    {topToolbarSlot}
                </div>

                {/* Right side: Global Search, Filters, Columns, Density, Custom Actions */}
                <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-auto">
                    {/* Expandable / Open Search Box */}
                    {enableGlobalFilter && (
                        <div className="relative flex items-center">
                            {isSearchOpen ? (
                                <div className="relative flex items-center transition-all animate-in fade-in zoom-in-95 duration-150">
                                    <Search
                                        size={14}
                                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                                    />
                                    <input
                                        ref={searchInputRef}
                                        type="text"
                                        autoFocus
                                        value={globalFilter}
                                        onChange={(e) => {
                                            setGlobalFilter(e.target.value)
                                            setPage(1)
                                        }}
                                        placeholder="Search all columns..."
                                        aria-label="Search all columns"
                                        className="w-48 sm:w-60 rounded-lg border border-border bg-surface py-1.5 pl-8 pr-7 text-xs text-text placeholder:text-muted/70 outline-none transition focus:border-primary focus:ring-1 focus:ring-primary/20"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (globalFilter) {
                                                setGlobalFilter('')
                                                setPage(1)
                                            } else {
                                                setIsSearchOpen(false)
                                            }
                                        }}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted hover:text-text"
                                        title={globalFilter ? 'Clear search' : 'Close search'}
                                        aria-label="Clear or close search"
                                    >
                                        <X size={13} />
                                    </button>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsSearchOpen(true)
                                        setTimeout(() => searchInputRef.current?.focus(), 50)
                                    }}
                                    className={`relative rounded-lg p-2 transition ${
                                        globalFilter
                                            ? 'bg-primary-light text-primary ring-1 ring-primary/30'
                                            : 'text-muted hover:bg-neutral-light hover:text-text'
                                    }`}
                                    title="Search"
                                    aria-label="Toggle search"
                                >
                                    <Search size={16} />
                                    {globalFilter && (
                                        <span className="absolute -right-0.5 -top-0.5 flex h-2 w-2 rounded-full bg-primary" />
                                    )}
                                </button>
                            )}
                        </div>
                    )}

                    {/* Filter Funnel Toggle Icon (Screenshot Icon #2) */}
                    {enableColumnFilters && (
                        <button
                            type="button"
                            onClick={() => setShowColumnFilters((prev) => !prev)}
                            className={`relative rounded-lg p-2 transition ${
                                showColumnFilters || activeFilterCount > 0
                                    ? 'bg-primary-light text-primary ring-1 ring-primary/30'
                                    : 'text-muted hover:bg-neutral-light hover:text-text'
                            }`}
                            title="Toggle column filters"
                            aria-label="Toggle column filters"
                        >
                            <Filter size={16} />
                            {activeFilterCount > 0 && (
                                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-white shadow-xs">
                                    {activeFilterCount}
                                </span>
                            )}
                        </button>
                    )}

                    {/* Columns Visibility Icon (Screenshot Icon #3: Columns3) */}
                    {enableColumnVisibility && (
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsColVisibilityOpen((prev) => !prev)
                                    setIsDensityMenuOpen(false)
                                    setActiveMenuColId(null)
                                    setActiveFilterPopupColId(null)
                                }}
                                className={`rounded-lg p-2 transition ${
                                    isColVisibilityOpen
                                        ? 'bg-neutral-light text-text'
                                        : 'text-muted hover:bg-neutral-light hover:text-text'
                                }`}
                                title="Show / Hide columns"
                                aria-label="Show / Hide columns"
                            >
                                <Columns3 size={16} />
                            </button>

                            {/* Column Visibility Dropdown */}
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
                                                className="text-[11px] font-medium text-primary hover:underline"
                                            >
                                                Show all
                                            </button>
                                            <span className="text-muted/40">·</span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    // Keep at least the first column
                                                    const hideAll: Record<string, boolean> = {}
                                                    columns.forEach((c, idx) => (hideAll[c.id] = idx === 0))
                                                    setVisibleColumns(hideAll)
                                                }}
                                                className="text-[11px] font-medium text-muted hover:text-text"
                                            >
                                                Hide all
                                            </button>
                                        </div>
                                    </div>

                                    {/* Column Search */}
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

                                    {/* Columns List */}
                                    <div className="mt-2 max-h-56 overflow-y-auto space-y-1">
                                        {columns
                                            .filter((c) =>
                                                colSearchQuery
                                                    ? c.header.toLowerCase().includes(colSearchQuery.toLowerCase())
                                                    : true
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

                    {/* Density Toggle Icon (Screenshot Icon #4: Menu) */}
                    {enableDensityToggle && (
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsDensityMenuOpen((prev) => !prev)
                                    setIsColVisibilityOpen(false)
                                    setActiveMenuColId(null)
                                    setActiveFilterPopupColId(null)
                                }}
                                className={`rounded-lg p-2 transition ${
                                    isDensityMenuOpen
                                        ? 'bg-neutral-light text-text'
                                        : 'text-muted hover:bg-neutral-light hover:text-text'
                                }`}
                                title="Toggle table density"
                                aria-label="Toggle table density"
                            >
                                <Menu size={16} />
                            </button>

                            {/* Density Dropdown */}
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
                                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium capitalize transition ${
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

                    {/* Reset All Filters Button */}
                    {(globalFilter || activeFilterCount > 0 || sortColumn) && (
                        <button
                            type="button"
                            onClick={() => {
                                handleResetFilters()
                                clearSort()
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-surface px-2.5 py-1.5 text-xs font-medium text-muted hover:text-text hover:bg-neutral-light transition"
                            title="Reset all search, sorting and filters"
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
            {/* Table Area with Screenshot Matched Header Design                  */}
            {/* ------------------------------------------------------------------ */}
            <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                    <thead>
                        {/* Main Header Row with Slate-Blue Background & Column Sub-Actions */}
                        <tr className="bg-[#dbe5f2] text-[#133d6b] border-b border-[#c4d4e6] select-none">
                            {hasSubRows && (
                                <th
                                    scope="col"
                                    className="w-10 border-r border-[#c2d3e4] px-2 py-2.5 text-center text-xs font-bold"
                                />
                            )}
                            {displayedColumns.map((col) => {
                                const canSort = col.enableSorting !== false
                                const canFilter = col.enableFiltering !== false
                                const isSorted = sortColumn === col.id
                                const currentFilter = columnFilters[col.id] || ''
                                const currentOp = columnOperators[col.id] || 'contains'
                                const isFiltered = currentFilter !== '' || currentOp === 'empty' || currentOp === 'notEmpty'
                                const currentOpSymbol =
                                    FILTER_OPERATORS.find((o) => o.id === currentOp)?.symbol || '='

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
                                        className={`relative border-r border-[#c2d3e4] last:border-r-0 px-3 py-2 text-xs font-bold transition-colors ${alignClass}`}
                                    >
                                        <div className="flex flex-col gap-1">
                                            {/* Top: Column Title */}
                                            <div
                                                onClick={() => canSort && handleSort(col.id)}
                                                className={`group flex items-center gap-1 font-semibold text-[#133d6b] truncate ${
                                                    canSort ? 'cursor-pointer hover:text-[#0b2746]' : ''
                                                } ${
                                                    col.align === 'right'
                                                        ? 'justify-end'
                                                        : col.align === 'center'
                                                        ? 'justify-center'
                                                        : 'justify-start'
                                                }`}
                                                title={col.header}
                                            >
                                                <span className="truncate">{col.header}</span>
                                            </div>

                                            {/* Bottom: Sub-actions Row (Sort ⇅, Filter Mode =, Options ⋮) */}
                                            <div
                                                className={`flex items-center gap-1 text-[#55718f] ${
                                                    col.align === 'right'
                                                        ? 'justify-end'
                                                        : col.align === 'center'
                                                        ? 'justify-center'
                                                        : 'justify-start'
                                                }`}
                                            >
                                                {/* 1. Sort Button (⇅) */}
                                                {canSort && (
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            handleSort(col.id)
                                                        }}
                                                        className={`rounded p-0.5 transition hover:bg-[#c9dbe9] ${
                                                            isSorted
                                                                ? 'text-primary font-bold bg-[#c9dbe9]/60'
                                                                : 'hover:text-[#133d6b]'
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

                                                {/* 2. Filter Mode Button (=) */}
                                                {canFilter && (
                                                    <div className="relative">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation()
                                                                setActiveFilterPopupColId(
                                                                    activeFilterPopupColId === col.id ? null : col.id
                                                                )
                                                                setActiveMenuColId(null)
                                                            }}
                                                            className={`rounded p-0.5 transition hover:bg-[#c9dbe9] flex items-center justify-center min-w-[16px] ${
                                                                isFiltered
                                                                    ? 'text-primary font-bold bg-[#c9dbe9]/70 ring-1 ring-primary/40'
                                                                    : 'hover:text-[#133d6b]'
                                                            }`}
                                                            title={`Filter Mode: ${currentOp}`}
                                                            aria-label={`Filter mode for ${col.header}`}
                                                        >
                                                            {currentOp === 'equals' ? (
                                                                <Equal size={13} />
                                                            ) : (
                                                                <span className="text-[11px] font-bold leading-none px-0.5">
                                                                    {currentOpSymbol}
                                                                </span>
                                                            )}
                                                        </button>

                                                        {/* Filter Mode & Quick Filter Popover */}
                                                        {activeFilterPopupColId === col.id && (
                                                            <div
                                                                onClick={(e) => e.stopPropagation()}
                                                                className="absolute left-0 top-full z-50 mt-1 w-52 rounded-xl border border-border bg-surface p-2 shadow-xl animate-in fade-in zoom-in-95 text-left font-normal"
                                                            >
                                                                <div className="flex items-center justify-between border-b border-border/70 pb-1.5">
                                                                    <span className="text-[11px] font-bold text-text truncate">
                                                                        Filter: {col.header}
                                                                    </span>
                                                                    {isFiltered && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setColumnFilters((prev) => ({
                                                                                    ...prev,
                                                                                    [col.id]: '',
                                                                                }))
                                                                                setColumnOperators((prev) => ({
                                                                                    ...prev,
                                                                                    [col.id]: 'contains',
                                                                                }))
                                                                                setPage(1)
                                                                                setActiveFilterPopupColId(null)
                                                                            }}
                                                                            className="text-[10px] font-medium text-danger hover:underline"
                                                                        >
                                                                            Clear
                                                                        </button>
                                                                    )}
                                                                </div>

                                                                {/* Quick Input in Popover */}
                                                                <div className="mt-2">
                                                                    {col.filterType === 'select' ? (
                                                                        <select
                                                                            value={currentFilter}
                                                                            onChange={(e) => {
                                                                                setColumnFilters((prev) => ({
                                                                                    ...prev,
                                                                                    [col.id]: e.target.value,
                                                                                }))
                                                                                setPage(1)
                                                                            }}
                                                                            className="w-full rounded-md border border-border bg-surface px-2 py-1 text-xs text-text outline-none focus:border-primary"
                                                                        >
                                                                            <option value="">All options</option>
                                                                            {(derivedFilterOptions[col.id] || []).map(
                                                                                (opt) => (
                                                                                    <option key={opt.value} value={opt.value}>
                                                                                        {opt.label}
                                                                                    </option>
                                                                                )
                                                                            )}
                                                                        </select>
                                                                    ) : (
                                                                        <div className="relative">
                                                                            <input
                                                                                type="text"
                                                                                value={currentFilter}
                                                                                autoFocus
                                                                                onChange={(e) => {
                                                                                    setColumnFilters((prev) => ({
                                                                                        ...prev,
                                                                                        [col.id]: e.target.value,
                                                                                    }))
                                                                                    setPage(1)
                                                                                }}
                                                                                placeholder="Enter filter query..."
                                                                                className="w-full rounded-md border border-border bg-surface px-2 py-1 text-xs text-text outline-none focus:border-primary"
                                                                            />
                                                                            {currentFilter && (
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        setColumnFilters((prev) => ({
                                                                                            ...prev,
                                                                                            [col.id]: '',
                                                                                        }))
                                                                                        setPage(1)
                                                                                    }}
                                                                                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted hover:text-text"
                                                                                >
                                                                                    <X size={11} />
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                {/* Operator Choices */}
                                                                {col.filterType !== 'select' && (
                                                                    <div className="mt-2 border-t border-border/60 pt-1.5">
                                                                        <span className="text-[10px] font-semibold text-muted uppercase tracking-wider">
                                                                            Filter Mode
                                                                        </span>
                                                                        <div className="mt-1 max-h-36 overflow-y-auto space-y-0.5">
                                                                            {FILTER_OPERATORS.map((op) => (
                                                                                <button
                                                                                    key={op.id}
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        setColumnOperators((prev) => ({
                                                                                            ...prev,
                                                                                            [col.id]: op.id,
                                                                                        }))
                                                                                        setPage(1)
                                                                                    }}
                                                                                    className={`flex w-full items-center justify-between rounded px-2 py-1 text-xs transition ${
                                                                                        currentOp === op.id
                                                                                            ? 'bg-primary-light font-bold text-primary'
                                                                                            : 'text-text hover:bg-neutral-light'
                                                                                    }`}
                                                                                >
                                                                                    <div className="flex items-center gap-2">
                                                                                        <span className="w-5 text-center font-mono font-bold text-muted">
                                                                                            {op.symbol}
                                                                                        </span>
                                                                                        <span>{op.label}</span>
                                                                                    </div>
                                                                                    {currentOp === op.id && (
                                                                                        <Check size={11} />
                                                                                    )}
                                                                                </button>
                                                                            ))}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                {/* 3. Column Options Menu Button (⋮) */}
                                                <div className="relative">
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            setActiveMenuColId(
                                                                activeMenuColId === col.id ? null : col.id
                                                            )
                                                            setActiveFilterPopupColId(null)
                                                        }}
                                                        className={`rounded p-0.5 transition hover:bg-[#c9dbe9] ${
                                                            activeMenuColId === col.id
                                                                ? 'text-[#133d6b] bg-[#c9dbe9]'
                                                                : 'hover:text-[#133d6b]'
                                                        }`}
                                                        title="Column options"
                                                        aria-label="Column options"
                                                    >
                                                        <MoreVertical size={13} />
                                                    </button>

                                                    {/* Column Actions Dropdown (⋮) */}
                                                    {activeMenuColId === col.id && (
                                                        <div
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="absolute left-0 top-full z-50 mt-1 w-48 rounded-xl border border-border bg-surface p-1.5 shadow-xl animate-in fade-in zoom-in-95 text-left font-normal"
                                                        >
                                                            {canSort && (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            handleSort(col.id, 'asc')
                                                                            setActiveMenuColId(null)
                                                                        }}
                                                                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-text transition hover:bg-neutral-light"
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
                                                                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-text transition hover:bg-neutral-light"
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
                                                                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-muted transition hover:bg-neutral-light hover:text-text"
                                                                        >
                                                                            <RotateCcw size={13} />
                                                                            <span>Clear sort</span>
                                                                        </button>
                                                                    )}
                                                                    <div className="my-1 border-t border-border/70" />
                                                                </>
                                                            )}

                                                            {/* Filter row toggle */}
                                                            {canFilter && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setShowColumnFilters(true)
                                                                        setActiveFilterPopupColId(col.id)
                                                                        setActiveMenuColId(null)
                                                                    }}
                                                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-text transition hover:bg-neutral-light"
                                                                >
                                                                    <Filter size={13} className="text-muted" />
                                                                    <span>Filter by {col.header}</span>
                                                                </button>
                                                            )}

                                                            {/* Hide column */}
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
                                                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-text transition hover:bg-neutral-light"
                                                                >
                                                                    <EyeOff size={13} className="text-muted" />
                                                                    <span>Hide column</span>
                                                                </button>
                                                            )}

                                                            {/* Clear Filter */}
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
                                                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-danger transition hover:bg-danger-light"
                                                                >
                                                                    <X size={13} />
                                                                    <span>Clear filter</span>
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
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

                        {/* Column Filters Input Row (when toggled via toolbar Filter icon) */}
                        {enableColumnFilters && showColumnFilters && (
                            <tr className="border-b border-[#c4d4e6] bg-[#edf3f8] text-xs">
                                {hasSubRows && <td className="border-r border-[#c4d4e6] px-2 py-2 text-center" />}
                                {displayedColumns.map((col) => {
                                    const canFilter = col.enableFiltering !== false
                                    const filterVal = columnFilters[col.id] || ''
                                    const op = columnOperators[col.id] || 'contains'
                                    const opSymbol = FILTER_OPERATORS.find((o) => o.id === op)?.symbol || '='

                                    return (
                                        <td
                                            key={`filter-${col.id}`}
                                            className="border-r border-[#c4d4e6] last:border-r-0 px-2.5 py-1.5"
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
                                                        aria-label={`Filter by ${col.header}`}
                                                        className="w-full rounded border border-border bg-surface px-2 py-1 text-xs font-medium text-text outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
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
                                                        <span className="pointer-events-none absolute left-2 font-mono text-[10px] font-bold text-muted">
                                                            {opSymbol}
                                                        </span>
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
                                                            placeholder={`Filter ${col.header}...`}
                                                            aria-label={`Filter ${col.header}`}
                                                            className="w-full rounded border border-border bg-surface py-1 pl-6 pr-6 text-xs text-text placeholder:text-muted/60 outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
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
                                                                className="absolute right-1.5 text-muted hover:text-text"
                                                                title="Clear"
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
                                        {/* Expand row chevron */}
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
                                                        className="rounded-md p-1 text-muted transition hover:bg-neutral-light hover:text-text"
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

                                        {/* Table Data Cells */}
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

                                    {/* Sub-row */}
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
                                        {(globalFilter || activeFilterCount > 0 || sortColumn) && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    handleResetFilters()
                                                    clearSort()
                                                }}
                                                className="mt-3.5 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-primary-hover"
                                            >
                                                <RotateCcw size={12} />
                                                <span>Reset all filters</span>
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
            {/* Pagination Footer (MUI TablePagination Style)                      */}
            {/* ------------------------------------------------------------------ */}
            {enablePagination && (
                <div className="flex flex-col gap-3 border-t border-border/70 px-4 py-3 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
                    {/* Rows per page selector & status */}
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
                                className="rounded-md border border-border bg-surface px-2 py-1 text-xs font-semibold text-text outline-none focus:border-primary"
                            >
                                {pageSizeOptions.map((sz) => (
                                    <option key={sz} value={sz}>
                                        {sz}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Page Navigation Controls */}
                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            disabled={safePage <= 1}
                            onClick={() => setPage(1)}
                            aria-label="First page"
                            title="First page"
                            className="rounded-lg border border-border p-1.5 text-text transition hover:bg-neutral-light disabled:opacity-30 disabled:hover:bg-transparent"
                        >
                            <ChevronsLeft size={14} />
                        </button>
                        <button
                            type="button"
                            disabled={safePage <= 1}
                            onClick={() => setPage(safePage - 1)}
                            aria-label="Previous page"
                            title="Previous page"
                            className="rounded-lg border border-border p-1.5 text-text transition hover:bg-neutral-light disabled:opacity-30 disabled:hover:bg-transparent"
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
                            className="rounded-lg border border-border p-1.5 text-text transition hover:bg-neutral-light disabled:opacity-30 disabled:hover:bg-transparent"
                        >
                            <ChevronRight size={14} />
                        </button>
                        <button
                            type="button"
                            disabled={safePage >= pageCount}
                            onClick={() => setPage(pageCount)}
                            aria-label="Last page"
                            title="Last page"
                            className="rounded-lg border border-border p-1.5 text-text transition hover:bg-neutral-light disabled:opacity-30 disabled:hover:bg-transparent"
                        >
                            <ChevronsRight size={14} />
                        </button>
                    </div>
                </div>
            )}
        </section>
    )
}
