import { useState, useCallback, useRef, useEffect, useMemo } from "react"
import { CalendarIcon } from "lucide-react"

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"

import Fuse from "fuse.js"

import { getRightPluralWordForm } from "@/utils/wordle"
import { CalendarModal } from "@/components/pages/Voting/Subparts/CalendarModal"

import type { TEAM } from "@/types/team"
import { type STUDENT, STUDENT_EMPTY } from "@/types/student"
import { useVotingContext } from "@/components/contexts/votingContext"

export function VotingForm() {
    //Setup variables.
    const { setCurrentState } = useVotingContext()
    const [studentsList, setStudentsList] = useState<STUDENT[]>([])
    const [teamsList, setTeamsList] = useState<TEAM[]>([])
    const [requiredTeamsAmmount, setRequiredCommandAmmount] = useState<number>(0)

    //Requesdt setup variables from backend.
    useEffect(() => {
        const fetchInitialData = async () => {
            try {
                const [configResponse, studentsResponse, teamsResponse] = await Promise.all([
                    fetch("api.school550-voting.ru/config", {
                        method: "GET",
                        headers: {
                            Accept: "application/json"
                        }
                    }),
                    fetch("api.school550-voting.ru/students", {
                        method: "GET",
                        headers: {
                            Accept: "application/json"
                        }
                    }),
                    fetch("api.school550-voting.ru/teams", {
                        method: "GET",
                        headers: {
                            Accept: "application/json"
                        }
                    })
                
                ])
                if (!configResponse.ok) throw new Error(`HTTP Error on getting config: ${configResponse.status} ${configResponse.statusText}`)
                if (!studentsResponse.ok) throw new Error(`HTTP Error on getting students: ${studentsResponse.status} ${studentsResponse.statusText}`)
                if (!teamsResponse.ok) throw new Error(`HTTP Error on getting teams: ${teamsResponse.status} ${teamsResponse.statusText}`)

                const [config, studentsData, teamsData] = await Promise.all([
                    configResponse.json(),
                    studentsResponse.json(),
                    teamsResponse.json()
                ])
                
                setRequiredCommandAmmount(config.requiredTeamsCount)
                setStudentsList(studentsData)
                setTeamsList(teamsData)
            } catch (error) { console.error("Error fetching initial data:", error) }
        }
        
        fetchInitialData()
    }, [])

    //Search and lists.
    const sortedTeamsList: TEAM[] = teamsList.toSorted((a, b) => {return (a.teamClass ?? "").localeCompare(b.teamClass, "ru", { numeric: true })})
    const [searchQuery, setSearchQuery] = useState("")
    const studentsFuse = useMemo(() => {
            return new Fuse(studentsList, {
            keys: [{
                name: "fullName",
                getFn: (student) =>[student.familyName, student.primaryName, student.secondaryName].filter(Boolean).join(" ")
            }],
            useExtendedSearch: true,
            ignoreLocation: true,
            threshold: 0
        })
    }, [studentsList])
    const filteredStudentsList = useMemo(() => {
        const cleanQuery = searchQuery.trim();
        if (!cleanQuery) return studentsList;
        return studentsFuse.search(cleanQuery).map((result) => result.item);
    }, [searchQuery, studentsFuse, studentsList])

    //Selected data.
    const [selectedStudent, setSelectedStudent] = useState<STUDENT>(STUDENT_EMPTY)
    const [selectedTeamsIds, setselectedTeamsIds] = useState<number[]>([])
    const isStudentSelected = selectedStudent.studentId !== STUDENT_EMPTY.studentId
    const [birthDate, setBirthDate] = useState<Date | undefined>(undefined)

    //Assits variables and events.
    const onTeamClicked = useCallback((teamId: number) => {
        setselectedTeamsIds((prev) => {
            if (prev.includes(teamId)) {return prev.filter((Id) => Id !== teamId)}
            else {
                if (prev.length >= requiredTeamsAmmount) {return prev}
            }
            return [...prev, teamId]
        })
    }, [requiredTeamsAmmount])
    const studentListDivContainerRef = useRef<HTMLDivElement>(null)
    const [isStudentsContainerOpened, setIsStudentsContainerOpened] = useState(false)
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (!studentListDivContainerRef.current?.contains(event.target as Node)) {
                setIsStudentsContainerOpened(false)
                setSearchQuery(isStudentSelected ? `${selectedStudent.familyName} ${selectedStudent.primaryName} ${selectedStudent.secondaryName}`.trim() : "")
            }
        }

        document.addEventListener("mousedown", handleClickOutside)
        return () => document.removeEventListener("mousedown", handleClickOutside)
    }, [isStudentSelected, selectedStudent])
    const [isCalendarOpen, setIsCalendarOpen] = useState(false)
    
    return (
        <Card className="w-[90vw] max-w-md bg-white rounded-3xl shadow-2xl">
            <CardHeader>
                <CardTitle>{`Выберите себя в списке, а также ${requiredTeamsAmmount} ${getRightPluralWordForm(requiredTeamsAmmount, "команда", "команды", "команд")}`}</CardTitle>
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
                                {filteredStudentsList.length > 0 ? (filteredStudentsList.map((student) => (
                                    <div key={student.studentId} 
                                        className={
                                            `p-2.5 rounded-xl flex justify-between items-center cursor-pointer transition-colors
                                            ${student.studentId === selectedStudent.studentId ? "bg-blue-100/80 text-blue-900": "hover:bg-slate-100"}`
                                        }
                                        onClick={() => {
                                            setSelectedStudent(student)
                                            setSearchQuery(`${student.familyName} ${student.primaryName} ${student.secondaryName}`.trim())
                                            setIsStudentsContainerOpened(false)
                                        }
                                    }>
                                        <label className="flex-1 flex justify-between items-center cursor-pointer">
                                            <span className="font-medium">{`${student.familyName} ${student.primaryName} ${student.secondaryName}`.trim()}</span>
                                            <span className="text-sm text-slate-500">{student.studentClass}</span>
                                        </label>
                                    </div>
                                    ))
                                ) : (
                                    <div className="p-3 text-slate-500 text-center">{studentsList.length === 0 ? "Список учеников пока пуст" : "Ученик не найден"}</div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
                
                {/*Модальное окно календаря*/}
                <div>
                    <Button
                        type="button"
                        variant="outline"
                        className="w-full justify-start text-left font-normal"
                        onClick={() => setIsCalendarOpen(true)}
                    >
                        <CalendarIcon className="mr-2 h-4 w-4 text-slate-500" />
                        {birthDate ? `Дата рождения: ${birthDate.toLocaleDateString("ru-RU")}` : "Выбрать дату рождения"}
                    </Button>
                </div>
                <CalendarModal
                    open={isCalendarOpen}
                    onOpenChange={setIsCalendarOpen}
                    selectedDate={birthDate}
                    onSelectDate={(date) => {
                        setBirthDate(date)
                        setIsCalendarOpen(false)
                    }}
                />

                <h6 className="text-sm text-slate-500">Выбрано команд: {selectedTeamsIds.length}/{requiredTeamsAmmount}</h6>

                {/*Контейнер для списка команд*/}
                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                    <div className="max-h-70 overflow-y-auto custom-scrollbar p-1.5 space-y-1.5">
                        {sortedTeamsList.map((team) => {
                            const isChecked = selectedTeamsIds.includes(team.teamId)

                            return (
                                <div key={team.teamId} 
                                    className={
                                        `p-3 rounded-xl flex items-center gap-3 cursor-pointer transition-colors 
                                        ${isChecked ? "bg-blue-50/80" : "bg-slate-50 hover:bg-slate-100"}`
                                    }
                                    onClick={() => onTeamClicked(team.teamId)}
                                >
                                    <Checkbox checked={isChecked} />
                                    <label className="flex-1 flex justify-between items-center cursor-pointer">
                                        <span className="font-medium">{team.teamName}</span>
                                        <span className="text-sm text-slate-500">{team.teamClass}</span>
                                    </label>
                                </div>
                            )
                        })}
                    </div>
                </div>
                
                <div className="flex flex-wrap gap-3 pt-2">
                    <Button
                        disabled={
                            selectedTeamsIds.length !== requiredTeamsAmmount || 
                            !isStudentSelected ||
                            !birthDate
                        }
                        onClick={() => {setCurrentState("vote_success")}}
                    >
                        Проголосовать (Успех)
                    </Button>
                </div>
            </CardContent>
        </Card>
    )
}