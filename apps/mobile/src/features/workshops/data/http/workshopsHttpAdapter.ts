import { z } from "zod";
import type { HttpClient } from "@/shared/transport";
import type {
  AssignedWorkshopDetail,
  AssignedWorkshopsPage,
  AssignedWorkshopsQuery,
} from "../../model/workshopTypes";
import type { WorkshopsService } from "../../services/workshopsService";

const workshopStatusSchema = z.enum(["PUBLISHED", "COMPLETED"]);

const assignedWorkshopSummarySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().nullish(),
  coverImageUrl: z.string().nullish(),
  location: z.string().min(1),
  startsAt: z.string().min(1),
  endsAt: z.string().min(1),
  timezone: z.string().nullish(),
  status: workshopStatusSchema,
  organizationName: z.string().min(1),
  assignedAt: z.string().min(1),
});

const workshopSpeakerSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  bio: z.string().nullish(),
  avatarUrl: z.string().nullish(),
  linkedinUrl: z.string().nullish(),
  email: z.string().min(1),
  sortOrder: z.number().int(),
});

const assignedWorkshopDetailSchema = assignedWorkshopSummarySchema.extend({
  capacity: z.number().int().nonnegative(),
  speakers: z.array(workshopSpeakerSchema),
});

const assignedWorkshopsPageSchema = z.object({
  items: z.array(assignedWorkshopSummarySchema),
  cursor: z.object({
    nextCursor: z.string().nullish(),
    hasMore: z.boolean(),
  }),
});

function buildQueryString(query: AssignedWorkshopsQuery): string {
  const params = new URLSearchParams();
  params.set("size", String(query.size));
  if (query.cursor) params.set("cursor", query.cursor);
  if (query.status) params.set("status", query.status);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.q) params.set("q", query.q);
  return params.toString();
}

export function createWorkshopsHttpAdapter(
  httpClient: HttpClient,
): WorkshopsService {
  return {
    async listAssigned(
      query: AssignedWorkshopsQuery,
    ): Promise<AssignedWorkshopsPage> {
      const qs = buildQueryString(query);
      const data = await httpClient.request<unknown>(
        `/api/v1/workshops/assigned?${qs}`,
        { method: "GET" },
      );
      const parsed = assignedWorkshopsPageSchema.parse(data);
      return {
        items: parsed.items.map((item) => ({
          id: item.id,
          title: item.title,
          slug: item.slug,
          location: item.location,
          startsAt: item.startsAt,
          endsAt: item.endsAt,
          status: item.status,
          organizationName: item.organizationName,
          assignedAt: item.assignedAt,
          ...(item.description != null
            ? { description: item.description }
            : {}),
          ...(item.coverImageUrl != null
            ? { coverImageUrl: item.coverImageUrl }
            : {}),
          ...(item.timezone != null ? { timezone: item.timezone } : {}),
        })),
        cursor: {
          nextCursor: parsed.cursor.nextCursor ?? null,
          hasMore: parsed.cursor.hasMore,
        },
      };
    },

    async getAssignedDetail(
      workshopId: string,
    ): Promise<AssignedWorkshopDetail> {
      const data = await httpClient.request<unknown>(
        `/api/v1/workshops/assigned/${encodeURIComponent(workshopId)}`,
        { method: "GET" },
      );
      const parsed = assignedWorkshopDetailSchema.parse(data);
      return {
        id: parsed.id,
        title: parsed.title,
        slug: parsed.slug,
        location: parsed.location,
        startsAt: parsed.startsAt,
        endsAt: parsed.endsAt,
        status: parsed.status,
        organizationName: parsed.organizationName,
        assignedAt: parsed.assignedAt,
        capacity: parsed.capacity,
        ...(parsed.description != null
          ? { description: parsed.description }
          : {}),
        ...(parsed.coverImageUrl != null
          ? { coverImageUrl: parsed.coverImageUrl }
          : {}),
        ...(parsed.timezone != null ? { timezone: parsed.timezone } : {}),
        speakers: parsed.speakers
          .map((speaker) => ({
            id: speaker.id,
            name: speaker.name,
            email: speaker.email,
            sortOrder: speaker.sortOrder,
            ...(speaker.bio != null ? { bio: speaker.bio } : {}),
            ...(speaker.avatarUrl != null
              ? { avatarUrl: speaker.avatarUrl }
              : {}),
            ...(speaker.linkedinUrl != null
              ? { linkedinUrl: speaker.linkedinUrl }
              : {}),
          }))
          .sort((a, b) => a.sortOrder - b.sortOrder),
      };
    },
  };
}
