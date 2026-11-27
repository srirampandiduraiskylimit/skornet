import axios from 'axios'
import axiosInstance from './axiosInstance'

export interface WorkCategory {
    id: string
    name: string
    description?: string
    is_active?: boolean
}

export interface Skill {
    id: string
    category_id: string
    name: string
    description?: string
    is_active?: boolean
}

export interface SubSkill {
    id: string
    skill_id: string
    name: string
    description?: string
    is_active?: boolean
}

function extractItems<T>(data: unknown): T[] {
    if (Array.isArray(data)) return data as T[]
    if (typeof data === 'object' && data !== null) {
        const obj = data as Record<string, unknown>
        if (Array.isArray(obj.items)) return obj.items as T[]
        if (Array.isArray(obj.data)) return obj.data as T[]
        if (Array.isArray(obj.results)) return obj.results as T[]
        if (Array.isArray(obj.skills)) return obj.skills as T[]
        if (Array.isArray(obj.sub_skills)) return obj.sub_skills as T[]
        if (Array.isArray(obj.categories)) return obj.categories as T[]
    }
    return []
}

/**
 * GET /api/v1/work-categories/
 */
export async function getWorkCategoriesService(): Promise<WorkCategory[]> {
    try {
        let res
        try {
            res = await axiosInstance.get('/api/v1/work-categories')
        } catch (err) {
            if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 307)) {
                res = await axiosInstance.get('/api/v1/work-categories')
            } else {
                throw err
            }
        }
        const items = extractItems<Record<string, unknown>>(res.data)
        return items.map((c) => ({
            id: String(c.id ?? c._id ?? ''),
            name: String(c.name ?? c.title ?? c.category_name ?? 'Category'),
            description: c.description ? String(c.description) : undefined,
            is_active: Boolean(c.is_active ?? true),
        }))
    } catch (err) {
        console.warn('Failed to fetch work categories:', err)
        return []
    }
}

/**
 * GET /api/v1/skills/?category_id={category_id}
 */
export async function getSkillsService(categoryId?: string): Promise<Skill[]> {
    try {
        const params = categoryId ? { category_id: categoryId } : undefined
        let res
        try {
            res = await axiosInstance.get('/api/v1/skills', { params })
        } catch (err) {
            if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 307)) {
                res = await axiosInstance.get('/api/v1/skills', { params })
            } else {
                throw err
            }
        }
        const items = extractItems<Record<string, unknown>>(res.data)
        return items.map((s) => ({
            id: String(s.id ?? s._id ?? ''),
            category_id: String(s.category_id ?? categoryId ?? ''),
            name: String(s.name ?? s.title ?? s.skill_name ?? 'Skill'),
            description: s.description ? String(s.description) : undefined,
            is_active: Boolean(s.is_active ?? true),
        }))
    } catch (err) {
        console.warn(`Failed to fetch skills for category ${categoryId ?? 'all'}:`, err)
        return []
    }
}

export const DEFAULT_TRADE_SKILLS: Skill[] = [
    { id: 'skill_ac_repair', category_id: 'cat_hvac', name: 'AC Repair & Servicing' },
    { id: 'skill_electrical', category_id: 'cat_elec', name: 'Electrical & Wiring' },
    { id: 'skill_plumbing', category_id: 'cat_plumb', name: 'Plumbing & Drainage' },
    { id: 'skill_gas_charging', category_id: 'cat_hvac', name: 'Gas Charging & Vacuuming' },
    { id: 'skill_appliances', category_id: 'cat_appliance', name: 'Home Appliances Repair' },
    { id: 'skill_hvac_install', category_id: 'cat_hvac', name: 'HVAC Unit Installation' },
]

