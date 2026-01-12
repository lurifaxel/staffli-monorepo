import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { hcWithType } from "@staffli/staffli-backend/src/hono-client"
import { ApiError } from "../../../errors/ApiError"
import type {
  B2BBookProject,
  B2BEmailDraft,
  B2BLead,
  B2BBookImageSlot,
  B2BBookImage
} from "@staffli/staffli-backend/src/db/schema/b2b"

import { Badge } from "@staffli/ui/components/badge"
import { Button } from "@staffli/ui/components/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@staffli/ui/components/card"
import { Input } from "@staffli/ui/components/input"
import { Progress } from "@staffli/ui/components/progress"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@staffli/ui/components/table"
import { Textarea } from "@staffli/ui/components/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@staffli/ui/components/select"

type LeadSearchResponse = { searchId: string; leads: B2BLead[] }
type PipelineResponse = { total: number; summary: { status: string; count: number }[] }
type LeadsResponse = { leads: B2BLead[] }
type DraftsResponse = { drafts: B2BEmailDraft[] }
type ProjectsResponse = {
  projects: Array<B2BBookProject & { slots: Array<B2BBookImageSlot & { images: B2BBookImage[] }> }>
}

const client = hcWithType(import.meta.env.VITE_BASE_API_URL)

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const data = await response.json()
    if (data.name && data.message) {
      throw new ApiError(data)
    }
    throw new Error(data.message || "Request failed")
  }
  return response.json()
}

