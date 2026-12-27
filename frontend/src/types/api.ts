import type { InferRequestType, InferResponseType } from "hono/client"

import type { publicApi, adminApi } from "@/api/client"

export type VotingConfig = InferResponseType<typeof publicApi.config.$get>
export type StudentItem = InferResponseType<typeof publicApi.students.$get>[number]
export type TeamItem = InferResponseType<typeof publicApi.teams.$get>[number]
export type VotePayload = InferRequestType<typeof publicApi.vote.$post>["json"]
export type LogsResponse = InferResponseType<typeof adminApi.logs.$get>
