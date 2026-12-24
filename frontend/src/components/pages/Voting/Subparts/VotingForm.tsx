import { sameClass } from "@/utils/classMatch"
import { useState, useCallback, useRef, useEffect, useMemo } from "react"
import { CalendarIcon } from "lucide-react"

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"

import { format } from "date-fns"
import Fuse from "fuse.js"

import { getRightPluralWordForm } from "@/utils/wordle"
import { CalendarModal } from "@/components/pages/Voting/Subparts/CalendarModal"
import { publicApi } from "@/api/client"
import { useEvents } from "@/api/useEvents"

import type { TEAM } from "@/types/team"
import { type STUDENT, STUDENT_EMPTY } from "@/types/student"
import { useVotingContext } from "@/components/contexts/votingContext"

function formatStudentFIO(student: STUDENT) {
    return [student.familyName, student.primaryName, student.secondaryName].filter(Boolean).join(" ")
}

const voteErrors = new Map([
    ["OWN_CLASS_FORBIDDEN", "Нельзя голосовать за свой класс. Выберите другую команду."],
    ["INVALID_PASSWORD", "Неверная дата рождения."],
    ["STUDENT_NOT_FOUND", "Ученик не найден. Обновите страницу."],
    ["ALREADY_VOTED", "Этот ученик уже проголосовал."],
    ["INVALID_TEAMS_COUNT", "Изменилось количество команд для выбора. Обновите страницу."],
    ["TEAMS_NOT_FOUND", "Список команд изменился. Обновите страницу."],
    ["VOTING_INACTIVE", "Голосование сейчас недоступно."],
    ["VALIDATION_FAILED", "Проверьте введённые данные."],
    ["SERVER_CONFIG_ERROR", "Ошибка настроек голосования."],
])

