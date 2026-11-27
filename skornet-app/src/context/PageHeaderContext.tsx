import {
    createContext,
    useContext,
    useLayoutEffect,
    useState,
    type ReactNode,
} from 'react'

export interface PageHeaderConfig {
    title?: string
    subtitle?: string
    badge?: ReactNode
    actions?: ReactNode
}

interface PageHeaderContextValue {
    header: PageHeaderConfig
    setHeader: (config: PageHeaderConfig) => void
}
// ui fixesx
const PageHeaderContext = createContext<PageHeaderContextValue>({
    header: {},
    setHeader: () => {},
})

export function PageHeaderProvider({ children }: { children: ReactNode }) {
    const [header, setHeader] = useState<PageHeaderConfig>({})

    return (
        <PageHeaderContext.Provider value={{ header, setHeader }}>
            {children}
        </PageHeaderContext.Provider>
    )
}

export function usePageHeader() {
    return useContext(PageHeaderContext).header
}

/**
 * Drop <PageHeader title="..." subtitle="..." actions={...} /> inside any page
 * to render its title, subtitle, and action buttons in the global top Navbar.
 */
export function PageHeader({
    title,
    subtitle,
    badge,
    actions,
}: PageHeaderConfig) {
    const { setHeader } = useContext(PageHeaderContext)

    useLayoutEffect(() => {
        setHeader({ title, subtitle, badge, actions })
        return () => setHeader({})
    }, [title, subtitle, badge, actions, setHeader])

    return null
}