export type STUDENT = {
    id: number
    class: string
    secondary_name: string
    primary_name: string
}

export const STUDENT_EMPTY: STUDENT = {
    id: -1,
    class: '',
    secondary_name: '',
    primary_name: ''
}