function B2BAdminPage() {
  const queryClient = useQueryClient()
  const [searchForm, setSearchForm] = useState({
    roles: "",
    organizationTypes: "",
    region: "",
    extraContext: ""
  })
  const [draftForm, setDraftForm] = useState({
    leadId: "",
    fromEmail: "",
    subject: "",
    body: "",
    templateContext: ""
  })
  const [projectForm, setProjectForm] = useState({
    organizationName: "",
    leadId: ""
  })
  const [slotDraft, setSlotDraft] = useState({
    title: "",
    prompt: ""
  })
  const [slots, setSlots] = useState<Array<{ title: string; prompt: string }>>([])
  const [editInstructions, setEditInstructions] = useState<Record<string, string>>({})

  const leadsQuery = useQuery<LeadsResponse>({
    queryKey: ["b2b", "leads"],
    queryFn: async () => handleResponse(await client.b2b.leads.$get({ query: {} }))
  })

  const pipelineQuery = useQuery<PipelineResponse>({
    queryKey: ["b2b", "pipeline"],
    queryFn: async () => handleResponse(await client.b2b.pipeline.$get())
  })

  const draftsQuery = useQuery<DraftsResponse>({
    queryKey: ["b2b", "drafts"],
    queryFn: async () => handleResponse(await client.b2b["email-drafts"].$get())
  })

  const projectsQuery = useQuery<ProjectsResponse>({
    queryKey: ["b2b", "projects"],
    queryFn: async () => handleResponse(await client.b2b["book-projects"].$get())
  })

  const leadSearchMutation = useMutation({
    mutationFn: async () =>
      handleResponse<LeadSearchResponse>(
        await client.b2b["lead-searches"].$post({
          json: {
            roles: searchForm.roles,
            organizationTypes: searchForm.organizationTypes,
            region: searchForm.region || undefined,
            extraContext: searchForm.extraContext || undefined
          }
        })
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["b2b", "leads"] })
      queryClient.invalidateQueries({ queryKey: ["b2b", "pipeline"] })
    }
  })

  const updateLeadMutation = useMutation({
    mutationFn: async (payload: { id: string; status: string }) =>
      handleResponse<{ lead: B2BLead }>(
        await client.b2b.leads[":id"].$patch({
          param: { id: payload.id },
          json: { status: payload.status }
        })
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["b2b", "leads"] })
      queryClient.invalidateQueries({ queryKey: ["b2b", "pipeline"] })
    }
  })

  const createDraftMutation = useMutation({
    mutationFn: async () =>
      handleResponse<{ draft: B2BEmailDraft }>(
        await client.b2b["email-drafts"].$post({
          json: {
            leadId: draftForm.leadId,
            fromEmail: draftForm.fromEmail,
            subject: draftForm.subject || undefined,
            body: draftForm.body || undefined,
            templateContext: draftForm.templateContext || undefined
          }
        })
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["b2b", "drafts"] })
      setDraftForm({
        leadId: "",
        fromEmail: draftForm.fromEmail,
        subject: "",
        body: "",
        templateContext: ""
      })
    }
  })

  const createProjectMutation = useMutation({
    mutationFn: async () =>
      handleResponse(
        await client.b2b["book-projects"].$post({
          json: {
            organizationName: projectForm.organizationName,
            leadId: projectForm.leadId || undefined,
            slots
          }
        })
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["b2b", "projects"] })
      setProjectForm({ organizationName: "", leadId: "" })
      setSlots([])
    }
  })

  const updateSlotMutation = useMutation({
    mutationFn: async (payload: { id: string; prompt: string }) =>
      handleResponse(
        await client.b2b["book-image-slots"][":id"].$patch({
          param: { id: payload.id },
          json: { prompt: payload.prompt }
        })
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["b2b", "projects"] })
    }
  })

  const generateImageMutation = useMutation({
    mutationFn: async (slotId: string) =>
      handleResponse(
        await client.b2b["book-image-slots"][":id"].generate.$post({
          param: { id: slotId }
        })
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["b2b", "projects"] })
    }
  })

  const editImageMutation = useMutation({
    mutationFn: async (payload: { slotId: string; instruction: string; baseImageId?: string }) =>
      handleResponse(
        await client.b2b["book-image-slots"][":id"].edit.$post({
          param: { id: payload.slotId },
          json: { instruction: payload.instruction, baseImageId: payload.baseImageId }
        })
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["b2b", "projects"] })
    }
  })

  const selectImageMutation = useMutation({
    mutationFn: async (payload: { slotId: string; imageId: string }) =>
      handleResponse(
        await client.b2b["book-image-slots"][":id"].select.$post({
          param: { id: payload.slotId },
          json: { imageId: payload.imageId }
        })
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["b2b", "projects"] })
    }
  })

  const uploadImageMutation = useMutation({
    mutationFn: async (payload: { slotId: string; file: File }) => {
      const formData = new FormData()
      formData.append("file", payload.file)
      const response = await fetch(
        `${import.meta.env.VITE_BASE_API_URL}/b2b/book-image-slots/${payload.slotId}/upload`,
        {
          method: "POST",
          body: formData
        }
      )
      return handleResponse(response)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["b2b", "projects"] })
    }
  })

  const totalOpportunities = pipelineQuery.data?.total ?? 0

  const availableLeads = leadsQuery.data?.leads ?? []

  const leadOptions = useMemo(
    () =>
      availableLeads.filter((lead) => lead.email).map((lead) => ({
        id: lead.id,
        label: `${lead.name} (${lead.organization ?? "Unknown org"})`,
        email: lead.email ?? ""
      })),
    [availableLeads]
  )

  const pipelineStages = pipelineQuery.data?.summary ?? []

  return (
    <div className="flex flex-col gap-6">
      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold">B2B Sales & Fulfillment Command</h1>
            <p className="text-muted-foreground">
              Find decision makers, track deals, draft outreach, and orchestrate book creation
              for clubs and organizations.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Badge variant="secondary" className="text-sm">
              Total opportunities: {totalOpportunities}
            </Badge>
            <Badge className="text-sm">AI assisted</Badge>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <CardTitle>AI lead finder</CardTitle>
            <CardDescription>
              Describe the organizations and roles to target. We surface real people with contact
              confidence scoring.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 md:grid-cols-3">
              <Input
                placeholder="Roles (e.g. Club Director, Partnerships)"
                value={searchForm.roles}
                onChange={(event) => setSearchForm({ ...searchForm, roles: event.target.value })}
              />
              <Input
                placeholder="Organization type"
                value={searchForm.organizationTypes}
                onChange={(event) =>
                  setSearchForm({ ...searchForm, organizationTypes: event.target.value })
                }
              />
              <Input
                placeholder="Region"
                value={searchForm.region}
                onChange={(event) => setSearchForm({ ...searchForm, region: event.target.value })}
              />
            </div>
            <Textarea
              rows={3}
              placeholder="Add extra context, budget range, season timing, or events."
              value={searchForm.extraContext}
              onChange={(event) =>
                setSearchForm({ ...searchForm, extraContext: event.target.value })
              }
            />
            <div className="flex flex-wrap gap-3">
              <Button
                disabled={
                  leadSearchMutation.isPending ||
                  !searchForm.roles ||
                  !searchForm.organizationTypes
                }
                onClick={() => leadSearchMutation.mutate()}
              >
                Run AI search
              </Button>
            </div>
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Contact</TableHead>
                    <TableHead>Organization</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Confidence</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {availableLeads.map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell>
                        <div className="font-medium">{lead.name}</div>
                        <div className="text-sm text-muted-foreground">{lead.title}</div>
                        {lead.email ? (
                          <div className="text-xs text-muted-foreground">{lead.email}</div>
                        ) : null}
                      </TableCell>
                      <TableCell>{lead.organization}</TableCell>
                      <TableCell>{lead.location}</TableCell>
                      <TableCell>
                        <Badge variant={lead.confidence === "high" ? "default" : "secondary"}>
                          {lead.confidence}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={lead.status}
                          onValueChange={(value) =>
                            updateLeadMutation.mutate({ id: lead.id, status: value })
                          }
                        >
                          <SelectTrigger className="w-36">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[
                              "new",
                              "researching",
                              "contacted",
                              "qualified",
                              "proposal",
                              "won",
                              "lost"
                            ].map((status) => (
                              <SelectItem key={status} value={status}>
                                {status}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                    </TableRow>
                  ))}
                  {availableLeads.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-sm text-muted-foreground">
                        No leads yet. Run an AI search to populate results.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>CRM pulse</CardTitle>
            <CardDescription>Lightweight pipeline with the essentials at a glance.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {pipelineStages.map((stage) => (
              <div key={stage.status} className="rounded-lg border p-4">
                <div className="flex items-center justify-between">
                  <div className="font-semibold capitalize">{stage.status}</div>
                  <Badge variant="secondary">{stage.count}</Badge>
                </div>
                <Progress
                  value={totalOpportunities ? (stage.count / totalOpportunities) * 100 : 0}
                  className="mt-3"
                />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Draft outreach in One.com</CardTitle>
            <CardDescription>
              Generate personalized emails that land directly in the One.com mailbox as drafts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <Input
                placeholder="From email"
                value={draftForm.fromEmail}
                onChange={(event) =>
                  setDraftForm({ ...draftForm, fromEmail: event.target.value })
                }
              />
              <Select
                value={draftForm.leadId}
                onValueChange={(value) => setDraftForm({ ...draftForm, leadId: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a lead" />
                </SelectTrigger>
                <SelectContent>
                  {leadOptions.map((lead) => (
                    <SelectItem key={lead.id} value={lead.id}>
                      {lead.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                placeholder="Subject (optional)"
                value={draftForm.subject}
                onChange={(event) => setDraftForm({ ...draftForm, subject: event.target.value })}
              />
              <Textarea
                rows={5}
                placeholder="Body (leave empty to generate)"
                value={draftForm.body}
                onChange={(event) => setDraftForm({ ...draftForm, body: event.target.value })}
              />
              <Textarea
                rows={3}
                placeholder="Template context (tone, offer, CTA)"
                value={draftForm.templateContext}
                onChange={(event) =>
                  setDraftForm({ ...draftForm, templateContext: event.target.value })
                }
              />
            </div>
            <div className="flex gap-3">
              <Button
                disabled={
                  createDraftMutation.isPending || !draftForm.leadId || !draftForm.fromEmail
                }
                onClick={() => createDraftMutation.mutate()}
              >
                Create One.com draft
              </Button>
            </div>
            <div className="space-y-2">
              {draftsQuery.data?.drafts.map((draft) => (
                <div key={draft.id} className="rounded-lg border px-3 py-2">
                  <div className="font-medium">{draft.subject}</div>
                  <div className="text-sm text-muted-foreground">
                    {draft.toEmail} • {draft.status}
                  </div>
                </div>
              ))}
              {draftsQuery.data?.drafts.length === 0 && (
                <p className="text-sm text-muted-foreground">No drafts created yet.</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Book creation studio</CardTitle>
            <CardDescription>
              Control prompts per image, regenerate variants, and pick the final assets for each
              organization.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="rounded-lg border p-4 space-y-3">
              <div className="font-medium">Create a new project</div>
              <Input
                placeholder="Organization name"
                value={projectForm.organizationName}
                onChange={(event) =>
                  setProjectForm({ ...projectForm, organizationName: event.target.value })
                }
              />
              <Select
                value={projectForm.leadId}
                onValueChange={(value) => setProjectForm({ ...projectForm, leadId: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Link to lead (optional)" />
                </SelectTrigger>
                <SelectContent>
                  {availableLeads.map((lead) => (
                    <SelectItem key={lead.id} value={lead.id}>
                      {lead.name} • {lead.organization ?? "Unknown org"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="grid gap-3 md:grid-cols-[0.6fr_1fr_auto]">
                <Input
                  placeholder="Slot title (e.g. Front cover)"
                  value={slotDraft.title}
                  onChange={(event) => setSlotDraft({ ...slotDraft, title: event.target.value })}
                />
                <Input
                  placeholder="Prompt for this slot"
                  value={slotDraft.prompt}
                  onChange={(event) => setSlotDraft({ ...slotDraft, prompt: event.target.value })}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (!slotDraft.title || !slotDraft.prompt) return
                    setSlots([...slots, { ...slotDraft }])
                    setSlotDraft({ title: "", prompt: "" })
                  }}
                >
                  Add slot
                </Button>
              </div>
              {slots.length > 0 && (
                <div className="space-y-2">
                  {slots.map((slot, index) => (
                    <div key={`${slot.title}-${index}`} className="text-sm text-muted-foreground">
                      {slot.title}: {slot.prompt}
                    </div>
                  ))}
                </div>
              )}
              <Button
                disabled={!projectForm.organizationName || slots.length === 0}
                onClick={() => createProjectMutation.mutate()}
              >
                Create project
              </Button>
            </div>

            {projectsQuery.data?.projects.map((project) => (
              <div key={project.id} className="rounded-lg border p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-lg font-semibold">{project.organizationName}</div>
                    <div className="text-sm text-muted-foreground">Status: {project.status}</div>
                  </div>
                  <Badge variant="secondary">{project.slots.length} slots</Badge>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  {project.slots.map((slot) => (
                    <div key={slot.id} className="rounded-lg border p-3 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="font-medium">{slot.title}</div>
                        <Badge variant="outline">{slot.status}</Badge>
                      </div>
                      <Textarea
                        rows={3}
                        defaultValue={slot.prompt}
                        onBlur={(event) =>
                          updateSlotMutation.mutate({
                            id: slot.id,
                            prompt: event.currentTarget.value
                          })
                        }
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => generateImageMutation.mutate(slot.id)}
                        >
                          Regenerate
                        </Button>
                        <Input
                          placeholder="Edit instruction"
                          value={editInstructions[slot.id] ?? ""}
                          onChange={(event) =>
                            setEditInstructions({
                              ...editInstructions,
                              [slot.id]: event.target.value
                            })
                          }
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!editInstructions[slot.id]}
                          onClick={() =>
                            editImageMutation.mutate({
                              slotId: slot.id,
                              instruction: editInstructions[slot.id]
                            })
                          }
                        >
                          Edit with AI
                        </Button>
                        <Input
                          type="file"
                          accept="image/png"
                          onChange={(event) => {
                            const file = event.target.files?.[0]
                            if (file) {
                              uploadImageMutation.mutate({ slotId: slot.id, file })
                            }
                          }}
                        />
                      </div>
                      {slot.images.length > 0 ? (
                        <div className="grid gap-2">
                          {slot.images.map((image) => (
                            <div
                              key={image.id}
                              className="flex items-center gap-3 rounded border p-2"
                            >
                              <img
                                src={image.storageUrl}
                                alt={image.prompt}
                                className="h-16 w-16 rounded object-cover"
                              />
                              <div className="flex-1 text-sm">
                                <div className="font-medium">{image.source}</div>
                                <div className="text-xs text-muted-foreground">
                                  {image.prompt}
                                </div>
                              </div>
                              <Button
                                size="sm"
                                variant={slot.selectedImageId === image.id ? "default" : "outline"}
                                onClick={() =>
                                  selectImageMutation.mutate({
                                    slotId: slot.id,
                                    imageId: image.id
                                  })
                                }
                              >
                                {slot.selectedImageId === image.id ? "Selected" : "Use"}
                              </Button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">No images yet.</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default B2BAdminPage
