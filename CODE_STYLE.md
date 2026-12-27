# Стиль кода School550 Voting

Руководство для TypeScript, React, Tailwind CSS и серверной части на Hono и Prisma.
Примеры сокращены: в них показаны важные для правила строки, а не целые модули.

## Коротко

| Что | Правило |
| --- | --- |
| Основной код и дочерние элементы JSX | 4 пробела на уровень |
| Атрибуты JSX и вложенные в них выражения | 2 пробела на уровень |
| Ширина строки | Ориентир - 120 символов, не жёсткий предел |
| Строки | Двойные кавычки; обратные - для интерполяции |
| Тире | В интерфейсе, комментариях и документации используем обычный дефис `-` |
| Пунктуация | Без завершающих точек с запятой и висячих запятых |
| Стрелочные функции | Скобки даже для одного аргумента: `(team) => team.teamId` |
| Имена | Английские; текст интерфейса и поясняющие комментарии - на русском |
| Кодировка | UTF-8, LF, перевод строки в конце файла |

## 1. Имена и файлы

| Сущность | Соглашение | Примеры |
| --- | --- | --- |
| Компонент и его файл | PascalCase | `VotingForm`, `VotingForm.tsx` |
| Тип, интерфейс, props | PascalCase | `VotingState`, `StudentPickerProps` |
| Утилита, хук, модуль | camelCase | `sameClass`, `useEvents.ts`, `adminRouter.ts` |
| Булево значение | Вопрос с `is`, `has`, `can` | `isLoading`, `hasTeams`, `canSubmit` |
| Состояние и сеттер | Называть по смыслу | `[isOpen, setOpen]`, `[studentId, setStudentId]` |
| Ссылка React | Суффикс `Ref` | `inputRef`, `chartRef` |
| Значимая константа | UPPER_SNAKE_CASE | `STUDENT_EMPTY`, `TEAM_EMPTY` |

Не каждое объявление через `const` - константа верхнего регистра. Например, вычисляемый список - `visibleTeams`.
Не переименовывайте поля БД, ключи JSON и значения событий ради стиля: `is_voted` и `is_shown` - часть существующего контракта.

### Как выбирать имя

- Коллекция - во множественном числе, один элемент - в единственном: `teams.map((team) => team.teamId)`.
- Массив идентификаторов называем `selectedTeamIds`, массив объектов - `selectedTeams`. Не используем одно имя для обоих вариантов.
- Время и размеры указываем вместе с единицей измерения: `timeoutMs`, `lifetimeSec`, `maxImageBytes`.
- Для функций выбираем глагол: `fetchStudents` получает список, `filterStudents` отбирает записи, `formatStudentName` собирает строку.
- Для булевых значений предпочитаем утвердительную форму: `canSubmit` вместо `isNotBlocked`. Тогда условие читается как `disabled={!canSubmit}`.

## 2. Импорты и экспорты

На фронтенде для соседних файлов используем `./`, для других папок внутри [src](frontend/src/) - `@/`.
Прямые ссылки на бэкенд остаются относительными. В браузер можно импортировать типы и чистые утилиты,
но не модули, которые открывают соединение с БД или читают серверное окружение.

```ts
// В компоненте формы голосования
import { useState } from "react"

import { cn } from "cn"

import { publicApi } from "@/api/client"

import { Button } from "@/components/ui/button"
import { CalendarModal } from "./CalendarModal"

import { sameClass } from "@/utils/classMatch"

import type { Student } from "@/types/student"
```

Группы разделяем пустой строкой: React → сторонние библиотеки → API и контексты → компоненты → утилиты → типы.
Импорты из одного модуля объединяем. Порядок импортов с побочными эффектами, например CSS, не меняем механически.

```ts
// frontend/src/api/client.ts
import type { PublicAppType, AdminAppType } from "../../../backend/src/types/api"

// backend/src/routes/adminRouter.ts
import { getAdminConfig, setAdminConfig, getVotingConfig, setVotingConfig } from "../utils/config.ts"
```

В относительных импортах бэкенда пишем `.ts`. При сборке TypeScript перепишет расширения в `.js`
согласно [tsconfig.json](backend/tsconfig.json). Импорты пакетов вроде `hono` не меняем.

- Страницы и вкладки - `export default function`. Это удобно для `lazy(() => import(...))`.
- Переиспользуемые компоненты, хуки и утилиты - именованные экспорты.
- Локальные вспомогательные функции не экспортируем без необходимости.

```tsx
import Dashboard from "./Dashboard"
import { VoteChart } from "@/components/pages/Results/shared/VoteChart"
```

## 3. Условия и функции

### Типы и параметры

Для многострочных типов пишем одно поле на строку без запятых и точек с запятой.
После двоеточия ставим пробел. В короткой записи разделяем поля запятыми.
Необязательное поле обозначаем через `?`, а явное отсутствие выбранного значения - через `null`.

