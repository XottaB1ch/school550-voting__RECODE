import { useState, useCallback, useRef, useEffect } from "react"

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"

import { getRightPluralWordForm } from "@/utils/wordle"
import { setCookie } from "@/utils/cookies_pack"

import type { TEAM } from "@/types/team"
import { type STUDENT, STUDENT_EMPTY } from "@/types/student"

import { useVotingContext } from "@/components/contexts/votingContext"

const students: STUDENT[] = [
    { id: 1, class: "11А", secondary_name: "Иванов", primary_name: "Иван" },
    { id: 2, class: "10Б", secondary_name: "Петрова", primary_name: "Анна" },
    { id: 3, class: "11В", secondary_name: "Сидоров", primary_name: "Алексей" },
    { id: 4, class: "9А", secondary_name: "Козлова", primary_name: "Мария" },
    { id: 5, class: "10А", secondary_name: "Новиков", primary_name: "Дмитрий" },
    { id: 6, class: "9Б", secondary_name: "Смирнова", primary_name: "Екатерина" },
    { id: 7, class: "11А", secondary_name: "Морозов", primary_name: "Артём" },
    { id: 8, class: "10В", secondary_name: "Волкова", primary_name: "Ольга" },
    { id: 9, class: "8А", secondary_name: "Лебедев", primary_name: "Максим" },
    { id: 10, class: "9В", secondary_name: "Соколова", primary_name: "Дарья" },
    { id: 11, class: "11Б", secondary_name: "Попов", primary_name: "Никита" },
]

const teams: TEAM[] = [
    { id: 1, name: "Группа 3", class: "67Ц" },
    { id: 2, name: "Группа 1", class: "12А" },
    { id: 3, name: "Группа 3", class: "68Ц" },
    { id: 4, name: "Группа 3", class: "67X" },
    { id: 5, name: "Группа 4", class: "228Г" },
    { id: 6, name: "Группа 2", class: "15Б" },
    { id: 7, name: "Группа 1", class: "14А" },
    { id: 8, name: "Группа 2", class: "19Б" },
    { id: 9, name: "Группа 4", class: "230Г" },
    { id: 10, name: "Группа 3", class: "71Ц" },
    { id: 11, name: "Группа 1", class: "18А" },
    { id: 12, name: "Группа 2", class: "24Б" },
]

const sortedTeams: TEAM[] = teams.toSorted((a, b) => {return a.class.localeCompare(b.class, "ru", { numeric: true })})

