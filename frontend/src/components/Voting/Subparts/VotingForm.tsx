import { useState, useCallback, useRef, useEffect } from "react"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { getRightPluralWordForm } from "@/utils/wordle"
import type { TEAM } from "@/types/team"
import { type STUDENT, STUDENT_EMPTY } from '@/types/student'

const students: STUDENT[] = [
  { id: 1, class: "11А", secondary_name: "Иванов", primary_name: "Иван", has_password: true },
  { id: 2, class: "10Б", secondary_name: "Петрова", primary_name: "Анна", has_password: false },
  { id: 3, class: "11В", secondary_name: "Сидоров", primary_name: "Алексей", has_password: false },
  { id: 4, class: "9А", secondary_name: "Козлова", primary_name: "Мария", has_password: true },
  { id: 5, class: "10А", secondary_name: "Новиков", primary_name: "Дмитрий", has_password: false },
  { id: 6, class: "9Б", secondary_name: "Смирнова", primary_name: "Екатерина", has_password: true },
  { id: 7, class: "11А", secondary_name: "Морозов", primary_name: "Артём", has_password: false },
  { id: 8, class: "10В", secondary_name: "Волкова", primary_name: "Ольга", has_password: true },
  { id: 9, class: "8А", secondary_name: "Лебедев", primary_name: "Максим", has_password: false },
  { id: 10, class: "9В", secondary_name: "Соколова", primary_name: "Дарья", has_password: true },
  { id: 11, class: "11Б", secondary_name: "Попов", primary_name: "Никита", has_password: false },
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
const sortedTeams: TEAM[] = teams.toSorted((a, b) => {
    return a.class.localeCompare(b.class, "ru", {numeric: true})}
)

type Props = {
    onSuccess: () => void
    onError: () => void
}

export function VotingForm({ onSuccess, onError }: Props){
    const [selectedStudent, setSelectedStudent] = useState<STUDENT>(STUDENT_EMPTY)
    const [selectedTeams, setSelectedTeams] = useState<Set<TEAM>>(new Set())

    const [requiredCommandAmmount, setRequiredCommandAmmount] = useState(3)
    const isStudentSelected = selectedStudent.id !== STUDENT_EMPTY.id
    const studentListDivContainerRef = useRef<HTMLDivElement>(null)
    const [enteredPassword, setEnteredPassword] = useState("")

    const [isStudentsContainerOpened, setisStudentsContainerOpened] = useState(false)
    const [searchQuery, setSearchQuery] = useState("")
    const filteredStudents = students.filter(
        student => `${student.primary_name.toLowerCase()} ${student.secondary_name.toLowerCase()}`.includes(searchQuery.toLowerCase())
    )
    const onTeamClicked = useCallback((team: TEAM) => {
        setSelectedTeams((prevSet) => {
            const newSet = new Set(prevSet)
            if(newSet.has(team)){
                newSet.delete(team)
            } else {
                if (newSet.size >= requiredCommandAmmount){return prevSet}
                newSet.add(team)
            }
            return newSet
        })
    }, [requiredCommandAmmount])
    const onClickOutOfStudentsList = (event: MouseEvent) => {
        if (!studentListDivContainerRef.current?.contains(event.target as Node)){
            setisStudentsContainerOpened(false)
            setSearchQuery(`${selectedStudent.primary_name} ${selectedStudent.secondary_name}`)
        }
    }
    useEffect(() => {
	    document.addEventListener('click', onClickOutOfStudentsList)
	    return () => document.removeEventListener('click', onClickOutOfStudentsList)
    }, [selectedStudent])

    return(
        <Card className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl">
            <CardHeader>
                <CardTitle>Пример страницы для голосования</CardTitle>
            </CardHeader>
            <CardContent>
                <h6>Выберите {requiredCommandAmmount} {getRightPluralWordForm(requiredCommandAmmount, "команда", "команды", "команд")}</h6>
                <h6>Выбрано команд: {selectedTeams.size}/{requiredCommandAmmount}</h6>

                <div ref={studentListDivContainerRef} className="relative">
                    <Input placeholder = "Начните вводить ФИО ученика..." value = {searchQuery}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
                    onClick={() => setisStudentsContainerOpened(true)}/>

                    {isStudentsContainerOpened && (
                        <div className="absolute top-full left-0 right-0 mt-2 max-h-70 overflow-y-auto border-2 border-blue-500 rounded-2xl bg-white shadow-lg z-1000">
                            {filteredStudents.length > 0 ? (
                                filteredStudents.map(student => (
                                    <div key={student.id} className="p-3 bg-slate-50 rounded-lg flex justify-between items-center"
                                    onClick={() => {
                                        setSelectedStudent(student)
                                        setSearchQuery(`${student.primary_name} ${student.secondary_name}`)
                                        setisStudentsContainerOpened(false)
                                    }}>
                                        <label className="flex-1">
                                            <span className="font-medium flex-1">{student.primary_name}</span>
                                            <span className="text-sm text-slate-500">{student.secondary_name}</span>
                                        </label>
                                    </div>
                                ))
                            ) : (<div className="p-3 bg-slate-50 rounded-lg flex justify-between items-center">
                                    <span className="font-medium flex-1 text-center">Список учеников пока пуст</span>
                                </div>)
                            }
                        </div>
                    )}
                </div>

                {<div>
                    {sortedTeams.map(team => {
                        return(
                            <div key={team.id} className="p-3 bg-slate-50 rounded-lg flex justify-between items-center" onClick={() => onTeamClicked(team)}>
                                <Checkbox checked={selectedTeams.has(team)}/>
                                <label  className="flex-1">
                                    <span className="font-medium flex-1">{team.name}</span>
                                    <span className="text-sm text-slate-500">{team.class}</span>
                                </label>
                            </div>
                        )
                    })}
                </div>}

                <Button onClick={onSuccess}
                disabled={
                    selectedTeams.size !== requiredCommandAmmount ||
                    !isStudentSelected ||
                    (selectedStudent?.has_password && !enteredPassword)
                }>Проголосовать (Успех)</Button>
                <Button onClick={onError}>Проголосовать (Не успех)</Button>
            </CardContent>
        </Card>
    )
}