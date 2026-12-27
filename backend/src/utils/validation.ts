import type { zValidator } from "@hono/zod-validator"
import { z } from "zod"

type ValidationHook = NonNullable<Parameters<typeof zValidator>[2]>

export const validationHook = ((result, c) => {
    if (!result.success) {
        const zodError = result.error as Parameters<typeof z.flattenError>[0]
        return c.json(
            {
                error: "Validation failed",
                code: "VALIDATION_FAILED",
                details: z.flattenError(zodError).fieldErrors
            },
            400
        )
    }
}) satisfies ValidationHook
