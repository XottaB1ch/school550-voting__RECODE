export type ErrorCode =
    | "VALIDATION_FAILED"
    | "STUDENT_NOT_FOUND"
    | "ALREADY_VOTED"
    | "INVALID_PASSWORD"
    | "INVALID_ADMIN_PASSWORD"
    | "TEAMS_NOT_FOUND"
    | "VOTING_INACTIVE"
    | "INVALID_TEAMS_COUNT"
    | "SERVER_CONFIG_ERROR"
    | "INTERNAL_ERROR"

type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 500

export abstract class HttpError extends Error {
    abstract readonly status: ErrorStatus
    abstract readonly code: ErrorCode

    constructor(message: string) {
        super(message)
        this.name = new.target.name
    }
}

export class InvalidTeamsCountError extends HttpError {
    readonly status = 400
    readonly code = "INVALID_TEAMS_COUNT"
    constructor() { super("Invalid number of teams selected") }
}

export class AdminAuthError extends HttpError {
    readonly status = 401
    readonly code = "INVALID_ADMIN_PASSWORD"
    constructor() { super("Invalid admin password") }
}

export class VoteAuthError extends HttpError {
    readonly status = 401
    readonly code = "INVALID_PASSWORD"
    constructor() { super("Invalid password") }
}

export class VotingInactiveError extends HttpError {
    readonly status = 403
    readonly code = "VOTING_INACTIVE"
    constructor() { super("Voting is currently inactive") }
}

export class StudentNotFoundError extends HttpError {
    readonly status = 404
    readonly code = "STUDENT_NOT_FOUND"
    constructor() { super("Student not found") }
}

export class VoteTeamNotFoundError extends HttpError {
    readonly status = 404
    readonly code = "TEAMS_NOT_FOUND"
    constructor() { super("One or more teams not found") }
}

export class AlreadyVotedError extends HttpError {
    readonly status = 409
    readonly code = "ALREADY_VOTED"
    constructor() {super("Student has already voted") }
}

export class ServerConfigError extends HttpError {
    readonly status = 500
    readonly code = "SERVER_CONFIG_ERROR"
    constructor(message = "Server configuration error") { super(message) }
}