export const DEFAULT_SUB_SKILLS: Record<string, SubSkill[]> = {
    skill_ac_repair: [
        { id: 'sub_split_ac', skill_id: 'skill_ac_repair', name: 'Split AC Servicing' },
        { id: 'sub_window_ac', skill_id: 'skill_ac_repair', name: 'Window AC Overhaul' },
        { id: 'sub_cassette_ac', skill_id: 'skill_ac_repair', name: 'Cassette AC Cleaning' },
        { id: 'sub_leak_test', skill_id: 'skill_ac_repair', name: 'Coil Nitrogen Leak Testing' },
    ],
    skill_electrical: [
        { id: 'sub_db_dressing', skill_id: 'skill_electrical', name: 'Distribution Board Dressing' },
        { id: 'sub_mcb_replacement', skill_id: 'skill_electrical', name: 'MCB / ELCB Replacement' },
        { id: 'sub_inverter_wiring', skill_id: 'skill_electrical', name: 'Inverter & Battery Wiring' },
    ],
    skill_plumbing: [
        { id: 'sub_pipe_leak', skill_id: 'skill_plumbing', name: 'Pipeline Concealed Leak Repair' },
        { id: 'sub_motor_install', skill_id: 'skill_plumbing', name: 'Water Motor / Pump Installation' },
        { id: 'sub_sanitary_fitting', skill_id: 'skill_plumbing', name: 'Sanitary Fixtures & Valves' },
    ],
    skill_gas_charging: [
        { id: 'sub_r32_r410', skill_id: 'skill_gas_charging', name: 'R32 / R410A Eco Gas Top-up' },
        { id: 'sub_vacuum_pump', skill_id: 'skill_gas_charging', name: 'Two-stage Deep Vacuuming' },
    ],
    skill_appliances: [
        { id: 'sub_washing_machine', skill_id: 'skill_appliances', name: 'Washing Machine Motor & PCB' },
        { id: 'sub_refrigerator', skill_id: 'skill_appliances', name: 'Refrigerator Compressor & Relay' },
        { id: 'sub_microwave', skill_id: 'skill_appliances', name: 'Microwave Magnetron Repair' },
    ],
    skill_hvac_install: [
        { id: 'sub_bracket_mounting', skill_id: 'skill_hvac_install', name: 'Outdoor Bracket Heavy Mounting' },
        { id: 'sub_copper_flaring', skill_id: 'skill_hvac_install', name: 'Copper Pipe Flaring & Brazing' },
    ],
}

/**
 * GET /api/v1/sub-skills/?skill_id={skill_id}
 */
export async function getSubSkillsService(skillId?: string): Promise<SubSkill[]> {
    try {
        const params = skillId ? { skill_id: skillId } : undefined
        let res
        try {
            res = await axiosInstance.get('/api/v1/sub-skills', { params })
        } catch (err) {
            if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 307)) {
                res = await axiosInstance.get('/api/v1/sub-skills', { params })
            } else {
                throw err
            }
        }
        const items = extractItems<Record<string, unknown>>(res.data)
        const mapped = items.map((sub) => ({
            id: String(sub.id ?? sub._id ?? ''),
            skill_id: String(sub.skill_id ?? skillId ?? ''),
            name: String(sub.name ?? sub.title ?? sub.sub_skill_name ?? 'Sub-skill'),
            description: sub.description ? String(sub.description) : undefined,
            is_active: Boolean(sub.is_active ?? true),
        }))
        if (mapped.length > 0) return mapped
        return skillId ? (DEFAULT_SUB_SKILLS[skillId] ?? []) : []
    } catch (err) {
        console.warn(`Failed to fetch sub-skills for skill ${skillId ?? 'all'}:`, err)
        return skillId ? (DEFAULT_SUB_SKILLS[skillId] ?? []) : []
    }
}

/**
 * Loads all skills across work categories without exposing categories in the UI.
 * Fetches categories -> fetches skills per category (or global skills) -> maps with category_id.
 */
export async function loadAllSkillsUnified(): Promise<Skill[]> {
    try {
        // Try fetching all skills directly first
        const globalSkills = await getSkillsService()
        if (globalSkills.length > 0) {
            return globalSkills
        }

        // Otherwise fetch all categories and query per category
        const categories = await getWorkCategoriesService()
        if (categories.length > 0) {
            const nested = await Promise.all(
                categories.map(async (cat) => {
                    const skills = await getSkillsService(cat.id)
                    return skills.map((s) => ({
                        ...s,
                        category_id: s.category_id || cat.id,
                    }))
                }),
            )
            const flattened = nested.flat()
            if (flattened.length > 0) return flattened
        }

        return DEFAULT_TRADE_SKILLS
    } catch (err) {
        console.warn('loadAllSkillsUnified error:', err)
        return DEFAULT_TRADE_SKILLS
    }
}

