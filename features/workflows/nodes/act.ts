import type { Stagehand } from "@browserbasehq/stagehand"

// Performs one natural-language action (click, type, scroll) on the active page.
// A success: false result is returned rather than thrown, so later nodes can
// read the outcome. Errors thrown by Stagehand itself still fail the run.
export const act = async ({
  stagehand,
  instruction,
}: {
  stagehand: Stagehand
  instruction: string
}) => {
  // Empty when the field was left blank or its {{ }} token resolved to nothing.
  if (!instruction?.trim()) throw new Error("Act needs an instruction")

  const {
    data: { success, message },
  } = await stagehand.act(instruction)

  const page = await stagehand.browser.context.activePage()
  if (!page) throw new Error("No active browser page")

  return { success, message, url: await page.url() }
}
