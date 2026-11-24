import { useState, useEffect, useCallback, useRef } from 'react'
import { getUsersService } from '../services/user.service'
import type { UserItem, GetUsersParams } from '../types/user.types'

export interface UseUsersResult {
    users: UserItem[]
    loading: boolean
    error: string | null
    total: number
    page: number
    pageSize: number
    refetch: () => Promise<UserItem[]>
}

export function useUsers(params?: GetUsersParams): UseUsersResult {
    const [users, setUsers] = useState<UserItem[]>([])
    const [loading, setLoading] = useState<boolean>(true)
    const [error, setError] = useState<string | null>(null)
    const [total, setTotal] = useState<number>(0)
    const [page, setPage] = useState<number>(params?.page ?? 1)
    const [pageSize, setPageSize] = useState<number>(params?.page_size ?? params?.size ?? 15)
    const [refreshKey, setRefreshKey] = useState<number>(0)

    // Extract primitive values so useEffect dependencies are strictly compared by value
    const search = params?.search
    const roleId = params?.role_id
    const isActive = params?.is_active
    const paramPage = params?.page ?? 1
    const paramPageSize = params?.page_size ?? params?.size ?? 15

    // Maintain ref to latest parameters for imperative refetching
    const paramsRef = useRef({ search, roleId, isActive, paramPage, paramPageSize })
    paramsRef.current = { search, roleId, isActive, paramPage, paramPageSize }

    const executeFetch = useCallback(async (): Promise<UserItem[]> => {
        const current = paramsRef.current
        setLoading(true)
        setError(null)

        try {
            const response = await getUsersService({
                search: current.search,
                role_id: current.roleId,
                is_active: current.isActive,
                page: current.paramPage,
                page_size: current.paramPageSize,
            })
            setUsers(response.items)
            setTotal(response.total)
            setPage(response.page)
            setPageSize(response.page_size)
            return response.items
        } catch (err: unknown) {
            const message =
                err instanceof Error ? err.message : 'Unable to load users.'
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

        getUsersService({
            search,
            role_id: roleId,
            is_active: isActive,
            page: paramPage,
            page_size: paramPageSize,
        })
            .then((response) => {
                if (!isCancelled) {
                    setUsers(response.items)
                    setTotal(response.total)
                    setPage(response.page)
                    setPageSize(response.page_size)
                }
            })
            .catch((err: unknown) => {
                if (!isCancelled) {
                    const message =
                        err instanceof Error ? err.message : 'Unable to load users.'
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
    }, [search, roleId, isActive, paramPage, paramPageSize, refreshKey])

    const refetch = useCallback(async () => {
        setRefreshKey((k) => k + 1)
        return executeFetch()
    }, [executeFetch])

    return {
        users,
        loading,
        error,
        total,
        page,
        pageSize,
        refetch,
    }
}
