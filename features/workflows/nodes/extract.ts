import type { Stagehand } from "@browserbasehq/stagehand"

// Pulls the data described by a natural-language instruction off the active page.
// With no schema, Stagehand returns it as free text.
export const extract = async ({
  stagehand,
  instruction,
}: {
  stagehand: Stagehand
  instruction: string
}) => {
  // Empty when the field was left blank or its {{ }} token resolved to nothing.
  if (!instruction?.trim()) throw new Error("Extract needs an instruction")

  const {
    data: { extraction },
  } = await stagehand.extract(instruction)

  return { result: extraction }
}
