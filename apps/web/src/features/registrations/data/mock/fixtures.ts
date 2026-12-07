import type { RegistrationDetail } from "../../model/wallet";

export const WALLET_MOCK_NOW = Date.parse("2026-12-06T09:00:00Z");

export const STUDENT_ID = "student";
export const OTHER_STUDENT_ID = "student-2";

export interface OwnedRegistrationRecord {
  studentId: string;
  detail: RegistrationDetail;
}

export interface PaidWorkshopSeed {
  workshopId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  location: string;
  price: number;
  currency: string;
  seats: number;
}

export const PAID_WORKSHOP_SEEDS: Readonly<Record<string, PaidWorkshopSeed>> = {
  "ai-lab": {
    workshopId: "ws-ai-lab",
    title: "Applied AI Lab",
    startsAt: "2026-12-20T05:00:00Z",
    endsAt: "2026-12-20T07:00:00Z",
    timezone: "Asia/Ho_Chi_Minh",
    location: "B204",
    price: 120000,
    currency: "VND",
    seats: 12,
  },
  "design-clinic": {
    workshopId: "ws-design-clinic",
    title: "Design Clinic",
    startsAt: "2026-12-21T02:00:00Z",
    endsAt: "2026-12-21T03:30:00Z",
    timezone: "Asia/Ho_Chi_Minh",
    location: "B201",
    price: 80000,
    currency: "VND",
    seats: 16,
  },
};

export const SEED_PENDING_ID = "0f1e2d3c-1111-4a1b-8c2d-0000000000a1";
export const SEED_CONFIRMED_ID = "0f1e2d3c-1111-4a1b-8c2d-0000000000a2";

