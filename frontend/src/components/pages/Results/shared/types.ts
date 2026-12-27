import type { InferResponseType } from "hono/client"

import type { publicApi } from "@/api/client"

export type ResultOptions = InferResponseType<typeof publicApi.results.$get>["settings"]
