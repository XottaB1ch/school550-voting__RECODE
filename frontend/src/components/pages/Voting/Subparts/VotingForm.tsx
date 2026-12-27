import { useState, useCallback, useRef, useEffect, useMemo } from "react"

import { cn } from "cn"
import { CalendarIcon } from "lucide-react"
import { format } from "date-fns"
import Fuse from "fuse.js"

import { publicApi } from "@/api/client"
import { useEvents } from "@/api/useEvents"
import { useVotingContext } from "@/components/contexts/votingContext"

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { CalendarModal } from "./CalendarModal"
import { type Student, STUDENT_EMPTY } from "@/types/student"

import { sameClass } from "@/utils/classMatch"
import { getRightPluralWordForm } from "@/utils/pluralize"

import type { Team } from "@/types/team"

function formatStudentFIO(student: Student) {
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
    ["SERVER_CONFIG_ERROR", "Ошибка настроек голосования."]
])

export function VotingForm() {
    const { setCurrentState } = useVotingContext()
    const [minYear, setMinYear] = useState(1950)
    const [isLoading, setIsLoading] = useState(true)
    const [attempt, setAttempt] = useState(0)
    const [studentsList, setStudentsList] = useState<Student[]>([])
    const [allowOwnClass, setAllowOwnClass] = useState(true)
    const [teamsList, setTeamsList] = useState<Team[]>([])
    const [selectedTeamIds, setSelectedTeamIds] = useState<number[]>([])
    const [requiredTeamsCount, setRequiredTeamsCount] = useState<number>(0)
    const [loadError, setLoadError] = useState("")
    const [submitError, setSubmitError] = useState("")
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [birthDate, setBirthDate] = useState<Date | undefined>(undefined)
    const [searchQuery, setSearchQuery] = useState("")
    const [selectedStudent, setSelectedStudent] = useState<Student>(STUDENT_EMPTY)
    const [isStudentListOpen, setStudentListOpen] = useState(false)
    const [isCalendarOpen, setIsCalendarOpen] = useState(false)
    const studentListRef = useRef<HTMLDivElement>(null)
    const online = useEvents((event) => {
        if (!isSubmitting && ["teams", "settings", "voting", "ready"].includes(event)) {
            setAttempt((value) => value + 1)
        }
    })
    const sortedTeamsList = useMemo(
        () => teamsList.toSorted((a, b) => a.teamClass.localeCompare(b.teamClass, "ru", { numeric: true })),
        [teamsList]
    )
    const studentsFuse = useMemo(() => {
        return new Fuse(studentsList, {
            keys: [
                {
                    name: "fullName",
                    getFn: formatStudentFIO
                }
            ],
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
    const isStudentSelected = selectedStudent.studentId !== STUDENT_EMPTY.studentId
    const ownTeams =
        !allowOwnClass && isStudentSelected
            ? teamsList.filter((t) => sameClass(selectedStudent.studentClass, t.teamClass)).map((t) => t.teamId)
            : []
    if (selectedTeamIds.some((id) => ownTeams.includes(id))) {
        setSelectedTeamIds(selectedTeamIds.filter((id) => !ownTeams.includes(id)))
    }
    const onClickTeam = useCallback(
        (teamId: number) => {
            setSubmitError("")
            setSelectedTeamIds((prev) => {
                if (prev.includes(teamId)) return prev.filter((id) => id !== teamId)
                if (prev.length >= requiredTeamsCount) return prev
                return [...prev, teamId]
            })
        },
        [requiredTeamsCount]
    )

    async function onClickVote() {
        if (isSubmitting || !birthDate) return
        setStudentListOpen(false)
        setIsSubmitting(true)
        setSubmitError("")

        try {
            const response = await publicApi.vote.$post(
                {
                    json: {
                        studentId: selectedStudent.studentId,
                        password: format(birthDate, "yyyy-MM-dd"),
                        teamIds: selectedTeamIds
                    }
                },
                { init: { signal: AbortSignal.timeout(6000) } }
            )

            if (!response.ok) {
                const body: unknown = await response.json().catch(() => null)
                const code =
                    body && typeof body === "object" && "code" in body && typeof body.code === "string"
                        ? body.code
                        : "UNKNOWN_ERROR"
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

    function onClickRetry() {
        setLoadError("")
        setIsLoading(true)
        setAttempt((value) => value + 1)
    }

    function onSelectDate(date: Date | undefined) {
        setSubmitError("")
        setBirthDate(date)
        setIsCalendarOpen(false)
    }

    function onClickStudent(student: Student) {
        setSelectedStudent(student)
        setBirthDate(undefined)
        setSubmitError("")
        setSearchQuery(formatStudentFIO(student))
        setStudentListOpen(false)
    }

    function onChangeSearch(e: React.ChangeEvent<HTMLInputElement>) {
        setSearchQuery(e.target.value)
        setStudentListOpen(true)
    }

    useEffect(() => {
        if (online || isSubmitting) return
        const timer = setInterval(() => setAttempt((value) => value + 1), 30000)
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
                    students.json(),
                    teams.json(),
                    calendar.json()
                ])
                signal.throwIfAborted()
                setMinYear(calendarData.minYear ?? 1950)
                setRequiredTeamsCount(config.requiredTeamsCount)
                setAllowOwnClass(config.allowOwnClass !== false)
                setStudentsList(studentsData)
                setTeamsList(teamsData)
                setSelectedTeamIds((ids) =>
                    ids.filter((id) => teamsData.some((team) => team.teamId === id)).slice(0, config.requiredTeamsCount)
                )
                setLoadError("")
            } catch (error) {
                if (disposed) return
                console.error(signal.aborted ? "LOAD_TIMEOUT" : "LOAD_FAILED", error)
                setLoadError(
                    signal.aborted ? "Сервер не ответил за 6 секунд." : "Не удалось загрузить данные для голосования."
                )
            } finally {
                clearTimeout(timer)
                if (!disposed) {
                    setIsLoading(false)
                }
            }
        }

        void fetchInitialData()
        return () => {
            disposed = true
            clearTimeout(timer)
            controller.abort()
        }
    }, [setCurrentState, attempt])

    useEffect(() => {
        function onMouseDownOutside(event: MouseEvent) {
            if (!studentListRef.current?.contains(event.target as Node)) {
                setStudentListOpen(false)
                setSearchQuery(isStudentSelected ? formatStudentFIO(selectedStudent) : "")
            }
        }

        document.addEventListener("mousedown", onMouseDownOutside)
        return () => document.removeEventListener("mousedown", onMouseDownOutside)
    }, [isStudentSelected, selectedStudent])

    if (isLoading || loadError) {
        return (
            <Card className="w-[90vw] max-w-md rounded-3xl bg-white shadow-2xl">
                <CardContent className="space-y-4 text-center">
                    {isLoading ? (
                        <p role="status">Загружаем данные для голосования…</p>
                    ) : (
                        <>
                            <p role="alert">{loadError}</p>
                            <Button onClick={onClickRetry}>Попробовать снова</Button>
                        </>
                    )}
                </CardContent>
            </Card>
        )
    }

    return (
        <Card className="w-[90vw] max-w-md rounded-3xl bg-white shadow-2xl">
            <CardHeader>
                <CardTitle>{`Выберите участника и отметьте ${requiredTeamsCount} ${getRightPluralWordForm(requiredTeamsCount, "номер", "номера", "номеров")}`}</CardTitle>
            </CardHeader>
            <CardContent
              inert={isSubmitting}
              aria-busy={isSubmitting}
              className="space-y-4"
            >
                <div ref={studentListRef} className="relative">
                    <Input
                      value={searchQuery}
                      placeholder="Начните вводить ФИО ученика..."
                      onClick={() => setStudentListOpen(true)}
                      onChange={onChangeSearch}
                    />
                    {isStudentListOpen && (
                        <div
                          className={cn(
                            "absolute top-full right-0 left-0 mt-2 rounded-2xl border border-slate-200",
                            "z-50 overflow-hidden bg-white shadow-lg"
                          )}
                        >
                            <div className="custom-scrollbar max-h-70 space-y-1 overflow-y-auto p-1.5">
                                {filteredStudentsList.length > 0 ? (
                                    filteredStudentsList.map((student) => (
                                        <div
                                          key={student.studentId}
                                          className={cn(
                                            "flex cursor-pointer items-center justify-between rounded-xl p-2.5 transition-colors",
                                            student.studentId === selectedStudent.studentId
                                              ? "bg-blue-100/80 text-blue-900"
                                              : "hover:bg-slate-100"
                                          )}
                                          onClick={() => onClickStudent(student)}
                                        >
                                            <label className="flex flex-1 cursor-pointer items-center justify-between">
                                                <span className="font-medium">{formatStudentFIO(student)}</span>
                                                <span className="text-sm text-slate-500">{student.studentClass}</span>
                                            </label>
                                        </div>
                                    ))
                                ) : (
                                    <div className="p-3 text-center text-slate-500">
                                        {studentsList.length === 0 ? "Список учеников пока пуст" : "Ученик не найден"}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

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
                  selectedDate={birthDate}
                  open={isCalendarOpen}
                  onOpenChange={setIsCalendarOpen}
                  onSelectDate={onSelectDate}
                />

                {ownTeams.length > 0 && <p className="text-sm text-slate-600">Голосовать за свой класс нельзя.</p>}
                {teamsList.length - ownTeams.length < requiredTeamsCount && (
                    <p role="alert" className="text-sm text-red-600">
                        Недостаточно доступных команд. Обратитесь к организатору.
                    </p>
                )}
                <h6 className="text-sm text-slate-500">
                    Выбрано команд: {selectedTeamIds.length}/{requiredTeamsCount}
                </h6>
                <div className="overflow-hidden rounded-2xl border border-slate-200">
                    <div className="custom-scrollbar max-h-70 space-y-1.5 overflow-y-auto p-1.5">
                        {sortedTeamsList.map((team) => {
                            const isChecked = selectedTeamIds.includes(team.teamId)
                            const own = ownTeams.includes(team.teamId)

                            return (
                                <div
                                  key={team.teamId}
                                  className={cn(
                                    "flex items-center gap-3 rounded-xl p-3 transition-colors",
                                    own ? "cursor-not-allowed opacity-50" : "cursor-pointer",
                                    isChecked ? "bg-blue-50/80" : "bg-slate-50 hover:bg-slate-100"
                                  )}
                                  onClick={own ? undefined : () => onClickTeam(team.teamId)}
                                >
                                    <Checkbox checked={isChecked} disabled={own} />
                                    <label className="cursor-inherit flex flex-1 items-center justify-between">
                                        <span className="font-medium">{team.teamName}</span>
                                        <span className="text-sm text-slate-500">
                                            {team.teamClass}
                                            {own && " · ваш класс"}
                                        </span>
                                    </label>
                                </div>
                            )
                        })}
                    </div>
                </div>

                {submitError && (
                    <p role="alert" className="text-sm text-red-600">
                        {submitError}
                    </p>
                )}

                <div className="flex w-full flex-wrap justify-center gap-3 pt-2">
                    <Button
                      disabled={
                        selectedTeamIds.length !== requiredTeamsCount ||
                        !isStudentSelected ||
                        !birthDate ||
                        isSubmitting
                      }
                      className="h-12 w-4/5 min-w-50 text-base"
                      onClick={onClickVote}
                    >
                        {isSubmitting ? "Отправка..." : "Проголосовать"}
                    </Button>
                    <p className="text-center text-xs text-slate-500">
                        Нажимая "Далее", вы соглашаетесь с условиями, изложенными в{" "}
                        <a
                          href="user_agreement.pdf"
                          target="_blank"
                          className="font-semibold text-(--primary-color) underline hover:text-(--primary-dark)"
                        >
                            пользовательском соглашении
                        </a>
                    </p>
                </div>
            </CardContent>
        </Card>
    )
}
