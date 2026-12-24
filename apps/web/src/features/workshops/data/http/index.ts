import { createHttpTransport } from "@/shared/transport/http";
import type { WorkshopService } from "../../services/contract";
import { createHttpWorkshopService } from "./workshopService";

/** Real public catalog client for one application instance. */
export function createHttpWorkshops(baseUrl: string): WorkshopService {
  return createHttpWorkshopService(createHttpTransport({ baseUrl }));
}

export { createHttpWorkshopService } from "./workshopService";
export { createHttpAdminWorkshopService } from "./adminWorkshopService";
export { createHttpStaffWorkshopService } from "./staffWorkshopService";
export {
  parseBrochureSummaryFrame,
  startBrochureSummarySseStream,
  type BrochureSummarySseOptions,
  type BrochureSummaryStreamHandlers,
} from "./brochureSse";
