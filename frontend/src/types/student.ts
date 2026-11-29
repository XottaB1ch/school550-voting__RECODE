export type STUDENT ={
    id: number;
    class: string;
    secondary_name: string;
    primary_name: string;
    has_password: boolean;
};

export const STUDENT_EMPTY: STUDENT = {
    id: -1,
    class: '',
    secondary_name: '',
    primary_name: '',
    has_password: false,
}