export const WALLET_FIXTURES: readonly OwnedRegistrationRecord[] = [
  {
    studentId: STUDENT_ID,
    detail: {
      id: "0f1e2d3c-1111-4a1b-8c2d-000000000001",
      workshopId: "ws-design-sprint",
      slug: "design-sprint",
      title: "Design Sprint & Rapid Prototyping",
      startsAt: "2026-12-07T02:00:00Z",
      endsAt: "2026-12-07T05:00:00Z",
      timezone: "Asia/Ho_Chi_Minh",
      location: "Innovation Studio C2-205",
      status: "CONFIRMED",
      createdAt: "2026-11-26T08:15:00Z",
      ticket: {
        payload: JSON.stringify({
          registrationId: "0f1e2d3c-1111-4a1b-8c2d-000000000001",
          workshopId: "ws-design-sprint",
          holder: "An Nguyen",
        }),
        signature: "sig-mock-ed25519-0001",
        issuedAt: "2026-11-26T08:15:05Z",
      },
    },
  },
  {
    studentId: STUDENT_ID,
    detail: {
      id: "0f1e2d3c-1111-4a1b-8c2d-000000000002",
      workshopId: "ws-cloud-security",
      slug: "cloud-security-lab",
      title: "Cloud Security & Zero-Trust Architecture Lab",
      startsAt: "2026-12-08T07:00:00Z",
      endsAt: "2026-12-08T10:00:00Z",
      timezone: "Asia/Ho_Chi_Minh",
      location: "Hall A1-101",
      status: "PENDING",
      createdAt: "2026-12-04T11:30:00Z",
      ticket: null,
    },
  },
  {
    studentId: STUDENT_ID,
    detail: {
      id: "0f1e2d3c-1111-4a1b-8c2d-000000000003",
      workshopId: "ws-ai-ethics",
      slug: "ai-ethics-seminar",
      title: "Applied AI Ethics & Governance in University Research",
      startsAt: "2026-12-10T01:30:00Z",
      endsAt: "2026-12-10T04:00:00Z",
      timezone: "Asia/Ho_Chi_Minh",
      location: "Auditorium B4-302",
      status: "CONFIRMED",
      createdAt: "2026-12-01T14:20:00Z",
      ticket: {
        payload: JSON.stringify({
          registrationId: "0f1e2d3c-1111-4a1b-8c2d-000000000003",
          workshopId: "ws-ai-ethics",
          holder: "An Nguyen",
        }),
        signature: "sig-mock-ed25519-0003",
        issuedAt: "2026-12-01T14:20:05Z",
      },
    },
  },
  {
    studentId: STUDENT_ID,
    detail: {
      id: "0f1e2d3c-1111-4a1b-8c2d-000000000004",
      workshopId: "ws-rust-systems",
      slug: null,
      title:
        "Systems Programming with Rust: Memory Safety, Concurrency, and Embedded Targets",
      startsAt: "2026-12-12T06:00:00Z",
      endsAt: "2026-12-12T09:00:00Z",
      timezone: "Asia/Ho_Chi_Minh",
      location: "Engineering Building E3, Floor 4, Lab 408 (North Wing)",
      status: "CANCELED",
      createdAt: "2026-11-29T09:00:00Z",
      ticket: null,
    },
  },
  {
    studentId: STUDENT_ID,
    detail: {
      id: "0f1e2d3c-1111-4a1b-8c2d-000000000005",
      workshopId: "ws-data-viz",
      slug: "data-visualization",
      title: "Interactive Data Visualization Workshop",
      startsAt: "2026-12-15T02:00:00Z",
      endsAt: "2026-12-15T05:00:00Z",
      timezone: "Asia/Ho_Chi_Minh",
      location: "Media Lab D1-104",
      status: "CONFIRMED",
      createdAt: "2026-12-02T16:45:00Z",
      ticket: {
        payload: JSON.stringify({
          registrationId: "0f1e2d3c-1111-4a1b-8c2d-000000000005",
          workshopId: "ws-data-viz",
          holder: "An Nguyen",
        }),
        signature: "sig-mock-ed25519-0005",
        issuedAt: "2026-12-02T16:45:05Z",
      },
    },
  },
  {
    studentId: STUDENT_ID,
    detail: {
      id: "0f1e2d3c-1111-4a1b-8c2d-000000000006",
      workshopId: "ws-git-workflows",
      slug: "git-workflows",
      title: "Collaborative Git Workflows & Code Review",
      startsAt: "2026-11-28T02:00:00Z",
      endsAt: "2026-11-28T05:00:00Z",
      timezone: "Asia/Ho_Chi_Minh",
      location: "Room B2-102",
      status: "CONFIRMED",
      createdAt: "2026-11-18T10:00:00Z",
      ticket: {
        payload: JSON.stringify({
          registrationId: "0f1e2d3c-1111-4a1b-8c2d-000000000006",
          workshopId: "ws-git-workflows",
          holder: "An Nguyen",
        }),
        signature: "sig-mock-ed25519-0006",
        issuedAt: "2026-11-18T10:00:05Z",
      },
    },
  },
  {
    studentId: STUDENT_ID,
    detail: {
      id: "0f1e2d3c-1111-4a1b-8c2d-000000000007",
      workshopId: "ws-product-analytics",
      slug: "product-analytics",
      title: "Product Analytics Fundamentals",
      startsAt: "2026-11-20T06:00:00Z",
      endsAt: "2026-11-20T08:30:00Z",
      timezone: "Asia/Ho_Chi_Minh",
      location: "Room A2-201",
      status: "FAILED",
      createdAt: "2026-11-15T07:30:00Z",
      ticket: null,
    },
  },
  {
    studentId: OTHER_STUDENT_ID,
    detail: {
      id: "0f1e2d3c-2222-4a1b-8c2d-000000000099",
      workshopId: "ws-foreign-only",
      slug: "foreign-only",
      title: "Private Foreign Student Workshop",
      startsAt: "2026-12-09T02:00:00Z",
      endsAt: "2026-12-09T04:00:00Z",
      timezone: "Asia/Ho_Chi_Minh",
      location: "Private Room Z9-999",
      status: "CONFIRMED",
      createdAt: "2026-12-01T08:00:00Z",
      ticket: {
        payload: JSON.stringify({
          registrationId: "0f1e2d3c-2222-4a1b-8c2d-000000000099",
          workshopId: "ws-foreign-only",
          holder: "Foreign Student",
        }),
        signature: "sig-mock-ed25519-foreign",
        issuedAt: "2026-12-01T08:00:05Z",
      },
    },
  },
];
