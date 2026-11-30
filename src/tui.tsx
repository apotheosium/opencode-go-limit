import { Plugin } from "@opencode/plugin/tui"
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js"

type Window = "rolling" | "weekly" | "monthly"

type Meter = { percent: number; limited: boolean; resetsAt: number }

/** The part of the usage response this plugin reads; the client response is assignable to it. */
type Limits = { go?: Record<Window, Meter> }

const WINDOWS: ReadonlyArray<{ id: Window; label: string }> = [
  { id: "rolling", label: "Rolling" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
]

const GAUGE_WIDTH = 11
const GAUGE_HEIGHT = 5

const LEVELS = {
  dark: {
    low: "#4ade80",
    mid: "#facc15",
    high: "#f87171",
  },
  light: {
    low: "#16a34a",
    mid: "#ca8a04",
    high: "#dc2626",
  },
} as const

function formatReset(at: number) {
  const date = new Date(at)
  // ICU puts a narrow no-break space before AM/PM, which terminals may draw at the wrong width.
  const time = date
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    .replace(/\u202f/g, " ")
  if (date.toDateString() === new Date().toDateString()) return time
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

function center(text: string, width: number) {
  const pad = Math.max(0, width - text.length)
  const left = Math.floor(pad / 2)
  return " ".repeat(left) + text + " ".repeat(pad - left)
}

type Cell = { char: string; fill: boolean }

// Each braille character holds a 2×4 grid of subpixels, enough for a smooth
// arc at terminal resolution.
const DOTS: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0, 0],
  [0, 1, 1],
  [0, 2, 2],
  [1, 0, 3],
  [1, 1, 4],
  [1, 2, 5],
  [0, 3, 6],
  [1, 3, 7],
]

/**
 * Draws a 270° speedometer arc, open at the bottom. The whole track stays
 * visible; the share below `percent` is drawn in the level color, starting at
 * the bottom-left and running clockwise.
 */
function gauge(percent: number) {
  const width = GAUGE_WIDTH * 2
  const cx = width / 2
  // The bottom quarter of the circle is the opening, so it may sit past the
  // box: shifting the centre down lets the visible arc use every row.
  const outer = width / 2 - 0.5
  const cy = outer
  const inner = outer - 2.2
  const rows: Cell[][] = []

  for (let y = 0; y < GAUGE_HEIGHT; y++) {
    const row: Cell[] = []
    for (let x = 0; x < GAUGE_WIDTH; x++) {
      let filled = 0
      let track = 0
      for (const [dx, dy, bit] of DOTS) {
        const sx = x * 2 + dx + 0.5
        const sy = y * 4 + dy + 0.5
        const radius = Math.hypot(sx - cx, sy - cy)
        if (radius < inner || radius > outer) continue
        let angle = (Math.atan2(sy - cy, sx - cx) * 180) / Math.PI
        if (angle < 0) angle += 360
        if (angle < 135 && angle > 45) continue
        const t = (angle >= 135 ? angle - 135 : angle + 225) / 270
        if (t <= percent / 100) filled += 1 << bit
        else track += 1 << bit
      }
      const bits = filled | track
      if (!bits) {
        row.push({ char: " ", fill: false })
        continue
      }
      // Keep the ring outline identical at every percentage; only its color
      // changes. A cell joins the fill once most of its ring pixels do, which
      // keeps 2%, 4% and 10% visibly apart instead of rounding them all up.
      row.push({ char: String.fromCodePoint(0x2800 + bits), fill: filled >= track })
    }
    rows.push(row)
  }

  // Put the percentage in the hole at the middle of the ring.
  const label = `${Math.round(percent)}%`
  const row = rows[Math.floor((GAUGE_HEIGHT - 1) / 2)]
  const start = Math.max(0, Math.floor((GAUGE_WIDTH - label.length) / 2))
  for (let i = 0; i < label.length; i++) row[start + i] = { char: label[i]!, fill: true }

  return rows
}

function runs(row: Cell[]) {
  const result: Array<{ text: string; fill: boolean }> = []
  for (const cell of row) {
    const last = result[result.length - 1]
    if (last && last.fill === cell.fill) last.text += cell.char
    else result.push({ text: cell.char, fill: cell.fill })
  }
  return result
}

function SidebarGo(props: { context: Plugin.Context; sessionID: string }) {
  const theme = props.context.theme
  const levels = LEVELS[props.context.themeMode]
  const [info, setInfo] = createSignal<Limits | null | undefined>(undefined)

  const directory = createMemo(
    () =>
      props.context.data.session.get(props.sessionID)?.location.directory ??
      props.context.location?.directory ??
      props.context.data.location.default().directory,
  )

  // Only the newest request may land, so a slow response for a previous
  // session never overwrites the current sidebar.
  let generation = 0
  const load = (target = directory()) => {
    const current = ++generation
    return props.context.client.experimental.usage
      .limits({ location: { directory: target } })
      .then((res) => {
        if (current === generation) setInfo(res.data)
      })
      .catch(() => {
        // Keep the last known values on a transient failure.
        if (current === generation && info() === undefined) setInfo(null)
      })
  }

  createEffect(() => {
    void load(directory())
  })

  // A failed or interrupted turn still spends Go quota, so every turn end
  // refreshes the meter.
  const refresh = (event: { data: { sessionID: string } }) => {
    if (event.data.sessionID === props.sessionID) void load()
  }
  const stops = [
    props.context.data.on("session.execution.succeeded", refresh),
    props.context.data.on("session.execution.failed", refresh),
    props.context.data.on("session.execution.interrupted", refresh),
    props.context.data.on("credential.switched", () => {
      setInfo(undefined)
      void load()
    }),
    props.context.data.on("credential.updated", () => {
      setInfo(undefined)
      void load()
    }),
  ]
  onCleanup(() => {
    for (const stop of stops) stop()
  })

  const gauges = createMemo(() => {
    const go = info()?.go
    if (!go) return []
    return WINDOWS.map((window) => {
      const meter = go[window.id]
      const percent = Math.round(meter.percent)
      const color = meter.limited || percent >= 85 ? levels.high : percent >= 60 ? levels.mid : levels.low
      return {
        label: window.label,
        percent,
        color,
        reset: formatReset(meter.resetsAt),
        rows: gauge(meter.percent),
      }
    })
  })

  return (
    <Show when={gauges().length > 0}>
      <box>
        <text fg={theme.text.base}>
          <b>Go</b>
        </text>
        <box flexDirection="row" width="100%" justifyContent="space-between">
          <For each={gauges()}>
            {(item) => (
              <box flexDirection="column" width={GAUGE_WIDTH}>
                <text fg={theme.text.muted}>{center(item.label, GAUGE_WIDTH)}</text>
                <For each={item.rows}>
                  {(row) => (
                    <text>
                      <For each={runs(row)}>
                        {(run) => (
                          <span style={{ fg: run.fill ? item.color : theme.text.muted }}>{run.text}</span>
                        )}
                      </For>
                    </text>
                  )}
                </For>
                <text fg={theme.text.muted}>{center(item.reset, GAUGE_WIDTH)}</text>
              </box>
            )}
          </For>
        </box>
      </box>
    </Show>
  )
}

export default Plugin.define({
  id: "opencode-go-limit",
  setup(context) {
    context.ui.slot({
      append: "sidebar.content",
      render: (input) => <SidebarGo context={context} sessionID={input.sessionID} />,
    })
  },
})
