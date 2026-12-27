import type { StudentItem } from "./api"

export type Student = StudentItem

export const STUDENT_EMPTY: Student = {
    studentId: -1,
    primaryName: "",
    secondaryName: "",
    familyName: "",
    studentClass: ""
}
