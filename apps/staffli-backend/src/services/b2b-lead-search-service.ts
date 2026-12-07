import { z } from "zod"
import { createOpenAI } from "@ai-sdk/openai"
import { generateObject, generateText } from "ai"
import { Environment } from "../env"

const SearchResultSchema = z.object({
  title: z.string().optional(),
  link: z.string(),
  snippet: z.string().optional()
})

const LeadCandidateSchema = z.object({
  name: z.string(),
  title: z.string().optional(),
  organization: z.string().optional(),
  location: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  sourceUrl: z.string().url().optional(),
  confidence: z.enum(["low", "medium", "high"])
})

export type LeadCandidate = z.infer<typeof LeadCandidateSchema>

type LeadSearchInput = {
  roles: string
  organizationTypes: string
  region?: string
  extraContext?: string
}

async function fetchSerperResults(apiKey: string, query: string) {
  const response = await fetch("https://google.serper.dev/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-API-KEY": apiKey
    },
    body: JSON.stringify({
      q: query,
      num: 8
    })
  })

  if (!response.ok) {
    const message = await response.text()
    throw new Error(`Serper search failed: ${message}`)
  }

  const data = await response.json()
  const parsed = z
    .object({ organic: z.array(SearchResultSchema).optional() })
    .parse(data)

  return parsed
}

async function fetchPageSummary(url: string) {
  const response = await fetch(`https://r.jina.ai/http://${url.replace(/^https?:\/\//, "")}`)

  if (!response.ok) {
    throw new Error(`Failed to fetch page summary for ${url}`)
  }

  const text = await response.text()
  const trimmed = text.replace(/\s+/g, " ").slice(0, 3000)
  const emails = Array.from(
    new Set(trimmed.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [])
  )

  return { snippet: trimmed, emails }
}

export async function findLeadsFromSearch(
  envVars: Environment,
  input: LeadSearchInput
): Promise<LeadCandidate[]> {
  const openai = createOpenAI({
    apiKey: envVars.OPENAI_API_KEY
  })

  const searchPrompt = `
Create a short web search query to find contact details for decision makers.
Roles: ${input.roles}
Organization types: ${input.organizationTypes}
Region: ${input.region ?? "Any"}
Extra context: ${input.extraContext ?? "None"}

Return only the query string.`

  const queryResponse = await generateText({
    model: openai("gpt-4o-mini"),
    prompt: searchPrompt
  })

  const query = queryResponse.replace(/^\"|\"$/g, "").trim()
  const results = await fetchSerperResults(envVars.SERPER_API_KEY, query)
  const organic = results.organic ?? []

  const pageSummaries = await Promise.all(
    organic.slice(0, 5).map(async (result) => {
      try {
        const summary = await fetchPageSummary(result.link)
        return {
          ...result,
          summary: summary.snippet,
          emails: summary.emails
        }
      } catch (error) {
        return {
          ...result,
          summary: result.snippet ?? "",
          emails: []
        }
      }
    })
  )

  const extractionPrompt = `
You are a B2B sales assistant. Using the search results and page summaries, identify real people to contact.
Only use details that appear in the provided summaries. If a field is missing, omit it.

Target roles: ${input.roles}
Target organizations: ${input.organizationTypes}
Region: ${input.region ?? "Any"}
Extra context: ${input.extraContext ?? "None"}

Search results:
${pageSummaries
  .map(
    (result, index) =>
      `Result ${index + 1}:
Title: ${result.title ?? ""}
URL: ${result.link}
Snippet: ${result.summary ?? ""}
Emails: ${result.emails.join(", ")}`
  )
  .join("\n\n")}
`

  const leadSchema = z.object({
    leads: z.array(LeadCandidateSchema).max(10)
  })

  const { object } = await generateObject({
    model: openai("gpt-4o-mini", { structuredOutputs: true }),
    schema: leadSchema,
    prompt: extractionPrompt
  })

  return object.leads.map((lead) => ({
    ...lead,
    sourceUrl: lead.sourceUrl ?? undefined
  }))
}