```ts
type TeamOption = {
    teamId: number
    teamClass: string
    description?: string
}

type Selection = {
    studentId: number | null
    teamIds: number[]
}
```

В сигнатуре функции указываем тип каждого параметра. В колбэке не повторяем тип, если TypeScript
уже выводит его из контекста. Если список параметров не помещается на одной строке, переносим
параметры по одному с отступом в 4 пробела.

### Ветвления

Короткий выход из функции или итерации можно оставить в одной строке. Для действий, длинных условий
и ветвлений со сложной логикой ставим фигурные скобки. Не оставляем тело без скобок на следующей строке.

```ts
if (isSubmitting) return
if (!student) throw new StudentNotFoundError()

if (isActive) {
    setCurrentState("voting")
}

if (teamIds.length !== votingConfig.requiredTeamsCount) {
    throw new InvalidTeamsCountError()
}
```

После раннего возврата не добавляем `else`, если оставшийся код относится к единственной ветке.
Для проверки равенства используем `===` и `!==`. Условие с несколькими проверками можно назвать по смыслу:

```ts
const hasEnoughTeams = selectedTeamIds.length === requiredTeamsCount
const canSubmit = isStudentSelected && hasEnoughTeams && !isSubmitting

if (!canSubmit) return
```

### Объявление функций

Именованные функции объявляем через `function` или `async function`.
Стрелочные функции оставляем для колбэков, методов массивов, React-хуков и обработчиков маршрутов.

```ts
function getVisibleTeams(teams: OverviewData["teams"]) {
    return teams.filter((team) => team.is_shown)
}
```

Здесь `OverviewData` - тип [обзора админки](frontend/src/components/pages/Admin/shared/api.ts). Публичный API уже отбирает видимые команды.

## 4. Структура React-компонента

В файле сначала идут импорты, типы, константы и вспомогательные функции. Внутри компонента:

1. Контексты и исходные данные.
2. Состояния, затем ссылки.
3. Вычисляемые значения и зависимые хуки.
4. Обработчики и вспомогательные функции рендера.
5. Эффекты с очисткой подписок и таймеров.
6. Ранние возвраты и основной JSX.

Это ориентир, а не повод нарушать зависимости. Хуки вызываем безусловно до ранних возвратов.
Не переносим эффект через другой эффект, если важна последовательность их выполнения.

### Props и события

Тип параметров объявляем отдельно, даже если свойство всего одно. Для локального обработчика
используем **on + событие + объект или действие**. Для переданного извне колбэка - имя события компонента.

| Событие | Локальная функция | Использование |
| --- | --- | --- |
| Нажатие | `onClickVote` | `onClick={onClickVote}` |
| Изменение поля | `onChangeSearch` | `onChange={onChangeSearch}` |
| Отправка формы | `onSubmitLogin` | `onSubmit={onSubmitLogin}` |
| Нажатие клавиши | `onKeyDownSearch` | `onKeyDown={onKeyDownSearch}` |
| Подтверждение в диалоге | `onAcceptVote` | `onAccept={onAcceptVote}` |

```tsx
type SearchFieldProps = {
    value: string
    onSearch: (value: string) => void
}

function SearchField({ value, onSearch }: SearchFieldProps) {
    function onChangeSearch(event: React.ChangeEvent<HTMLInputElement>) {
        onSearch(event.target.value)
    }

    return (
        <AdminInput
          type="search"
          value={value}
          placeholder="Фамилия, имя, класс или ID"
          aria-label="Поиск участника"
          onChange={onChangeSearch}
        />
    )
}
```

Простое действие можно оставить в JSX: `onClick={() => setOpen(true)}`.
При передаче аргумента допустимо `onClick={() => onClickTeam(team.teamId)}`.
Если нужно изменить несколько состояний или отправить запрос, выносим логику в функцию.

Если действие вызывается и мышью, и клавиатурой, общее тело называем по действию, а не по событию.
Например, для клика пишем `onClick={() => selectStudent(student)}`, а для клавиатуры используем ту же функцию:

```tsx
function selectStudent(student: StudentItem) {
    setText(student.familyName)
    onSelect(student.studentId)
    setOpen(false)
}

function onKeyDownSearch(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter" || !isOpen) return

    const student = matches[index]
    if (!student) return

    event.preventDefault()
    selectStudent(student)
}
```

### Условный рендеринг

- Показать элемент по условию - `{isOpen && <Panel />}`.
- Выбрать одно из двух значений - `{isLoading ? "Загрузка…" : "Сохранить"}`.
- Три и более состояния - ранние возвраты или отдельная функция вместо вложенных тернарных операторов.

```tsx
function renderPreview() {
    if (!options.visible) return <p>Результаты пока недоступны</p>
    if (!teams.length) return <p>Нет активных команд</p>

    return (
        <>
            <VoteChart teams={teams} options={options} />
            {options.summary && <Summary teams={teams} />}
        </>
    )
}
```

