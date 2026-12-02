import { loadEnvConfig } from "@next/env"
import { defineConfig } from "drizzle-kit"

// drizzle-kit runs outside Next.js, so load .env* files the same way Next does
loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production")

export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema.ts",
  out: "./lib/db/migrations",
  // Only commands that connect (migrate, studio) need a real URL; generate doesn't
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  strict: true,
  verbose: true,
})
