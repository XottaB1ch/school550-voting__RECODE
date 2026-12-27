import { createContext, useContext } from "react"

import type { Settings, OverviewData } from "./api"

export interface AdminContext {
    settings: Settings
    overview: OverviewData
    run: (operation: () => Promise<unknown>, message: string) => Promise<boolean>
    busy: boolean
    online: boolean
}
export const Context = createContext<AdminContext | null>(null)
export function useAdmin() {
    return useContext(Context)!
}
