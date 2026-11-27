import { useState, useEffect, useCallback, useRef } from 'react'
import { getRolesService } from '../services/role.service'
import type { Role, GetRolesParams } from '../types/role.types'

export interface UseRolesResult {
    roles: Role[]
    loading: boolean
    error: string | null
    total: number
    page: number
    pageSize: number
    refetch: () => Promise<Role[]>
}

export function useRoles(params?: GetRolesParams): UseRolesResult {
    const [roles, setRoles] = useState<Role[]>([])
    const [loading, setLoading] = useState<boolean>(true)
    const [error, setError] = useState<string | null>(null)
    const [total, setTotal] = useState<number>(0)
    const [page, setPage] = useState<number>(params?.page ?? 1)
    const [pageSize, setPageSize] = useState<number>(params?.page_size ?? params?.size ?? 15)
    const [refreshKey, setRefreshKey] = useState<number>(0)

    const search = params?.search
    const paramPage = params?.page ?? 1
    const paramPageSize = params?.page_size ?? params?.size ?? 15

    const paramsRef = useRef({ search, paramPage, paramPageSize })
    paramsRef.current = { search, paramPage, paramPageSize }

    const executeFetch = useCallback(async (): Promise<Role[]> => {
        const current = paramsRef.current
        setLoading(true)
        setError(null)

        try {
            const response = await getRolesService({
                search: current.search,
                page: current.paramPage,
                page_size: current.paramPageSize,
            })
            setRoles(response.items)
            setTotal(response.total)
            setPage(response.page)
            setPageSize(response.page_size)
            return response.items
        } catch (err: unknown) {
            const message =
                err instanceof Error ? err.message : 'Unable to load roles.'
            setError(message)
            return []
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        let isCancelled = false
        setLoading(true)
        setError(null)

        getRolesService({
            search,
            page: paramPage,
            page_size: paramPageSize,
        })
            .then((response) => {
                if (!isCancelled) {
                    setRoles(response.items)
                    setTotal(response.total)
                    setPage(response.page)
                    setPageSize(response.page_size)
                }
            })
            .catch((err: unknown) => {
                if (!isCancelled) {
                    const message =
                        err instanceof Error ? err.message : 'Unable to load roles.'
                    setError(message)
                }
            })
            .finally(() => {
                if (!isCancelled) {
                    setLoading(false)
                }
            })

        return () => {
            isCancelled = true
        }
    }, [search, paramPage, paramPageSize, refreshKey])

    const refetch = useCallback(async () => {
        setRefreshKey((k) => k + 1)
        return executeFetch()
    }, [executeFetch])

    return {
        roles,
        loading,
        error,
        total,
        page,
        pageSize,
        refetch,
    }
}
