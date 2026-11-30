# План: показывать OpenCode Go allowance в TUI

## Цель

Добавить в правый сайдбар (рядом с существующим блоком «Context», где уже видны
сессия/токены/стоимость) блок «**Go**», показывающий OpenCode Go allowance:
три окна — `rolling`, `weekly`, `monthly` — каждое вида `label: N% · сброс <время>`.
Обновляется после каждого завершённого хода.

Реализуется **TUI-плагином без пересборки бинаря**.

## Почему это работает без пересборки (проверено в исходниках)

1. Бэкенд уже отдаёт данные: `GET /api/experimental/usage/limits` →
   `data.go.{rolling,weekly,monthly}` = `{ percent, limited, resetsAt }`.
2. Plugin-контекст (`@opencode/plugin/tui`, `Context`) даёт всё нужное:
   - `context.client.experimental.usage.limits({ location })` — promise-клиент,
     возвращает тело `{ location, data }`, где `data.go` — искомые метры.
     (`packages/client/src/promise/generated/client.ts:2069`; `request` возвращает
     `json(response)` напрямую → `res.data` = `UsageLimitsInfo | null`.)
   - `context.ui.slot({ append: "sidebar.content", render })` — слот сайдбара
     (вход `{ sessionID }`).
   - `context.data.on("session.execution.succeeded", ...)` — подписка на завершение
     хода для автообновления.
   - `context.theme`, `context.location`, `context.data.location.default()`.
3. Образец — встроенный `opencode.sidebar.context`
   (`packages/tui/src/feature-plugins/sidebar/context.tsx`): ровно тот блок
   «Context», что нужно дополнить. Плагин копирует его структуру.

## Файл и конфиг

- Файл плагина: `~/.config/opencode/plugins/go-limit/index.tsx`
- Каталог `~/.config/opencode/plugins/` сканируется автоматически
  (`packages/tui/src/plugin/discovery.ts`), правка `opencode.jsonc` не обязательна.
  При желании — явная строка в `plugins`.

## Набросок плагина

```tsx
import { Plugin } from "@opencode/plugin/tui"
import type { UsageLimitsInfo } from "@opencode/client"
import { createMemo, createSignal, onCleanup, onMount, For, Show } from "solid-js"

function formatReset(at: number) {
  const d = new Date(at)
  const time = d
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    .replace(/\u202f/g, " ")
  return d.toDateString() === new Date().toDateString()
    ? `${time} today`
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

function SidebarGo(props: { context: Plugin.Context }) {
  const theme = props.context.theme
  const [info, setInfo] = createSignal<UsageLimitsInfo | null | undefined>(undefined)

  const directory = () =>
    props.context.location?.directory ?? props.context.data.location.default().directory

  const load = () =>
    props.context.client.experimental.usage
      .limits({ location: { directory: directory() } })
      .then((res) => setInfo(res.data))
      .catch(() => setInfo(undefined))

  onMount(load)
  const off = props.context.data.on("session.execution.succeeded", () => {
    if (info()) void load() // обновляем только если уже загружено
  })
  onCleanup(off)

  const rows = createMemo(() => {
    const go = info()?.go
    if (!go) return []
    return (["rolling", "weekly", "monthly"] as const).map((w) => ({ w, ...go[w] }))
  })

  return (
    <Show when={rows().length > 0}>
      <box>
        <text fg={theme.text.base}>
          <b>Go</b>
        </text>
        <For each={rows()}>
          {(row) => (
            <text fg={row.limited ? theme.text.feedback.error.base : theme.text.muted}>
              {row.w}: {Math.round(row.percent)}% · resets {formatReset(row.resetsAt)}
            </text>
          )}
        </For>
      </box>
    </Show>
  )
}

export default Plugin.define({
  id: "go-limit",
  setup(context) {
    context.ui.slot({ append: "sidebar.content", render: () => <SidebarGo context={context} /> })
  },
})
```

## Что уточнить/проверить при реализации

1. **Форма возврата** — подтверждено: `context.client.experimental.usage.limits(...)`
   → `res.data` = `UsageLimitsInfo | null`, `res.data.go` = `UsageLimitsGo`.
   Типы экспортируются из `@opencode/client`.
2. **Локация** — для многосессионного случая корректнее брать
   `context.data.session.get(input.sessionID)?.location`, а не `context.location`.
   Для одного окна `context.location` достаточно.
3. **Подписка** — вешать `context.data.on(...)` в `setup` (снятие в cleanup),
   а не внутри `render`, чтобы не плодить подписки при перерисовках слота.
4. **Названия окон** — «rolling/weekly/monthly» или переведённые «5ч/неделя/месяц».
   Веб-клиент использует «Rolling/Weekly/Monthly».
5. **Автообновление** — опционально добавить `context.data.on("credential.switched", load)`.

## Как проверить

- Положить файл, открыть (или перезапустить) TUI → в сайдбаре появится блок «Go».
- Выполнить запрос к модели → после завершения хода процент обновится.
- Сверка: `opencode api get '/api/experimental/usage/limits'`.

## Текущее состояние (пример ответа API)

```json
{
  "data": {
    "workspace": { "id": "org_…", "name": "Personal", "usageURL": "https://opencode.ai/console/…" },
    "go": {
      "rolling": { "percent": 1, "limited": false, "resetsAt": 1796044511000 },
      "weekly":   { "percent": 0, "limited": false, "resetsAt": 1796601600000 },
      "monthly":  { "percent": 0, "limited": false, "resetsAt": 1798618263000 }
    },
    "budgets": []
  }
}
```
