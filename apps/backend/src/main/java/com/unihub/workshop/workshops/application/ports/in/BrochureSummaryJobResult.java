package com.unihub.workshop.workshops.application.ports.in;

import com.unihub.workshop.workshops.domain.model.AiSummaryJob;
import com.unihub.workshop.workshops.domain.model.WorkshopBrochure;

public record BrochureSummaryJobResult(
    AiSummaryJob job,
    WorkshopBrochure brochure
) {}
