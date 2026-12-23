export interface CalendarModalProps {
    minYear: number
    open: boolean
    onOpenChange: (open: boolean) => void
    selectedDate: Date | undefined
    onSelectDate: (date: Date | undefined) => void
}
