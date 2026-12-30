import type { RunStep } from "@/features/workflows/tasks/run-workflow"

// Trigger.dev rejects run metadata over 256KB without throwing inside the task,
// so one large page extraction would silently freeze the live status. This is
// what all steps' outputs and errors may take, leaving room for the rest.
const DETAIL_BUDGET_BYTES = 200_000

// A value bigger than maxBytes becomes the start of its JSON, as a string.
function capValue(value: unknown, maxBytes: number) {
  if (value === undefined) return undefined

  const json = JSON.stringify(value)
  if (Buffer.byteLength(json) <= maxBytes) return value

  // A quarter, because one character can cost several bytes once re-encoded.
  return `${json.slice(0, Math.floor(maxBytes / 4))}… (truncated)`
}

// A copy of the steps that is safe to publish as run metadata, as plain JSON
// detached from the entries the task keeps mutating. Nothing is cut while it all
// fits; past that, each step's output and error get an equal share of the budget.
export function capRunSteps(steps: RunStep[]) {
  const json = JSON.stringify(steps)
  if (Buffer.byteLength(json) <= DETAIL_BUDGET_BYTES) return JSON.parse(json)

  const maxBytes = Math.floor(DETAIL_BUDGET_BYTES / steps.length)

  return JSON.parse(
    JSON.stringify(
      steps.map((step) => ({
        ...step,
        output: capValue(step.output, maxBytes),
        error: capValue(step.error, maxBytes),
      }))
    )
  )
}
