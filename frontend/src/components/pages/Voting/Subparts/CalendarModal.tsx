"use client"

import * as React from "react"

import { cn } from "cn"

import { format } from "date-fns"
import { ru } from "date-fns/locale"
import type { DropdownProps } from "react-day-picker"

import { Calendar } from "@/components/ui/calendar"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

import type { CalendarModalProps } from "@/types/calendar"

export function CalendarModal({ minYear, open, onOpenChange, selectedDate, onSelectDate }: CalendarModalProps) {
    const [month, setMonth] = React.useState<Date>(selectedDate || new Date(Math.max(minYear, 2008), 0))
    const maxDate = new Date(new Date().getFullYear() + 1, 11, 31)

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex flex-col items-center sm:max-w-90">
                <DialogHeader>
                    <DialogTitle>Выберите дату рождения</DialogTitle>
                </DialogHeader>
                <Calendar
                  mode="single"
                  month={month}
                  locale={ru}
                  captionLayout="dropdown"
                  startMonth={new Date(minYear, 0)}
                  endMonth={maxDate}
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
                      function onValueChangeCalendar(newValue: string | null) {
                        if (newValue === null) return
                        const event = { target: { value: newValue } } as React.ChangeEvent<HTMLSelectElement>
                        onChange?.(event)
                      }

                      return (
                        <Select value={value?.toString()} onValueChange={onValueChangeCalendar}>
                          <SelectTrigger
                            className={cn(
                              "h-8 min-w-23.75 justify-center gap-1.5 rounded-lg border px-2.5 text-center",
                              "z-10 border-slate-200 bg-slate-50/90 font-medium shadow-xs hover:bg-slate-100",
                              "pointer-events-auto transition-colors"
                            )}
                            onPointerDown={(e) => e.stopPropagation()}
                          >
                            <SelectValue className="text-center">{selected?.label}</SelectValue>
                          </SelectTrigger>
                          <SelectContent
                            alignItemWithTrigger={false}
                            side="bottom"
                            sideOffset={4}
                            className="pointer-events-auto z-100 max-h-60"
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
                    }
                  }}
                  selected={selectedDate}
                  disabled={{ after: maxDate }}
                  className="rounded-md border"
                  onMonthChange={setMonth}
                  onSelect={onSelectDate}
                />
            </DialogContent>
        </Dialog>
    )
}
