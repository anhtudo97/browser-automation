"use client"

import { CodeBlock, CodeBlockContent } from "@/components/ui/code-block"
import type { RunStep } from "@/features/workflows/tasks/run-workflow"

// Why a step that didn't fail has no output to show.
function emptyNote(status: RunStep["status"], isLive: boolean) {
  if (status === "pending") {
    return isLive ? "Waiting to run…" : "This step never ran."
  }
  if (status === "running") {
    return isLive ? "Still running…" : "Stopped before it finished."
  }
  return "This step has no output."
}

// What the step selected in the logs produced: its error if it failed,
// otherwise its output, otherwise why there is neither.
export const InspectorPanel = ({
  step,
  isLive,
}: {
  step: RunStep
  // Whether the step's run is still going.
  isLive: boolean
}) => {
  const isFailed = step.status === "failed"

  // An output too big for run metadata arrives as a cut-off string, which reads
  // better as it is than re-encoded with every quote escaped.
  const text = isFailed
    ? step.error || "The step failed without an error message."
    : typeof step.output === "string"
      ? step.output
      : JSON.stringify(step.output, null, 2)

  return (
    <div className="flex size-full min-h-0 flex-col">
      <h2 className="truncate px-3 py-1.5 text-xs font-medium text-muted-foreground uppercase">
        {isFailed ? "Error" : "Output"} · {step.title}
      </h2>
      <div className="flex min-h-0 flex-1 flex-col px-2 pb-2">
        {/* JSON.stringify gives undefined when there is no output. */}
        {text === undefined ? (
          <p className="px-1 py-1 text-xs text-muted-foreground">
            {emptyNote(step.status, isLive)}
          </p>
        ) : (
          <CodeBlock
            size="sm"
            variant={isFailed ? "destructive" : "default"}
            className="min-h-0"
          >
            <CodeBlockContent wrap>{text}</CodeBlockContent>
          </CodeBlock>
        )}
      </div>
    </div>
  )
}
