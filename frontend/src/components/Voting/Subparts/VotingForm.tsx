import { useState, useCallback } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { get_right_plural_word_form } from "@/utils/wordle";
import type { TEAM } from "@/types/team";
import { type STUDENT, STUDENT_EMPTY } from '@/types/student';

const students: STUDENT[] = [//MUSST TO GET FROM SERVER. REDRAW PAGEF WHEN CHANGE.
    { id: 1, class: "11А", secondary_name: "Иванов", primary_name: "Иван", has_password: true},
    { id: 2, class: "10Б", secondary_name: "Петрова", primary_name: "Анна", has_password: false},
    { id: 3, class: "11В", secondary_name: "Сидоров", primary_name: "Алексей", has_password: false},
    { id: 4, class: "9А", secondary_name: "Козлова", primary_name: "Мария", has_password: true},
    { id: 5, class: "10А", secondary_name: "Новиков", primary_name: "Дмитрий", has_password: false},
];
const teams: TEAM[] = [
    {id: 1, name: "Группа 3", class: "67Ц"},
    {id: 2, name: "Группа 1", class: "12А"},
    {id: 3, name: "Группа 3", class: "68Ц"},
    {id: 4, name: "Группа 3", class: "67X"},
    {id: 5, name: "Группа 4", class: "228Г"},
    {id: 6, name: "Группа 2", class: "15Б"},
];
const sortedTeams: TEAM[] = teams.toSorted((a, b) => {
    return a.class.localeCompare(b.class, "ru", {numeric: true});}
);

type Props = {
    onSuccess: () => void;
    onError: () => void;
};

export function VotingForm({ onSuccess, onError }: Props){
    const [requiredCommandAmmount, setRequiredCommandAmmount] = useState(3);//MUSST TO GET FROM SERVER. REDRAW PAGEF WHEN CHANGE.
    const [selectedStudent, setSelectedStudent] = useState<STUDENT>(STUDENT_EMPTY);
    const isStudentSelected = selectedStudent.id !== STUDENT_EMPTY.id;
    const [selectedTeamIds, setSelectedTeamIds] = useState<Set<number>>(new Set());
    const [enteredPassword, setEnteredPassword] = useState("");

    const [searchQuery, setSearchQuery] = useState("");
    const filteredStudents = students.filter(
        student => `${student.primary_name.toLowerCase()} ${student.secondary_name.toLowerCase()}`.includes(searchQuery.toLowerCase())
    );
    const onTeamClicked = useCallback((teamId: number) => {
        setSelectedTeamIds((prevSet) => {
            const newSet = new Set(prevSet);
            if(newSet.has(teamId)){
                newSet.delete(teamId);
            } else {
                if (newSet.size >= requiredCommandAmmount) {
                    return prevSet;
                }
                newSet.add(teamId);
            }
            return newSet;
        });
    }, [])

    return(
        <Card className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl">
            <CardHeader>
                <CardTitle>Пример страницы для голосования</CardTitle>
            </CardHeader>
            <CardContent>
                <h6>Выберите {requiredCommandAmmount} {get_right_plural_word_form(requiredCommandAmmount, "Команда", "Команды", "Команд")}</h6>
                <h6>Выбрано команд: {selectedTeamIds.size}/{requiredCommandAmmount}</h6>
                <Input placeholder = "Начните вводить ФИО ученика..." value = {searchQuery} 
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
                onClick={() => setSearchQuery("")}/>
                {
                <div>
                    {sortedTeams.map(team => {
                        return(
                            <div key={team.id} className="p-3 bg-slate-50 rounded-lg flex justify-between items-center" onClick={() => onTeamClicked(team.id)}>
                                <Checkbox id={`team-checkbox-${team.id}`} checked={selectedTeamIds.has(team.id)}/>
                                <label htmlFor={`team-checkbox-${team.id}`} className="flex-1">
                                    <span className="font-medium flex-1">{`${team.name}`}</span>
                                    <span className="text-sm text-slate-500">{team.class}</span>
                                </label>
                            </div>
                        );
                    })}
                </div>
                }
            

                <Button onClick={onSuccess}
                disabled={
                    selectedTeamIds.size !== requiredCommandAmmount ||
                    !isStudentSelected ||
                    (selectedStudent?.has_password && !enteredPassword)
                }>Проголосовать (Успех)</Button>
                <Button onClick={onError}>Проголосовать (Не успех)</Button>
            </CardContent>
        </Card>
    )
}