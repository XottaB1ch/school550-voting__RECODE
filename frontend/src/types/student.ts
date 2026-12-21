export type STUDENT = {
    studentId: number
    primaryName: string
    secondaryName: string
    familyName: string
    studentClass: string
}

export const STUDENT_EMPTY: STUDENT = {
    studentId: -1,
    primaryName: "",
    secondaryName: "",
    familyName: "",
    studentClass: ""
}