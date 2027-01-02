"use client"

import { createContext, useContext, useMemo } from "react"
import { useRealtimeRunsWithTag } from "@trigger.dev/react-hooks"

import type {
  RunStep,
  runWorkflowTask,
} from "@/features/workflows/tasks/run-workflow"

type WorkflowRun = ReturnType<
  typeof useRealtimeRunsWithTag<typeof runWorkflowTask>
>["runs"][number]

export interface WorkflowRunSummary {
  id: string
  createdAt: Date
  status: WorkflowRun["status"]
  // True while the run is queued or executing, i.e. still producing steps. A
  // step left "running" on a run that isn't live was cut off (canceled, timed
  // out, crashed) and will never finish.
  isLive: boolean
  steps: RunStep[]
  // The Browserbase session to replay. Comes from the run's output, so it is
  // set only once a run that opened a browser has finished successfully.
  browserSessionId?: string
  // Why the run failed. Also covers failures before any step, such as a cycle.
  errorMessage?: string
}

interface WorkflowRunsContextValue {
  // Newest first. The realtime subscription only reaches back 24 hours.
  runs: WorkflowRunSummary[]
  // A problem with the subscription itself, not with any one run.
  error?: Error
}

const WorkflowRunsContext = createContext<WorkflowRunsContextValue | null>(null)

// Prefer the run's final output steps (complete, and guaranteed once it
// succeeds) and fall back to the metadata steps published while it runs, which
// are all a failed run leaves behind.
function summarizeRun(run: WorkflowRun): WorkflowRunSummary {
  const metadataSteps = run.metadata?.steps as RunStep[] | undefined

  return {
    id: run.id,
    createdAt: run.createdAt,
    status: run.status,
    isLive:
      run.status === "QUEUED" ||
      run.status === "DEQUEUED" ||
      run.status === "EXECUTING",
    steps: run.output?.steps ?? metadataSteps ?? [],
    // No metadata fallback: the recording isn't ready while the run is live.
    browserSessionId: run.output?.browserSessionId,
    errorMessage: run.error?.message,
  }
}

interface WorkflowRunsProviderProps {
  workflowId: string
  // A Public Access Token scoped to read this workflow's runs, minted on the
  // server (auth.createPublicToken) and handed down as a prop.
  accessToken: string
  children: React.ReactNode
}

// One shared realtime subscription to every run tagged workflow:<id>. Any
// component on the canvas reads it through the hooks below instead of opening
// its own socket.
export function WorkflowRunsProvider({
  workflowId,
  accessToken,
  children,
}: WorkflowRunsProviderProps) {
  const { runs, error } = useRealtimeRunsWithTag<typeof runWorkflowTask>(
    `workflow:${workflowId}`,
    { accessToken }
  )

  const value = useMemo<WorkflowRunsContextValue>(
    () => ({
      runs: runs
        .map(summarizeRun)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
      error,
    }),
    [runs, error]
  )

  return (
    <WorkflowRunsContext.Provider value={value}>
      {children}
    </WorkflowRunsContext.Provider>
  )
}

// Every run of this workflow with its steps.
export function useWorkflowRuns() {
  const ctx = useContext(WorkflowRunsContext)
  if (!ctx) {
    throw new Error(
      "useWorkflowRuns must be used within a WorkflowRunsProvider"
    )
  }
  return ctx
}

interface LatestRunSteps {
  steps: RunStep[]
  isLive: boolean
}

// The steps of the most recent run, plus whether it's still going.
export function useLatestRunSteps(): LatestRunSteps {
  const latest = useWorkflowRuns().runs.at(0)

  return { steps: latest?.steps ?? [], isLive: latest?.isLive ?? false }
}
