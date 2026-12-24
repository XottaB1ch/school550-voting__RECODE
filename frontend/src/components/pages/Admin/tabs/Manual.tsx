import { sameClass } from "@/utils/classMatch"
import { useState, type FormEvent } from "react"
import { useQuery } from "@tanstack/react-query"
import { adminApi, publicApi } from "@/api/client"
import type { StudentItem } from "@/types/api"
import { useAdmin } from "../shared/context"
import { read, timeout } from "../shared/api"
import { Action, Confirm, Panel } from "../shared/ui"

const fullName = (s: StudentItem) =>
    [s.familyName, s.primaryName, s.secondaryName].filter(Boolean).join(" ") +
    " · " +
    s.studentClass +
    " · ID " +
    s.studentId

function StudentPicker({ students, select }: { students: StudentItem[], select: (id: number | null) => void }) {
    const [text, setText] = useState("")
    const [open, setOpen] = useState(false)
    const [index, setIndex] = useState(0)
    const [picked, setPicked] = useState(false)
    const matches = students.filter((s) => picked || fullName(s).toLowerCase().includes(text.trim().toLowerCase()))
    function choose(student: StudentItem) {
        setText(fullName(student))
        setPicked(true)
        select(student.studentId)
        setOpen(false)
    }
    return (
        <div className="relative grid gap-2">
            <label htmlFor="student">Ученик</label>
            <input
                id="student"
                role="combobox"
                aria-controls="matches"
                aria-expanded={open}
                aria-autocomplete="list"
                aria-activedescendant={open && matches[index] ? "option-" + index : undefined}
                autoComplete="off"
                value={text}
                placeholder="Фамилия, имя, класс или ID"
                required
                onFocus={(e) => {
                    setOpen(true)
                    e.target.select()
                }}
                onClick={() => setOpen(true)}
                onBlur={() => setOpen(false)}
                onChange={(e) => {
                    setPicked(false)
                    select(null)
                    setText(e.target.value)
                    setIndex(0)
                    setOpen(true)
                }}
                onKeyDown={(e) => {
                    if (e.key === "Escape") setOpen(false)
                    if (e.key === "Enter" && open) {
                        e.preventDefault()
                        if (matches[index]) choose(matches[index])
                    }
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                        e.preventDefault()
                        setOpen(true)
                        const next = Math.max(
                            0,
                            Math.min(matches.length - 1, index + (e.key === "ArrowUp" ? -1 : 1)),
                        )
                        setIndex(next)
                        document.getElementById("option-" + next)?.scrollIntoView({ block: "nearest" })
                    }
                }}
            />
            {open && (
                <div
                    id="matches"
                    role="listbox"
                    className="absolute top-full z-10 mt-1 max-h-[min(35dvh,260px)] w-full overflow-auto rounded-xl border bg-white p-1 shadow-xl"
                    onMouseDown={(e) => e.preventDefault()}
                >
                    {!matches.length && <p className="p-3">Ученики не найдены</p>}
                    {matches.map((s, i) => (
                        <div
                            id={"option-" + i}
                            key={s.studentId}
                            role="option"
                            aria-selected={index === i}
                            className="cursor-pointer rounded-lg p-2.5 hover:bg-blue-50 aria-selected:bg-blue-50 aria-selected:text-blue-700"
                            onClick={() => choose(s)}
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
    const [studentMode, setMode] = useState(true)
    const [studentId, setStudent] = useState<number | null>(null)
    const [author, setAuthor] = useState("System")
    const [selectedIds, setIds] = useState<number[]>([])
    const [revision, setRevision] = useState(0)
    const [confirm, setConfirm] = useState(false)
    const query = useQuery({
        queryKey: ["students"],
        enabled: studentMode,
        queryFn: () => read(publicApi.students.$get({}, timeout())),
        refetchInterval: online ? false : settings.admin.intervalsMs.refresh,
    })
    const student = query.data?.find((s) => s.studentId === studentId)
    const excludeOwn = studentMode && student && settings.voting.allowOwnClass === false
    const teams = overview.teams.filter((t) => t.is_shown &&
        !(excludeOwn && sameClass(student.studentClass, t.teamClass)))
    const max = Math.min(settings.voting.requiredTeamsCount, teams.length)
    const ids = selectedIds.filter(id => teams.some(t => t.teamId === id)).slice(0, max)
    if (ids.length !== selectedIds.length) {
        setIds(ids)
        setConfirm(false)
    }
    const blocked =
        studentMode && !settings.voting.isActive ? "Голосование закрыто" : !max ? "Нет активных команд" : ""
    const valid =
        !blocked &&
        ids.length > 0 &&
        ids.length <= max &&
        (studentMode ? !!student : !!author.trim())
    function reset() {
        setStudent(null)
        setAuthor("System")
        setIds([])
        setRevision((n) => n + 1)
    }
    async function submit() {
        setConfirm(false)
        if (!valid) return
        const json = studentMode
            ? { studentId: student!.studentId, teamIds: ids }
            : { author: author.trim(), teamIds: ids }
        if (await run(() => read(adminApi.manual.$post({ json }, timeout())), "Голос учтён")) reset()
        else if (studentMode) void query.refetch()
    }
    function check(e: FormEvent) {
        e.preventDefault()
        if (valid) setConfirm(true)
    }
    return (
        <Panel className="mx-auto max-w-[620px]">
            <form onSubmit={check} className="grid gap-4 text-sm">
                <h2>Ручное голосование</h2>
                <div className="flex flex-wrap gap-2">
                    {["За ученика", "От имени администратора"].map((label, i) => (
                        <Action
                            key={label}
                            disabled={busy}
                            tone={studentMode === !i ? "primary" : "plain"}
                            onClick={() => {
                                reset()
                                setMode(!i)
                            }}
                        >
                            {label}
                        </Action>
                    ))}
                </div>
                {studentMode ? (
                    <>
                        <small>
                            После отправки ученик будет отмечен как проголосовавший и не сможет проголосовать
                            повторно.
                        </small>
                        {query.isError ? (
                            <Action onClick={() => query.refetch()}>Повторить загрузку учеников</Action>
                        ) : query.isPending ? (
                            "Загружаем учеников…"
                        ) : (
                            <StudentPicker key={revision} students={query.data} select={setStudent} />
                        )}
                        {studentId && !student && <p role="alert">Ученик больше недоступен. Выберите другого.</p>}
                    </>
                ) : (
                    <>
                        <small>Явка учеников не изменится.</small>
                        <label className="grid gap-2">
                            Имя голосующего
                            <input
                                maxLength={60}
                                value={author}
                                onChange={(e) => setAuthor(e.target.value)}
                                required
                            />
                        </label>
                    </>
                )}
                {excludeOwn && overview.teams.some(t => t.is_shown && sameClass(student.studentClass, t.teamClass)) &&
                    <small>Свой класс исключён из списка команд.</small>}
                <strong>{blocked || (max === 1 ? "Выберите одну команду" : "Команды · от 1 до " + max)}</strong>
                {!blocked &&
                    Array.from({ length: max }, (_, i) => (
                        <label className="grid gap-2" key={i}>
                            Команда {i + 1}
                            <select
                                required={!i}
                                disabled={busy || i > ids.length}
                                value={ids[i] ?? ""}
                                onChange={(e) =>
                                    setIds(
                                        e.target.value
                                            ? [...ids.slice(0, i), +e.target.value, ...ids.slice(i + 1)]
                                            : ids.slice(0, i),
                                    )
                                }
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
                            </select>
                        </label>
                    ))}
                <div className="flex flex-wrap gap-2">
                    <Action type="submit" tone="primary" disabled={!valid || busy}>
                        Отправить голос
                    </Action>
                    <Action disabled={busy} onClick={reset}>
                        Сбросить
                    </Action>
                </div>
                {confirm && (
                    <Confirm title="Подтвердите голос" onCancel={() => setConfirm(false)} onAccept={submit}>
                        {studentMode ? (student ? fullName(student) : "Ученик недоступен") : author}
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
