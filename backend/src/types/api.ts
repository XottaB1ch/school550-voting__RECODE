import type { publicRouter } from "../routes/publicRouter.ts"
import type { adminRouter } from "../routes/adminRouter.ts"

export type PublicAppType = typeof publicRouter
export type AdminAppType = typeof adminRouter
