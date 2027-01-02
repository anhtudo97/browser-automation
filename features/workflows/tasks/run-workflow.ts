import toposort from "toposort"
import { logger, metadata, task } from "@trigger.dev/sdk"
import { browserbase, Stagehand } from "@browserbasehq/stagehand"
import { nodeExecutors } from "@/features/workflows/nodes/node-executors"
import type { NodeType } from "@/features/workflows/nodes/node-registry"
import { capRunSteps } from "@/features/workflows/lib/cap-run-steps"
import {
  interpolate,
  type NodeOutputs,
} from "@/features/workflows/lib/interpolate"
import { getWorkflow } from "@/features/workflows/data"

// One entry per node the run will walk, published to the run's metadata under
// "steps" so the client can watch each node move through its lifecycle live.
export type RunStep = {
  nodeId: string
  // Copied off the node when the run starts, so a past run still reads correctly
  // after its node is renamed or deleted. type keys into nodeRegistry (icon).
  type: NodeType
  title: string
  status: "pending" | "running" | "done" | "failed"
  // Set once an executor finishes or throws; a trigger has none.
  durationMs?: number
  // What the node returned. Capped in metadata, complete in the run's output.
  output?: unknown
  error?: string
}

// The Trigger.dev task the Run button fires. It loads the saved graph, works out
// what order the nodes should run in, and walks them. For now each node just
// announces itself — real execution (per-node executors, live progress, browser
// sessions) gets layered on from here.
export const runWorkflowTask = task({
  id: "run-workflow",
  run: async ({ workflowId, orgId }: { workflowId: string; orgId: string }) => {
    const workflow = await getWorkflow(orgId, workflowId)
    if (!workflow?.graph) throw new Error(`Workflow ${workflowId} has no graph`)

    const { nodes, edges } = workflow.graph
    const byId = new Map(nodes.map((n) => [n.id, n]))

    // Run only connected nodes — anything touching an edge. Orphans dropped on
    // the canvas are skipped. toposort orders them and throws on a cycle.
    const connected = new Set(edges.flatMap((e) => [e.source, e.target]))
    const order = toposort
      .array(
        nodes.map((n) => n.id),
        edges.map((e) => [e.source, e.target])
      )
      .filter((id) => connected.has(id))

    logger.log(`Running workflow ${workflow.name}`, { steps: order.length })

    // Seed every step as "pending" up front and publish, so the canvas can render
    // the full run as a list of spinners before any node starts. We mutate these
    // entries in place and re-publish on every status change below.
    const steps: RunStep[] = order.map((nodeId) => {
      const { type, title } = byId.get(nodeId)!.data
      return { nodeId, type, title, status: "pending" }
    })
    const publishSteps = () => metadata.set("steps", capRunSteps(steps))
    publishSteps()

    // The run owns one Browserbase session, opened lazily on the first browser step
    // and reused by every later one, so the recording spans the whole flow. The
    // LLM routes through Browserbase's Model Gateway (BROWSERBASE_API_KEY), so no
    // separate provider key is needed.
    let browser: Awaited<ReturnType<typeof browserbase.launch>> | undefined
    let stagehand: Stagehand | undefined
    // Identifies the session's recording for replay. Stays undefined when no
    // step needed a browser.
    let browserSessionId: string | undefined
    const getStagehand = async () => {
      if (stagehand) return stagehand
      browser = await browserbase.launch({
        apiKey: process.env.BROWSERBASE_API_KEY!,
      })
      browserSessionId = browser.sessionId
      stagehand = await Stagehand.create({
        browser,
        model: { modelName: "google/gemini-3.8-flash" },
      })
      return stagehand
    }

    // Closing Stagehand leaves the browser open, so close both. The finally keeps
    // a failed Stagehand close from leaving the Browserbase session running.
    const closeSession = async () => {
      try {
        await stagehand?.close()
      } finally {
        await browser?.close()
      }
    }

    // Each node's result, keyed by its id, so later nodes can pull from it.
    // Because we walk in dependency order, every id a node references is already
    // populated by the time we run it.
    const outputs: NodeOutputs = {}

    for (let i = 0; i < order.length; i++) {
      const id = order[i]
      const step = steps[i]
      const node = byId.get(id)!
      logger.log(`Running step: ${node.data.title}`)

      const executor = nodeExecutors[node.data.type]
      // A trigger has nothing to execute: the run starting is all it does.
      if (!executor) {
        step.status = "done"
        publishSteps()
        continue
      }

      // Mark running before the executor and flush immediately: the "done" set
      // below happens before the SDK's next background flush, so without forcing
      // it here the "running" state is overwritten and the canvas never spins.
      step.status = "running"
      publishSteps()
      await metadata.flush()

      const startedAt = performance.now()
      const elapsedMs = () => Math.round(performance.now() - startedAt)

      try {
        // Swap {{ nodeId.path }} placeholders for upstream output before running.
        const values = Object.fromEntries(
          Object.entries(node.data.values).map(([key, text]) => [
            key,
            interpolate({ text, outputs }),
          ])
        )
        outputs[id] = await executor({ values, getStagehand })
      } catch (error) {
        // Flush the "failed" state before the throw unwinds the run: a thrown run
        // returns no output, so this flushed metadata is the only way the client
        // ever learns which node failed and why.
        step.status = "failed"
        step.durationMs = elapsedMs()
        step.error = error instanceof Error ? error.message : String(error)
        publishSteps()
        await metadata.flush()
        await closeSession()
        throw error
      }

      step.status = "done"
      step.durationMs = elapsedMs()
      step.output = outputs[id]
      publishSteps()
    }

    await closeSession()

    return { steps, browserSessionId }
  },
})
