"use client"

import { format } from "date-fns"
import prettyMs from "pretty-ms"

import { NodeIcon } from "@/features/workflows/components/node-icon"
import { useWorkflowRuns } from "@/features/workflows/components/workflow-runs-provider"
import type { RunStep } from "@/features/workflows/tasks/run-workflow"
import { cn } from "@/lib/utils"

// The same node appears in every run, so picking out a step takes both ids.
export type StepSelection = {
  runId: string
  nodeId: string
}

const StepRow = ({
  step,
  isLive,
  isSelected,
  onClick,
}: {
  step: RunStep
  // Whether the step's run is still going. A step left "running" on a finished
  // run was cut off, so it must not keep spinning.
  isLive: boolean
  isSelected: boolean
  onClick: () => void
}) => {
  const isFailed = step.status === "failed"
  // Cut off by a cancel, timeout or crash: it ran but never finished. Without a
  // label it would read like a finished step that has no duration.
  const isStopped = step.status === "running" && !isLive

  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-md px-2 py-1 text-left text-xs hover:bg-accent/50",
        isSelected && "bg-accent hover:bg-accent",
        isFailed && "text-destructive",
        // Still "pending" means the node never ran (or hasn't yet).
        step.status === "pending" && "opacity-50"
      )}
    >
      <NodeIcon
        type={step.type}
        running={step.status === "running" && isLive}
      />
      <span className="flex-1 truncate">{step.title}</span>
      {isStopped && <span className="text-muted-foreground">Stopped</span>}
      {step.durationMs !== undefined && (
        <span
          className={cn("tabular-nums", !isFailed && "text-muted-foreground")}
        >
          {prettyMs(step.durationMs)}
        </span>
      )}
    </button>
  )
}

// Every run of the workflow, newest first, each followed by its steps.
export const LogsPanel = ({
  selection,
  onStepClick,
}: {
  selection: StepSelection | null
  onStepClick: (step: StepSelection) => void
}) => {
  const { runs, error } = useWorkflowRuns()

  return (
    <div className="flex size-full min-h-0 flex-col">
      <h2 className="px-3 py-1.5 text-xs font-medium text-muted-foreground uppercase">
        Logs
      </h2>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {/* A broken subscription (e.g. an expired token) would otherwise pass
            for a workflow that has no new runs. */}
        {error && (
          <p className="px-2 py-1 text-xs text-destructive">{error.message}</p>
        )}
        {!error && runs.length === 0 && (
          <p className="px-2 py-1 text-xs text-muted-foreground">No runs yet</p>
        )}

        {runs.map((run) => (
          <section key={run.id} className="not-first:mt-2">
            <h3 className="px-2 py-1 text-xs text-muted-foreground">
              {format(run.createdAt, "MMM d, HH:mm:ss")}
            </h3>

            {/* Without this a run with no steps is just a bare timestamp. */}
            {run.steps.length === 0 && !run.errorMessage && (
              <p className="px-2 py-1 text-xs text-muted-foreground">
                {run.isLive
                  ? "Waiting to start…"
                  : `No steps (${run.status.toLowerCase().replaceAll("_", " ")})`}
              </p>
            )}
            {/* A run can fail before reaching any step, such as on a cycle. */}
            {run.errorMessage &&
              !run.steps.some((step) => step.status === "failed") && (
                <p className="px-2 py-1 text-xs text-destructive">
                  {run.errorMessage}
                </p>
              )}

            {run.steps.map((step) => (
              <StepRow
                key={step.nodeId}
                step={step}
                isLive={run.isLive}
                isSelected={
                  selection?.runId === run.id &&
                  selection.nodeId === step.nodeId
                }
                onClick={() =>
                  onStepClick({ runId: run.id, nodeId: step.nodeId })
                }
              />
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
