import { useState } from "react"

import { TriangleAlert } from "lucide-react"

import { adminApi } from "@/api/client"
import { useAdmin } from "@/components/pages/Admin/shared/context"
import { read, timeout } from "@/components/pages/Admin/shared/api"

import { Action, Confirm, Panel, Status, Toggle, PanelTitle } from "@/components/pages/Admin/shared/ui"

import { sameClass } from "@/utils/classMatch"

type ControlsProps = { openLimit: () => void }

export default function Controls({ openLimit }: ControlsProps) {
    const {
        settings: { voting },
        overview: { teams },
        run,
        busy
    } = useAdmin()
    const [pending, setPending] = useState<{
        title: string
        execute: () => Promise<unknown>
    } | null>(null)

    const [isResetOpen, setResetOpen] = useState(false)

    const visible = teams.filter((team) => team.is_shown)
    const limit = voting.requiredTeamsCount
    const insufficientForAll = visible.length < limit
    const minAvailable =
        voting.allowOwnClass === false
            ? visible.reduce(
                  (min, team) =>
                      Math.min(min, visible.filter((other) => !sameClass(team.teamClass, other.teamClass)).length),
                  visible.length
              )
            : visible.length

    const title = voting.isActive ? "Остановить голосование" : "Открыть голосование"
    const choices = [
        ["Показать все", "show", "all"],
        ["Скрыть все", "hide", "all"],
        ["Только этап 1", "show", "phase1"],
        ["Только этап 2", "show", "phase2"]
    ] as const

    function onAcceptChange() {
        if (!pending) return

        setPending(null)
        void run(pending.execute, "Изменения применены")
    }

    function onAcceptReset() {
        setResetOpen(false)
        void run(
            () => read(adminApi.votes.reset.$post({ json: { confirm: true } }, timeout())),
            "Голоса и явка обнулены"
        )
    }

    function onClickVisibility(choice: (typeof choices)[number]) {
        const [label, action, target] = choice
        setPending({
            title: label,
            execute: () => read(adminApi.team[":action"][":target"].$post({ param: { action, target } }, timeout()))
        })
    }

    function onClickVoting() {
        setPending({
            title,
            execute: () =>
                read(
                    adminApi.voting[":action"].$post(
                        { param: { action: voting.isActive ? "disable" : "enable" } },
                        timeout()
                    )
                )
        })
    }

    function onChangeOwnClass(allowOwnClass: boolean) {
        void run(
            () => read(adminApi["own-class"].$post({ json: { allowOwnClass } }, timeout())),
            allowOwnClass ? "Можно голосовать за свой класс" : "Голосование за свой класс запрещено"
        )
    }

    return (
        <div className="grid gap-4">
            <Panel>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <PanelTitle>Голосование</PanelTitle>
                    <Status active={voting.isActive} />
                </div>
                <p className="my-4 text-sm text-slate-500">
                    Остановка голосования не скрывает опубликованные результаты.
                </p>
                <fieldset disabled={busy} className="mb-4 border-y py-1 [&>label]:w-fit">
                    <Toggle
                      label="Разрешить голосование за свой класс"
                      checked={voting.allowOwnClass !== false}
                      onChange={onChangeOwnClass}
                    />
                </fieldset>
                {minAvailable < limit && (
                    <aside
                      role="status"
                      className="mb-4 flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
                    >
                        <TriangleAlert className="size-5 shrink-0 text-amber-600" aria-hidden />
                        <div className="grid gap-1.5">
                            <h3 className="text-base font-semibold">Недостаточно доступных команд</h3>
                            <p>
                                Нужно выбрать: {limit}. Видимых команд: {visible.length}.{" "}
                                {insufficientForAll
                                    ? "Проголосовать не сможет никто."
                                    : `За свой класс голосовать нельзя. Некоторым ученикам доступно только: ${minAvailable}.`}
                            </p>
                            <p>
                                {!visible.length && "Покажите команды одного из этапов."}
                                {visible.length > 0 &&
                                    insufficientForAll &&
                                    "Покажите больше команд или уменьшите лимит."}
                                {!insufficientForAll &&
                                    "Покажите больше команд или разрешите голосовать за свой класс."}
                            </p>
                            {visible.length > 0 && limit > 1 && (
                                <button
                                  type="button"
                                  className="mt-1 cursor-pointer text-left font-semibold underline underline-offset-4 hover:text-amber-950"
                                  onClick={openLimit}
                                >
                                    Изменить лимит в конфигах →
                                </button>
                            )}
                        </div>
                    </aside>
                )}
                <Action
                  tone={voting.isActive ? "danger" : "primary"}
                  disabled={busy}
                  onClick={onClickVoting}
                >
                    {title}
                </Action>
            </Panel>
            <Panel>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <PanelTitle>Видимость команд</PanelTitle>
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                        Видно: {visible.length} из {teams.length}
                    </span>
                </div>
                <p className="my-4">Сейчас видны: {visible.map((t) => t.teamClass).join(", ") || "нет команд"}</p>
                <div className="flex flex-wrap gap-2">
                    {choices.map((choice) => (
                        <Action
                          key={choice[0]}
                          disabled={busy}
                          onClick={() => onClickVisibility(choice)}
                        >
                            {choice[0]}
                        </Action>
                    ))}
                </div>
                <div className="mt-4 border-t pt-4 text-sm">
                    Этап 1 · ID: {voting.teams.phase1_teams_ids.join(", ")}
                    <br />
                    Этап 2 · ID: {voting.teams.phase2_teams_ids.join(", ")}
                </div>
            </Panel>
            <Panel>
                <PanelTitle>Сброс результатов</PanelTitle>
                <p className="my-4 text-sm text-slate-500">
                    Обнуляет голоса всех команд, включая скрытые, и явку. Журнал сохраняется.
                </p>
                <Action
                  tone="danger"
                  disabled={busy}
                  onClick={() => setResetOpen(true)}
                >
                    Очистить голоса
                </Action>
            </Panel>
            {isResetOpen && (
                <Confirm
                  title="Очистить все голоса?"
                  danger
                  onCancel={() => setResetOpen(false)}
                  onAccept={onAcceptReset}
                >
                    Все результаты будут обнулены без возможности восстановления. В журнале голоса будут отмечены как
                    отменённые. Ученики смогут проголосовать заново.
                    {voting.isActive && " Голосование останется открытым."}
                </Confirm>
            )}
            {pending && (
                <Confirm
                  title={pending.title + "?"}
                  onCancel={() => setPending(null)}
                  onAccept={onAcceptChange}
                >
                    {pending.title === title
                        ? "Изменится доступность голосования для учеников."
                        : "Новый набор заменит текущий список видимых команд."}
                </Confirm>
            )}
        </div>
    )
}
