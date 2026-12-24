package com.unihub.workshop.workshops.application.ports.in;

public interface GetBrochureSummaryJobUseCase {
    BrochureSummaryJobResult getSummaryJob(GetBrochureSummaryJobQuery query);
}
