"use client"

import { useState } from "react"

import {
  LogsPanel,
  type StepSelection,
} from "@/features/workflows/components/logs-panel"

// The console below the canvas. It owns which step is selected, so anything
// shown next to the logs can read the same selection.
export const ConsolePanel = () => {
  const [selection, setSelection] = useState<StepSelection | null>(null)

  // Clicking the selected step again deselects it.
  const toggleStep = (step: StepSelection) => {
    setSelection((current) =>
      current?.runId === step.runId && current.nodeId === step.nodeId
        ? null
        : step
    )
  }

  return <LogsPanel selection={selection} onStepClick={toggleStep} />
}
