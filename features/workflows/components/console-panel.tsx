"use client"

import { useState } from "react"

import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { InspectorPanel } from "@/features/workflows/components/inspector-panel"
import {
  LogsPanel,
  type StepSelection,
} from "@/features/workflows/components/logs-panel"
import { useWorkflowRuns } from "@/features/workflows/components/workflow-runs-provider"

// The console below the canvas. It owns which step is selected, so anything
// shown next to the logs can read the same selection.
export const ConsolePanel = () => {
  const [selection, setSelection] = useState<StepSelection | null>(null)
  const { runs } = useWorkflowRuns()

  // Looked up on every render so the inspector follows the step while it runs.
  const selectedRun = runs.find((run) => run.id === selection?.runId)
  const selectedStep = selectedRun?.steps.find(
    (step) => step.nodeId === selection?.nodeId
  )

  // Clicking the selected step again deselects it.
  const toggleStep = (step: StepSelection) => {
    setSelection((current) =>
      current?.runId === step.runId && current.nodeId === step.nodeId
        ? null
        : step
    )
  }

  // The logs stay in the same panel either way, so selecting a step doesn't
  // remount them and lose their scroll position.
  return (
    <ResizablePanelGroup orientation="horizontal" className="size-full">
      <ResizablePanel id="logs" minSize="12rem">
        <LogsPanel selection={selection} onStepClick={toggleStep} />
      </ResizablePanel>
      {selectedRun && selectedStep && (
        <>
          <ResizableHandle />
          <ResizablePanel id="inspector" defaultSize="60%" minSize="16rem">
            {/* Keyed so another step's output starts scrolled to the top. */}
            <InspectorPanel
              key={`${selectedRun.id}:${selectedStep.nodeId}`}
              step={selectedStep}
              isLive={selectedRun.isLive}
            />
          </ResizablePanel>
        </>
      )}
    </ResizablePanelGroup>
  )
}
