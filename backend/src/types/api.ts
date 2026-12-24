import type { publicRouter } from "../routes/publicRouter.js"
import type { adminRouter } from "../routes/adminRouter.js"

export type PublicAppType = typeof publicRouter
export type AdminAppType = typeof adminRouter
