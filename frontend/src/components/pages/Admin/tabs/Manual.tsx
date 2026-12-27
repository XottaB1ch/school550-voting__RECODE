import { useState } from "react"

import { cn } from "cn"
import { useQuery } from "@tanstack/react-query"

import { adminApi, publicApi } from "@/api/client"
import { useAdmin } from "@/components/pages/Admin/shared/context"
import { read, timeout } from "@/components/pages/Admin/shared/api"

import { Action, Confirm, Panel, AdminInput, AdminSelect, Hint, PanelTitle } from "@/components/pages/Admin/shared/ui"

import { sameClass } from "@/utils/classMatch"

import type { StudentItem } from "@/types/api"

function fullName(s: StudentItem) {
    return (
        [s.familyName, s.primaryName, s.secondaryName].filter(Boolean).join(" ") +
        " · " +
        s.studentClass +
        " · ID " +
        s.studentId
    )
}

type StudentPickerProps = {
    students: StudentItem[]
    onSelect: (id: number | null) => void
}

function StudentPicker({ students, onSelect }: StudentPickerProps) {
    const [text, setText] = useState("")
    const [isOpen, setOpen] = useState(false)
    const [index, setIndex] = useState(0)
    const [isPicked, setPicked] = useState(false)
    const matches = students.filter((s) => isPicked || fullName(s).toLowerCase().includes(text.trim().toLowerCase()))

    function selectStudent(student: StudentItem) {
        setText(fullName(student))
        setPicked(true)
        onSelect(student.studentId)
        setOpen(false)
    }

    function onKeyDownSearch(e: React.KeyboardEvent<HTMLInputElement>) {
        if (e.key === "Escape") {
            setOpen(false)
        }
        if (e.key === "Enter" && isOpen) {
            e.preventDefault()
            if (matches[index]) {
                selectStudent(matches[index])
            }
        }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault()
            setOpen(true)
            const next = Math.max(0, Math.min(matches.length - 1, index + (e.key === "ArrowUp" ? -1 : 1)))
            setIndex(next)
            document.getElementById("option-" + next)?.scrollIntoView({ block: "nearest" })
        }
    }

    function onChangeSearch(e: React.ChangeEvent<HTMLInputElement>) {
        setPicked(false)
        onSelect(null)
        setText(e.target.value)
        setIndex(0)
        setOpen(true)
    }

    function onFocusSearch(e: React.FocusEvent<HTMLInputElement>) {
        setOpen(true)
        e.target.select()
    }

    return (
        <div className="relative grid gap-2">
            <label htmlFor="student">Ученик</label>
            <AdminInput
              id="student"
              role="combobox"
              value={text}
              placeholder="Фамилия, имя, класс или ID"
              autoComplete="off"
              required
              aria-controls="matches"
              aria-expanded={isOpen}
              aria-autocomplete="list"
              aria-activedescendant={isOpen && matches[index] ? "option-" + index : undefined}
              onFocus={onFocusSearch}
              onClick={() => setOpen(true)}
              onBlur={() => setOpen(false)}
              onChange={onChangeSearch}
              onKeyDown={onKeyDownSearch}
            />
            {isOpen && (
                <div
                  id="matches"
                  role="listbox"
                  className={cn(
                    "absolute top-full z-10 mt-1 max-h-[min(35dvh,260px)] w-full overflow-auto",
                    "rounded-xl border bg-white p-1 shadow-xl"
                  )}
                  onMouseDown={(e) => e.preventDefault()}
                >
                    {!matches.length && <p className="p-3">Ученики не найдены</p>}
                    {matches.map((s, i) => (
                        <div
                          key={s.studentId}
                          id={"option-" + i}
                          role="option"
                          aria-selected={index === i}
                          className={cn(
                            "cursor-pointer rounded-lg p-2.5 hover:bg-blue-50 aria-selected:bg-blue-50",
                            "aria-selected:text-blue-700"
                          )}
                          onClick={() => selectStudent(s)}
                        >
                            {fullName(s)}
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}

export default function Manual() {
    const { settings, overview, run, busy, online } = useAdmin()
    const [isStudentMode, setStudentMode] = useState(true)
    const [studentId, setStudentId] = useState<number | null>(null)
    const [author, setAuthor] = useState("System")
    const [selectedIds, setSelectedIds] = useState<number[]>([])
    const [revision, setRevision] = useState(0)
    const [isConfirmOpen, setConfirmOpen] = useState(false)
    const query = useQuery({
        queryKey: ["students"],
        enabled: isStudentMode,
        queryFn: () => read(publicApi.students.$get({}, timeout())),
        refetchInterval: online ? false : settings.admin.intervalsMs.refresh
    })
    const student = query.data?.find((s) => s.studentId === studentId)
    const excludeOwn = isStudentMode && student && settings.voting.allowOwnClass === false
    const teams = overview.teams.filter(
        (t) => t.is_shown && !(excludeOwn && sameClass(student.studentClass, t.teamClass))
    )
    const max = Math.min(settings.voting.requiredTeamsCount, teams.length)
    const ids = selectedIds.filter((id) => teams.some((t) => t.teamId === id)).slice(0, max)
    if (ids.length !== selectedIds.length) {
        setSelectedIds(ids)
        setConfirmOpen(false)
    }
    const isBlocked = max === 0
    const canSubmit = !isBlocked && ids.length > 0 && ids.length <= max && (isStudentMode ? !!student : !!author.trim())

    function onClickReset() {
        setStudentId(null)
        setAuthor("System")
        setSelectedIds([])
        setRevision((n) => n + 1)
    }

    async function onAcceptVote() {
        setConfirmOpen(false)
        if (!canSubmit) return
        const json = isStudentMode
            ? { studentId: student!.studentId, teamIds: ids }
            : { author: author.trim(), teamIds: ids }
        if (await run(() => read(adminApi.manual.$post({ json }, timeout())), "Голос учтён")) {
            onClickReset()
        } else if (isStudentMode) {
            void query.refetch()
        }
    }

    function onSubmitVote(e: React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault()
        if (canSubmit) {
            setConfirmOpen(true)
        }
    }

    function renderStudentPicker() {
        if (query.isError) return <Action onClick={() => query.refetch()}>Повторить загрузку учеников</Action>
        if (query.isPending) return "Загружаем учеников…"
        return (
            <StudentPicker
              key={revision}
              students={query.data}
              onSelect={setStudentId}
            />
        )
    }

    function onChangeTeam(e: React.ChangeEvent<HTMLSelectElement>, i: number) {
        setSelectedIds(e.target.value ? [...ids.slice(0, i), +e.target.value, ...ids.slice(i + 1)] : ids.slice(0, i))
    }

    function onClickMode(i: number) {
        onClickReset()
        setStudentMode(!i)
    }

    return (
        <Panel className="mx-auto max-w-155">
            <form className="grid gap-4 text-sm" onSubmit={onSubmitVote}>
                <PanelTitle>Ручное голосование</PanelTitle>
                {!settings.voting.isActive && (
                    <Hint>Голосование для участников закрыто. Ручной голос будет учтён.</Hint>
                )}
                <div className="flex flex-wrap gap-2">
                    {["За ученика", "От имени администратора"].map((label, i) => (
                        <Action
                          key={label}
                          tone={isStudentMode === !i ? "primary" : "plain"}
                          disabled={busy}
                          onClick={() => onClickMode(i)}
                        >
                            {label}
                        </Action>
                    ))}
                </div>
                {isStudentMode ? (
                    <>
                        <Hint>
                            После отправки ученик будет отмечен как проголосовавший и не сможет проголосовать повторно.
                        </Hint>
                        {renderStudentPicker()}
                        {studentId && !student && <p role="alert">Ученик больше недоступен. Выберите другого.</p>}
                    </>
                ) : (
                    <>
                        <Hint>Явка учеников не изменится.</Hint>
                        <label className="grid gap-2">
                            Имя голосующего
                            <AdminInput
                              value={author}
                              maxLength={60}
                              required
                              onChange={(e) => setAuthor(e.target.value)}
                            />
                        </label>
                    </>
                )}
                {excludeOwn &&
                    overview.teams.some((t) => t.is_shown && sameClass(student.studentClass, t.teamClass)) && (
                        <Hint>Свой класс исключён из списка команд.</Hint>
                    )}
                {!isBlocked &&
                    Array.from({ length: max }, (_, i) => (
                        <label key={i} className="grid gap-2">
                            Команда {i + 1}
                            <AdminSelect
                              value={ids[i] ?? ""}
                              required={!i}
                              disabled={busy || i > ids.length}
                              onChange={(e) => onChangeTeam(e, i)}
                            >
                                <option value="">Не выбрана</option>
                                {teams.map((t) => (
                                    <option
                                      key={t.teamId}
                                      value={t.teamId}
                                      disabled={ids.includes(t.teamId) && ids[i] !== t.teamId}
                                    >
                                        {t.teamClass} - {t.teamName}
                                    </option>
                                ))}
                            </AdminSelect>
                        </label>
                    ))}
                <div className="flex flex-wrap gap-2">
                    <Action
                      type="submit"
                      tone="primary"
                      disabled={!canSubmit || busy}
                    >
                        Отправить голос
                    </Action>
                    <Action disabled={busy} onClick={onClickReset}>
                        Сбросить
                    </Action>
                </div>
                {isConfirmOpen && (
                    <Confirm
                      title="Подтвердите голос"
                      onCancel={() => setConfirmOpen(false)}
                      onAccept={onAcceptVote}
                    >
                        {isStudentMode ? (student ? fullName(student) : "Ученик недоступен") : author}
                        <br />
                        Команды:{" "}
                        {teams
                            .filter((t) => ids.includes(t.teamId))
                            .map((t) => t.teamClass)
                            .join(", ")}
                    </Confirm>
                )}
            </form>
        </Panel>
    )
}
