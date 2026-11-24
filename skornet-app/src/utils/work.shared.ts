import type {
    ApiWorkPriority,
    ApiWorkType,
    WorkPriority,
    WorkType,
} from '../types/work.types'

export const initialWorkOrders = []

export const AC_BRANDS = [
    'Daikin',
    'LG',
    'Samsung',
    'Voltas',
    'Blue Star',
    'Carrier',
    'Hitachi',
    'Panasonic',
    'Mitsubishi',
    'Godrej',
] as const

export const WORK_TYPES: {
    type: WorkType
    description: string
}[] = [
        {
            type: 'Installation',
            description: 'Install a new AC unit.',
        },
        {
            type: 'Repair',
            description: 'Diagnose and repair faults.',
        },
        {
            type: 'Maintenance',
            description: 'Routine cleaning and servicing.',
        },
        {
            type: 'Service',
            description: 'General AC service and inspection.',
        },
        {
            type: 'Inspection',
            description: 'Inspect equipment and identify issues.',
        },
        {
            type: 'Other',
            description: 'Other HVAC work requirements.',
        },
    ]

export const WORK_PRIORITIES: WorkPriority[] = [
    'Low',
    'Normal',
    'High',
    'Urgent',
]

const WORK_TYPE_MAP: Record<WorkType, ApiWorkType> = {
    Installation: 'installation',
    Repair: 'repair',
    Maintenance: 'maintenance',
    Service: 'maintenance',
    Inspection: 'inspection',
    Other: 'gas_charging',
}

const PRIORITY_MAP: Record<WorkPriority, ApiWorkPriority> = {
    Low: 'low',
    Normal: 'normal',
    High: 'high',
    Urgent: 'urgent',
}

export function toApiWorkType(type: WorkType): ApiWorkType {
    return WORK_TYPE_MAP[type]
}

export function toApiPriority(
    priority: WorkPriority,
): ApiWorkPriority {
    return PRIORITY_MAP[priority]
}