Примеры: [форма голосования](frontend/src/components/pages/Voting/Subparts/VotingForm.tsx),
[ручное голосование](frontend/src/components/pages/Admin/tabs/Manual.tsx),
[страница результатов](frontend/src/components/pages/Results/ResultsPageMain.tsx).

## 5. JSX: отступы и порядок атрибутов

Один-два коротких атрибута оставляем в строке. От трёх - каждый с новой строки.
Внутри открывающего тега шаг **2 пробела**, в том числе внутри `cn()` и объектов.
У дочернего элемента шаг снова **4 пробела** от родительского тега.

```tsx
<div className="flex items-center gap-3">
    <Button
      type="button"
      disabled={!canSubmit}
      className={cn(
        "w-full rounded-xl px-4 py-3",
        isSubmitting && "cursor-wait opacity-50"
      )}
      onClick={onClickVote}
    >
        {isSubmitting ? "Отправляем…" : "Проголосовать"}
    </Button>
</div>
```

Порядок атрибутов: `key`, `ref` → идентификаторы → основные свойства → булевы свойства →
`aria-*` и `data-*` → `className` → события.

**Исключение:** не переставляем `{...props}` механически. В `<button type="button" {...props} />`
вызывающий код может заменить тип кнопки, а в `<button {...props} type="button" />` - нет.

### Вложенные параметры

Если атрибут принимает объект, каждое вложенное поле получает ещё 2 пробела.
Закрывающие скобки объекта выравниваем с именем атрибута, а `/>` - с открывающим тегом.

```tsx
<VoteChart
  teams={teams}
  options={{
    ...settings.results,
    avg: showAverage,
    median: showMedian
  }}
  className="h-80"
/>
```

Булево значение `true` записываем сокращённо: `required` вместо `required={true}`.
Переменные и выражения оставляем в фигурных скобках: `disabled={isSaving}`.
Для элемента без содержимого используем самозакрывающийся тег: `<AdminInput />`.

## 6. Tailwind CSS и общие элементы

Простые статические классы пишем строкой. Для составных и условных стилей используем
`cn` из пакета `cn`. Группируем длинные наборы по смыслу, не разрезая отдельные классы.

```tsx
<PanelTitle className="mb-4">Управление</PanelTitle>
```

```tsx
<div
  className={cn(
    "flex items-center gap-3 rounded-xl p-3 transition-colors",
    isOwnClass ? "cursor-not-allowed opacity-50" : "cursor-pointer",
    isSelected ? "bg-blue-50" : "bg-slate-50 hover:bg-slate-100",
    className
  )}
/>
```

Сортировку классов выполняет плагин Tailwind. Он не заменяет `cn()`: сортировка отвечает за порядок
записи, а `cn()` - за объединение и разрешение конфликтов. Когда переопределение разрешено,
передаём внешний `className` последним: `cn("p-2", "p-4")` оставит `p-4`.

В админке берём [общие компоненты](frontend/src/components/pages/Admin/shared/ui.tsx):
`AdminInput`, `AdminSelect`, `PanelTitle`, `Hint`, `Panel`, `Action`, `Toggle`, `Confirm`.
Не задаём всем полям страницы стили через длинные селекторы родителя.
Готовые [компоненты shadcn](frontend/src/components/ui/) не переписываем ради локального стиля.

## 7. Оформление серверного кода

Названия схем Zod отражают назначение данных. Для повторяющейся проверки используем одну именованную
схему вместо нескольких одинаковых объектов. В цепочке Hono каждый маршрут начинаем с новой строки.
Сначала указываем путь, затем валидатор и обработчик. Внутри обработчика отделяем чтение параметров
от основной операции и формирования ответа пустыми строками.

```ts
const AdminOwnClassSchema = z.object({
    allowOwnClass: z.boolean()
})

router
    .post("/own-class", zValidator("json", AdminOwnClassSchema, validationHook), (c) => {
        const settings = c.req.valid("json")

        setVotingConfig(settings)
        publish("settings")

        return c.json({ ok: true })
    })
```

В запросах Prisma размещаем `where`, `select`, `data` и другие параметры верхнего уровня
на отдельных строках. Короткий вложенный объект можно оставить в одну строку.
Для клиента внутри транзакции используем имя `tx`.

```ts
const student = await tx.student.findUnique({
    where: { studentId },
    select: { password: true, is_voted: true, studentClass: true }
})
```

## 8. Комментарии

Пишем по-русски. После `//` ставим пробел. Комментарий над блоком объясняет причину, поясняет что-то или дополняет.

**Лишний комментарий:**

```ts
// Записываем файл.
fs.writeFileSync(tmpPath, content)
```

**Полезный комментарий:**

```ts
// Пишем во временный файл, чтобы читатель не получил неполный JSON.
fs.writeFileSync(tmpPath, content)
fs.renameSync(tmpPath, filePath)
```
