import type { Stagehand } from "@browserbasehq/stagehand"

// Finds the actionable elements matching a natural-language instruction on the
// active page, without acting on them.
export const observe = async ({
  stagehand,
  instruction,
}: {
  stagehand: Stagehand
  instruction: string
}) => {
  // Empty when the field was left blank or its {{ }} token resolved to nothing.
  if (!instruction?.trim()) throw new Error("Observe needs an instruction")

  const { data } = await stagehand.observe(instruction)

  // No matches is a valid answer, so it returns an empty list rather than failing.
  return {
    matches: data.map(({ selector, description }) => ({
      selector,
      description,
    })),
  }
}
