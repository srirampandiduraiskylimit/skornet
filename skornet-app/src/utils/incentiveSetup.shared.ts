import type { JobIncentiveItem, JobResponse } from '../types/work.types'

export interface IncentiveRateConfig {
    id: string
    description: string
    default_qty_meter: string
    per_qty_price: number
    unit_incentive: number
}

export const INCENTIVE_SETUP_STORAGE_KEY = 'skornet_owner_incentive_setup_v1'
export const JOB_INCENTIVES_STORAGE_KEY = 'skornet_owner_job_incentives_v1'

export const DEFAULT_INCENTIVE_RATES: IncentiveRateConfig[] = []

export function getOwnerIncentiveRates(): IncentiveRateConfig[] {
    try {
        const raw = localStorage.getItem(INCENTIVE_SETUP_STORAGE_KEY)
        if (!raw) return []
        const parsed = JSON.parse(raw) as IncentiveRateConfig[]
        return Array.isArray(parsed) ? parsed : []
    } catch {
        return []
    }
}

export function saveOwnerIncentiveRates(rates: IncentiveRateConfig[]): void {
    try {
        localStorage.setItem(INCENTIVE_SETUP_STORAGE_KEY, JSON.stringify(rates))
    } catch {
        // Ignore storage quota errors
    }
}

export function getStoredJobIncentives(jobId: string | number): JobIncentiveItem[] {
    try {
        const raw = localStorage.getItem(JOB_INCENTIVES_STORAGE_KEY)
        if (!raw) return []
        const map = JSON.parse(raw) as Record<string, JobIncentiveItem[]>
        return Array.isArray(map[String(jobId)]) ? map[String(jobId)] : []
    } catch {
        return []
    }
}

export function saveStoredJobIncentives(
    jobId: string | number,
    items: JobIncentiveItem[],
): void {
    try {
        const raw = localStorage.getItem(JOB_INCENTIVES_STORAGE_KEY)
        const map = raw ? (JSON.parse(raw) as Record<string, JobIncentiveItem[]>) : {}
        if (items.length === 0) {
            delete map[String(jobId)]
        } else {
            map[String(jobId)] = items
        }
        localStorage.setItem(JOB_INCENTIVES_STORAGE_KEY, JSON.stringify(map))
    } catch {
        // Ignore storage quota errors
    }
}

export function parseNumericQty(qtyMeter: string | number | null | undefined): number {
    if (typeof qtyMeter === 'number') return Number.isFinite(qtyMeter) && qtyMeter > 0 ? qtyMeter : 1
    const match = String(qtyMeter ?? '')
        .trim()
        .match(/^(\d+(?:\.\d+)?)/)
    return match ? parseFloat(match[1]) : 1
}

/**
 * Formula:
 * Amount = (Qty/Meter × Unit Price) + Incentive
 */
export function computeIncentiveLine(
    id: string,
    description: string,
    qtyMeter: string,
    perQtyPrice: number,
    incentive: number,
): JobIncentiveItem {
    const qty = parseNumericQty(qtyMeter)
    const cleanPrice = Number.isFinite(perQtyPrice) ? Math.max(0, perQtyPrice) : 0
    const cleanIncentive = Number.isFinite(incentive) ? Math.max(0, incentive) : 0
    const amount = Math.round((qty * cleanPrice + cleanIncentive) * 100) / 100

    return {
        id,
        description,
        qty_meter: qtyMeter,
        per_qty_price: cleanPrice,
        unit_incentive: cleanIncentive,
        calculated_incentive: cleanIncentive,
        incentive_added: cleanIncentive,
        amount,
    }
}

function normalizeItems(items: JobIncentiveItem[]): JobIncentiveItem[] {
    return items.map((item, index) => {
        const incentiveVal =
            typeof item.unit_incentive === 'number'
                ? item.unit_incentive
                : typeof item.calculated_incentive === 'number'
                  ? item.calculated_incentive
                  : 0
        return computeIncentiveLine(
            item.id || `inc-${index}`,
            item.description,
            item.qty_meter || '1',
            Number(item.per_qty_price) || 0,
            incentiveVal,
        )
    })
}

export function resolveCompletedJobIncentives(job: JobResponse): JobIncentiveItem[] {
    if (Array.isArray(job.incentives) && job.incentives.length > 0) {
        return normalizeItems(job.incentives)
    }

    const storedForJob = getStoredJobIncentives(job.id)
    if (storedForJob.length > 0) {
        return normalizeItems(storedForJob)
    }

    return []
}