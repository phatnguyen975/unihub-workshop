import type { Criteria, Workshop } from "../model/discovery";

export interface WorkshopListResult {
  /** True when the unfiltered catalog itself has no workshops. */
  empty: boolean;
  items: Workshop[];
  featured: Workshop[];
}

export interface WorkshopService {
  list(criteria: Criteria, locale: "en" | "vi"): Promise<WorkshopListResult>;
  detail(slug: string): Promise<Workshop | null>;
}
