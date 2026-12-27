import { z } from "zod"

import { createLiveConfig, writeConfigAtomic } from "./config.ts"

const color = z.string().regex(/^#[0-9a-f]{6}$/i)
export const resultsSchema = z.object({
    visible: z.boolean(),
    summary: z.boolean(),
    labels: z.boolean(),
    axis: z.boolean(),
    grid: z.boolean(),
    gradient: z.boolean(),
    from: color,
    to: color,
    width: z.int().min(20).max(90),
    radius: z.int().min(0).max(24),
    orientation: z.enum(["vertical", "horizontal"]),
    sort: z.enum(["asc", "desc", "program"]),
    animation: z.enum(["exponentialOut", "elasticOut", "cubicInOut", "bounceOut", "backOut", "linear", "none"]),
    duration: z.int().min(100).max(2000)
})
export type ResultsConfig = z.infer<typeof resultsSchema>
export const getResultsConfig = createLiveConfig(
    "results_config.json",
    (value): value is ResultsConfig => resultsSchema.safeParse(value).success
)
export function saveResults(value: ResultsConfig) {
    writeConfigAtomic("results_config.json", value)
}

const interval = z.int().min(1000).max(86400000)
export const teamIds = z
    .array(z.int().positive())
    .min(1)
    .refine((ids) => new Set(ids).size === ids.length)
export const settingsSchema = z.object({
    admin: z.object({
        session: z.object({ name: z.string().trim().min(1).max(128), lifetimeSec: z.int().min(60).max(31536000) }),
        intervalsMs: z.object({ refresh: interval, logsRefresh: interval, statusCheck: interval })
    }),
    voting: z.object({
        requiredTeamsCount: z.int().positive(),
        teams: z.object({ phase1_teams_ids: teamIds, phase2_teams_ids: teamIds })
    })
})
export const manualSchema = z
    .object({
        teamIds,
        studentId: z.int().positive().optional(),
        author: z.string().trim().min(1).max(60).optional()
    })
    .refine((data) => Boolean(data.studentId) !== Boolean(data.author))

export const defaults = resultsSchema.parse({
    visible: true,
    summary: true,
    labels: true,
    axis: true,
    grid: true,
    gradient: true,
    from: "#0891b2",
    to: "#67e8f9",
    width: 50,
    radius: 8,
    orientation: "vertical",
    sort: "desc",
    animation: "exponentialOut",
    duration: 1000
})
