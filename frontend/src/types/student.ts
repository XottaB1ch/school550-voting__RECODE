import type { StudentItem } from "./api"

export type STUDENT = StudentItem

export const STUDENT_EMPTY: STUDENT = {
    studentId: -1,
    primaryName: "",
    secondaryName: "",
    familyName: "",
    studentClass: ""
}