export function VotingForm() {
    const [selectedStudent, setSelectedStudent] = useState<STUDENT>(STUDENT_EMPTY)
    const [selectedTeamsIds, setselectedTeamsIds] = useState<number[]>([])
    const [requiredCommandAmmount, setRequiredCommandAmmount] = useState(3)
    const isStudentSelected = selectedStudent.id !== STUDENT_EMPTY.id

    const [searchQuery, setSearchQuery] = useState("")
    const filteredStudents = students.filter((student) => {
        const query = searchQuery.toLowerCase().trim();
        const fullName = `${student.primary_name} ${student.secondary_name}`.toLowerCase()
        const fullNameReversed = `${student.secondary_name} ${student.primary_name}`.toLowerCase()
        return fullName.includes(query) || fullNameReversed.includes(query)
    })

    const { setCurrentState } = useVotingContext()

    const onTeamClicked = useCallback((teamId: number) => {
        setselectedTeamsIds((prev) => {
            if (prev.includes(teamId)) {return prev.filter((Id) => Id !== teamId)}
            else {
                if (prev.length >= requiredCommandAmmount) {return prev}
            }
            return [...prev, teamId]
        })
    }, [requiredCommandAmmount])

    const [isStudentsContainerOpened, setIsStudentsContainerOpened] = useState(false)
    const studentListDivContainerRef = useRef<HTMLDivElement>(null)
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (!studentListDivContainerRef.current?.contains(event.target as Node)) {
                setIsStudentsContainerOpened(false)
                setSearchQuery(isStudentSelected ? `${selectedStudent.primary_name} ${selectedStudent.secondary_name}` : "")
            }
        }

        document.addEventListener("mousedown", handleClickOutside)
        return () => document.removeEventListener("mousedown", handleClickOutside)
    }, [isStudentSelected, selectedStudent])

    return (
        <Card className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl">
            <CardHeader>
                <CardTitle>{`Выберите ${requiredCommandAmmount} ${getRightPluralWordForm(requiredCommandAmmount, "команда", "команды", "команд")}`}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                {/*Контейнер для поля ввода ФИО ученика и списка учеников*/}
                <div className="relative" ref={studentListDivContainerRef}>
                    <Input placeholder="Начните вводить ФИО ученика..." value={searchQuery}
                        onClick={() => setIsStudentsContainerOpened(true)}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                            setSearchQuery(e.target.value)
                            setIsStudentsContainerOpened(true)
                        }
                    }/>
                    {isStudentsContainerOpened && (
                        <div className="absolute top-full left-0 right-0 mt-2 border border-slate-200 rounded-2xl bg-white shadow-lg z-50 overflow-hidden">
                            <div className="max-h-70 overflow-y-auto custom-scrollbar p-1.5 space-y-1">
                                {filteredStudents.length > 0 ? (filteredStudents.map((student) => (
                                    <div key={student.id} 
                                        className={
                                            `p-2.5 rounded-xl flex justify-between items-center cursor-pointer transition-colors
                                            ${student.id === selectedStudent.id ? "bg-blue-100/80 text-blue-900": "hover:bg-slate-100"}`
                                        }
                                        onClick={() => {
                                            setSelectedStudent(student)
                                            setSearchQuery(`${student.primary_name} ${student.secondary_name}`)
                                            setIsStudentsContainerOpened(false)
                                        }
                                    }>
                                        <label className="flex-1 flex justify-between items-center cursor-pointer">
                                            <span className="font-medium">{student.primary_name} {student.secondary_name}</span>
                                            <span className="text-sm text-slate-500">{student.class}</span>
                                        </label>
                                    </div>
                                    ))
                                ) : (
                                    <div className="p-3 text-slate-500 text-center">{students.length === 0 ? "Список учеников пока пуст" : "Ученик не найден"}</div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                <h6 className="text-sm text-slate-500">Выбрано команд: {selectedTeamsIds.length}/{requiredCommandAmmount}</h6>

                {/*Контейнер для списка команд*/}
                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                    <div className="max-h-70 overflow-y-auto custom-scrollbar p-1.5 space-y-1.5">
                        {sortedTeams.map((team) => {
                            const isChecked = selectedTeamsIds.includes(team.id)

                            return (
                                <div key={team.id} 
                                    className={
                                        `p-3 rounded-xl flex items-center gap-3 cursor-pointer transition-colors 
                                        ${isChecked ? "bg-blue-50/80" : "bg-slate-50 hover:bg-slate-100"}`
                                    }
                                    onClick={() => onTeamClicked(team.id)}
                                >
                                    <Checkbox checked={isChecked} />
                                    <label className="flex-1 flex justify-between items-center cursor-pointer">
                                        <span className="font-medium">{team.name}</span>
                                        <span className="text-sm text-slate-500">{team.class}</span>
                                    </label>
                                </div>
                            )
                        })}
                    </div>
                </div>
                <div className="flex flex-wrap gap-3 pt-2">
                    <Button
                        disabled={selectedTeamsIds.length !== requiredCommandAmmount || !isStudentSelected}
                        onClick={() => {
                                setCookie("is_user_voted", "true", {lifeTime: 30 * 24 * 60 * 60, sameSite: "Lax", domain: "GLOBAL"})
                                setCurrentState("vote_success")
                            }
                        }
                    >
                        Проголосовать (Успех)
                    </Button>
                    <Button variant="outline" onClick={() => setCurrentState("vote_error")}>Проголосовать (Не успех)</Button>
                </div>
            </CardContent>
        </Card>
    )
}