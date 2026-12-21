"use client"

import * as React from "react"
import { format } from "date-fns"
import { ru } from "date-fns/locale"
import { Calendar } from "@/components/ui/calendar"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { DropdownProps } from "react-day-picker"

interface CalendarModalProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    selectedDate: Date | undefined
    onSelectDate: (date: Date | undefined) => void
}

export function CalendarModal({
    open,
    onOpenChange,
    selectedDate,
    onSelectDate,
}: CalendarModalProps) {
    const [month, setMonth] = React.useState<Date>(selectedDate || new Date(2008, 0))

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-90 flex flex-col items-center">
                <DialogHeader>
                    <DialogTitle>Выберите дату рождения</DialogTitle>
                </DialogHeader>
                <Calendar
                    mode="single"
                    month={month}
                    onMonthChange={setMonth}
                    selected={selectedDate}
                    onSelect={onSelectDate}
                    locale={ru}
                    captionLayout="dropdown"
                    startMonth={new Date(1950, 0)}
                    endMonth={new Date(2020, 11)}
                    disabled={(date) => date > new Date()}
                    className="rounded-md border"
                    classNames={{ dropdowns: "flex items-center justify-center gap-2" }}
                    formatters={{
                        formatMonthDropdown: (date) => {
                            const monthName = format(date, "LLLL", { locale: ru })
                            return monthName.charAt(0).toUpperCase() + monthName.slice(1)
                        }
                    }}
                    components={{
                        Dropdown: ({ value, onChange, options }: DropdownProps) => {
                            const selected = options?.find((opt) => opt.value === value)
                            const handleChange = (newValue: string | null) => {
                                if (newValue === null) return
                                const event = { target: { value: newValue } } as React.ChangeEvent<HTMLSelectElement>
                                onChange?.(event)
                            }

                            return (
                                <Select value={value?.toString()} onValueChange={handleChange}>
                                    <SelectTrigger
                                        className="h-8 min-w-23.75 justify-center text-center gap-1.5 px-2.5 rounded-lg border border-slate-200 bg-slate-50/90 hover:bg-slate-100 font-medium shadow-xs z-10 pointer-events-auto transition-colors"
                                        onPointerDown={(e) => e.stopPropagation()}
                                    >
                                        <SelectValue className="text-center">
                                            {selected?.label}
                                        </SelectValue>
                                    </SelectTrigger>
                                    <SelectContent
                                        alignItemWithTrigger={false}
                                        side="bottom"
                                        sideOffset={4}
                                        className="max-h-60 z-100 pointer-events-auto"
                                    >
                                        {options?.map((option) => (
                                            <SelectItem
                                                key={option.value}
                                                value={option.value.toString()}
                                                disabled={option.disabled}
                                                className="justify-center text-center"
                                            >
                                                {option.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )
                        },
                    }}
                />
            </DialogContent>
        </Dialog>
    )
}