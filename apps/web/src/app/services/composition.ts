import {
  createMockIdentity,
  MockAccountSettingsService,
} from "@/features/identity/data/mock/index";
import type { MockIdentityService } from "@/features/identity/data/mock/index";
import { createHttpAccess } from "@/features/identity/data/http/index";
import {
  createHttpAdminWorkshopService,
  createHttpStaffWorkshopService,
  createHttpWorkshopService,
} from "@/features/workshops/data/http/index";
import {
  createHttpRegistrationRosterService,
  createHttpRegistrations,
} from "@/features/registrations/data/http/index";
import { createHttpAttendanceMonitoringService } from "@/features/attendances/data/http/index";
import { createHttpPayments } from "@/features/payments/data/http/index";
import {
  createHttpNotificationService,
  type NotificationService,
} from "@/features/notifications";
import {
  createHttpIngestionReportService,
  type IngestionReportService,
} from "@/features/ingestion";
import type {
  AccountRecoveryService,
  AccountSettingsService,
  IdentityService,
  MemberAdminService,
  StudentActivationService,
  StudentRegistrationService,
} from "@/features/identity";
import type {
  AdminWorkshopService,
  StaffWorkshopService,
  WorkshopService,
} from "@/features/workshops";
import type {
  RegistrationRosterService,
  WalletService,
} from "@/features/registrations";
import type { AttendanceMonitoringService } from "@/features/attendances";
import type { PaymentService } from "@/features/payments";
import type { RuntimeConfig } from "../config/runtime";

export interface AccessComposition {
  service: IdentityService &
    StudentRegistrationService &
    StudentActivationService &
    AccountRecoveryService;
  settings: AccountSettingsService;
  /** Test-only fixture exposed to the development review controls. */
  mock: MockIdentityService | null;
}

export interface RuntimeAppComposition {
  access: AccessComposition;
  memberAdminService: MemberAdminService;
  adminWorkshopService: AdminWorkshopService;
  staffWorkshopService: StaffWorkshopService;
  workshopService: WorkshopService;
  walletService: WalletService;
  registrationRosterService: RegistrationRosterService;
  attendanceMonitoringService: AttendanceMonitoringService;
  paymentService: PaymentService;
  notificationService: NotificationService;
  ingestionReportService: IngestionReportService;
  notificationSse: {
    apiBaseUrl: string;
    getAccessToken: () => string | null;
    refreshAccessToken: () => Promise<boolean>;
  };
}

/** Real IAM composition used by the application. */
export function createAccessComposition(
  config: RuntimeConfig,
): AccessComposition {
  const http = createHttpAccess(config.apiBaseUrl);
  return { service: http.service, settings: http.settings, mock: null };
}

/**
 * Builds the runtime application services over one shared transport,
 * authorized API and session store so identity and the authenticated
 * registration/payment capabilities act on the same student session.
 */
export function createRuntimeAppComposition(
  config: RuntimeConfig,
): RuntimeAppComposition {
  const http = createHttpAccess(config.apiBaseUrl);
  return {
    access: { service: http.service, settings: http.settings, mock: null },
    memberAdminService: http.memberAdmin,
    adminWorkshopService: createHttpAdminWorkshopService(http.api),
    staffWorkshopService: createHttpStaffWorkshopService(http.api),
    workshopService: createHttpWorkshopService(http.transport),
    walletService: createHttpRegistrations({ api: http.api }),
    registrationRosterService: createHttpRegistrationRosterService({
      api: http.api,
      sse: {
        apiBaseUrl: config.apiBaseUrl,
        getAccessToken: () => http.store.accessToken(),
        refreshAccessToken: async () => (await http.api.refresh()) === "ok",
      },
    }),
    attendanceMonitoringService: createHttpAttendanceMonitoringService({
      api: http.api,
      sse: {
        apiBaseUrl: config.apiBaseUrl,
        getAccessToken: () => http.store.accessToken(),
        refreshAccessToken: async () => (await http.api.refresh()) === "ok",
      },
    }),
    paymentService: createHttpPayments({ api: http.api }),
    notificationService: createHttpNotificationService(http.api),
    ingestionReportService: createHttpIngestionReportService(http.api),
    notificationSse: {
      apiBaseUrl: config.apiBaseUrl,
      getAccessToken: () => http.store.accessToken(),
      refreshAccessToken: async () => (await http.api.refresh()) === "ok",
    },
  };
}

/**
 * Deterministic fixture composition used only by component tests and the
 * development review tools. Production code never selects it.
 */
export function createMockAccessComposition(): AccessComposition {
  const mock = createMockIdentity();
  return {
    service: mock,
    settings: new MockAccountSettingsService(),
    mock,
  };
}