export function VotingForm() {
    const [minYear, setMinYear] = useState(1950)
    const [isLoading, setIsLoading] = useState(true)
    const [attempt, setAttempt] = useState(0)
    const { setCurrentState } = useVotingContext()
    const [studentsList, setStudentsList] = useState<STUDENT[]>([])
    const [allowOwnClass, setAllowOwnClass] = useState(true)
    const [teamsList, setTeamsList] = useState<TEAM[]>([])
    const [selectedTeamIds, setSelectedTeamIds] = useState<number[]>([])
    const [requiredTeamsCount, setRequiredTeamsCount] = useState<number>(0)
    const [loadError, setLoadError] = useState("")
    const [submitError, setSubmitError] = useState("")
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [birthDate, setBirthDate] = useState<Date | undefined>(undefined)
    const online = useEvents(event => {
        if (!isSubmitting && ["teams", "settings", "voting", "ready"].includes(event)) {
            setAttempt(value => value + 1)
        }
    })
    useEffect(() => {
        if (online || isSubmitting) return
        const timer = setInterval(() => setAttempt(value => value + 1), 30000)
        return () => clearInterval(timer)
    }, [online, isSubmitting])

    useEffect(() => {
        const controller = new AbortController()
        const { signal } = controller
        const options = { init: { signal } }
        let disposed = false
        const timer = setTimeout(() => controller.abort(), 6000)

        async function fetchInitialData() {
            try {
                const configResponse = await publicApi.config.$get({}, options)
                if (!configResponse.ok) throw new Error("CONFIG_LOAD_FAILED")
                const config = await configResponse.json()
                signal.throwIfAborted()
                if (!config.isActive) {
                    setCurrentState("disabled")
                    return
                }

                const [students, teams, calendar] = await Promise.all([
                    publicApi.students.$get({}, options),
                    publicApi.teams.$get({}, options),
                    publicApi.calendar.$get({}, options)
                ])
                if (!students.ok || !teams.ok || !calendar.ok) throw new Error("DATA_LOAD_FAILED")
                const [studentsData, teamsData, calendarData] = await Promise.all([
                    students.json(), teams.json(), calendar.json()
                ])
                signal.throwIfAborted()
                setMinYear(calendarData.minYear ?? 1950)
                setRequiredTeamsCount(config.requiredTeamsCount)
                setAllowOwnClass(config.allowOwnClass !== false)
                setStudentsList(studentsData)
                setTeamsList(teamsData)
                setSelectedTeamIds(ids => ids.filter(id => teamsData.some(team => team.teamId === id)).slice(0, config.requiredTeamsCount))
                setLoadError("")
            } catch (error) {
                if (disposed) return
                console.error(signal.aborted ? "LOAD_TIMEOUT" : "LOAD_FAILED", error)
                setLoadError(signal.aborted ? "Сервер не ответил за 6 секунд." : "Не удалось загрузить данные для голосования.")
            } finally {
                clearTimeout(timer)
                if (!disposed) setIsLoading(false)
            }
        }

        void fetchInitialData()
        return () => {
            disposed = true
            clearTimeout(timer)
            controller.abort()
        }
    }, [setCurrentState, attempt])

    const submitVote = async () => {
        if (isSubmitting || !birthDate) return
        setIsStudentsContainerOpened(false)
        setIsSubmitting(true)
        setSubmitError("")

        try {
            const response = await publicApi.vote.$post({
                json: {
                    studentId: selectedStudent.studentId,
                    password: format(birthDate, "yyyy-MM-dd"),
                    teamIds: selectedTeamIds
                }
            }, { init: { signal: AbortSignal.timeout(6000) } })

            if (!response.ok) {
                const body: unknown = await response.json().catch(() => null)
                const code = body && typeof body === "object" && "code" in body && typeof body.code === "string"
                    ? body.code : "UNKNOWN_ERROR"
                console.error("VOTE_FAILED", code, response.status)
                if (code === "INTERNAL_ERROR" || code === "UNKNOWN_ERROR") {
                    setCurrentState("vote_error")
                    return
                }
                setSubmitError(voteErrors.get(code) ?? "Не удалось записать голос. Попробуйте позже.")
                return
            }

            const result: unknown = await response.json().catch(() => null)
            const recorded = result && typeof result === "object" && "ok" in result && result.ok === true
            setCurrentState(recorded ? "vote_success" : "vote_error")
        } catch (error) {
            console.error("VOTE_NETWORK_ERROR", error)
            setSubmitError("Не удалось подтвердить запись голоса. Проверьте подключение.")
        } finally {
            setIsSubmitting(false)
        }
    }

    //Search and lists.
    const sortedTeamsList = useMemo(() => teamsList.toSorted((a, b) =>
        a.teamClass.localeCompare(b.teamClass, "ru", { numeric: true })
    ), [teamsList])
    const [searchQuery, setSearchQuery] = useState("")
    const studentsFuse = useMemo(() => {
        return new Fuse(studentsList, {
            keys: [{
                name: "fullName",
                getFn: formatStudentFIO
            }],
            useExtendedSearch: true,
            shouldSort: false,
            ignoreLocation: true,
            threshold: 0
        })
    }, [studentsList])
    const filteredStudentsList = useMemo(() => {
        const cleanQuery = searchQuery.trim()
        if (!cleanQuery) return studentsList
        return studentsFuse.search(cleanQuery).map((result) => result.item)
    }, [searchQuery, studentsFuse, studentsList])

    //Selected data.
    const [selectedStudent, setSelectedStudent] = useState<STUDENT>(STUDENT_EMPTY)
    const isStudentSelected = selectedStudent.studentId !== STUDENT_EMPTY.studentId

    const ownTeams = !allowOwnClass && isStudentSelected
        ? teamsList.filter(t => sameClass(selectedStudent.studentClass, t.teamClass)).map(t => t.teamId)
        : []
    if (selectedTeamIds.some(id => ownTeams.includes(id))) {
        setSelectedTeamIds(selectedTeamIds.filter(id => !ownTeams.includes(id)))
    }

    // Selection handlers.
    const onTeamClicked = useCallback((teamId: number) => {
        setSubmitError("")
        setSelectedTeamIds((prev) => {
            if (prev.includes(teamId)) return prev.filter(id => id !== teamId)
            if (prev.length >= requiredTeamsCount) return prev
            return [...prev, teamId]
        })
    }, [requiredTeamsCount])
    const studentListDivContainerRef = useRef<HTMLDivElement>(null)
    const [isStudentsContainerOpened, setIsStudentsContainerOpened] = useState(false)
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (!studentListDivContainerRef.current?.contains(event.target as Node)) {
                setIsStudentsContainerOpened(false)
                setSearchQuery(isStudentSelected ? formatStudentFIO(selectedStudent) : "")
            }
        }

        document.addEventListener("mousedown", handleClickOutside)
        return () => document.removeEventListener("mousedown", handleClickOutside)
    }, [isStudentSelected, selectedStudent])
    const [isCalendarOpen, setIsCalendarOpen] = useState(false)

    if (isLoading || loadError) {
        return (
            <Card className="w-[90vw] max-w-md bg-white rounded-3xl shadow-2xl">
                <CardContent className="space-y-4 text-center">
                    {isLoading ? <p role="status">Загружаем данные для голосования…</p> : (
                        <>
                            <p role="alert">{loadError}</p>
                            <Button onClick={() => {
                                setLoadError("")
                                setIsLoading(true)
                                setAttempt(value => value + 1)
                            }}>Попробовать снова</Button>
                        </>
                    )}
                </CardContent>
            </Card>
        )
    }

    return (
        <Card className="w-[90vw] max-w-md bg-white rounded-3xl shadow-2xl">
            <CardHeader>
                <CardTitle>{`Выберите участника и отметьте ${requiredTeamsCount} ${getRightPluralWordForm(requiredTeamsCount, "номер", "номера", "номеров")}`}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4" inert={isSubmitting} aria-busy={isSubmitting}>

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
                                            setBirthDate(undefined)
                                            setSubmitError("")
                                            setSearchQuery(formatStudentFIO(student))
                                            setIsStudentsContainerOpened(false)
                                        }
                                    }>
                                        <label className="flex-1 flex justify-between items-center cursor-pointer">
                                            <span className="font-medium">{formatStudentFIO(student)}</span>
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
                        {birthDate ? `Дата рождения: ${format(birthDate, "dd.MM.yyyy")}` : "Выбрать дату рождения"}
                    </Button>
                </div>
                <CalendarModal
                    minYear={minYear}
                    open={isCalendarOpen}
                    onOpenChange={setIsCalendarOpen}
                    selectedDate={birthDate}
                    onSelectDate={(date) => {
                        setSubmitError("")
                        setBirthDate(date)
                        setIsCalendarOpen(false)
                    }}
                />

                {/*Контейнер для списка команд*/}
                {ownTeams.length > 0 && (
                    <p className="text-sm text-slate-600">Голосовать за свой класс нельзя.</p>
                )}
                {teamsList.length - ownTeams.length < requiredTeamsCount && (
                    <p role="alert" className="text-sm text-red-600">Недостаточно доступных команд. Обратитесь к организатору.</p>
                )}
                <h6 className="text-sm text-slate-500">Выбрано команд: {selectedTeamIds.length}/{requiredTeamsCount}</h6>
                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                    <div className="max-h-70 overflow-y-auto custom-scrollbar p-1.5 space-y-1.5">
                        {sortedTeamsList.map((team) => {
                            const isChecked = selectedTeamIds.includes(team.teamId)
                            const own = ownTeams.includes(team.teamId)

                            return (
                                <div key={team.teamId}
                                    className={
                                        `p-3 rounded-xl flex items-center gap-3 transition-colors ${own ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
                                        ${isChecked ? "bg-blue-50/80" : "bg-slate-50 hover:bg-slate-100"}`
                                    }
                                    onClick={own ? undefined : () => onTeamClicked(team.teamId)}
                                >
                                    <Checkbox checked={isChecked} disabled={own} />
                                    <label className="flex-1 flex justify-between items-center cursor-inherit">
                                        <span className="font-medium">{team.teamName}</span>
                                        <span className="text-sm text-slate-500">{team.teamClass}{own && " · ваш класс"}</span>
                                    </label>
                                </div>
                            )
                        })}
                    </div>
                </div>

                {submitError && <p role="alert" className="text-sm text-red-600">{submitError}</p>}

                <div className="w-full flex flex-wrap gap-3 pt-2 justify-center">
                    <Button
                        className="w-4/5 min-w-50 h-12 text-base"
                        disabled={
                            selectedTeamIds.length !== requiredTeamsCount ||
                            !isStudentSelected ||
                            !birthDate ||
                            isSubmitting
                        }
                        onClick={submitVote}
                    >
                        {isSubmitting ? "Отправка..." : "Проголосовать"}
                    </Button>
                    <p className="text-xs text-slate-500 text-center">
                        Нажимая "Далее", вы соглашаетесь с условиями, изложенными в{" "}
                        <a
                            href="user_agreement.pdf"
                            className="text-(--primary-color) underline font-semibold hover:text-(--primary-dark)"
                            target="_blank"
                        >
                            пользовательском соглашении
                        </a>
                    </p>
                </div>
            </CardContent>
        </Card>
    )
}
