package com.unihub.workshop.workshops.presentation.mapper;

import com.unihub.workshop.workshops.application.ports.in.BrochureSummaryJobResult;
import com.unihub.workshop.workshops.application.ports.in.BrochureUploadResult;
import com.unihub.workshop.workshops.presentation.dto.BrochureSummaryJobResponse;
import com.unihub.workshop.workshops.presentation.dto.BrochureUploadResponse;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface BrochurePresentationMapper {
    BrochureUploadResponse toResponse(BrochureUploadResult result);

    @Mapping(target = "jobId", source = "job.id")
    @Mapping(target = "brochureId", source = "job.brochureId")
    @Mapping(target = "workshopId", source = "job.workshopId")
    @Mapping(
        target = "status",
        expression = "java(result.job().status() != null ? result.job().status().name() : null)"
    )
    @Mapping(target = "resultText", source = "job.resultText")
    @Mapping(target = "errorMessage", source = "job.errorMessage")
    @Mapping(target = "attempts", source = "job.attempts")
    @Mapping(target = "completedAt", source = "job.completedAt")
    @Mapping(target = "createdAt", source = "job.createdAt")
    @Mapping(target = "fileName", source = "brochure.fileName")
    @Mapping(target = "byteSize", source = "brochure.byteSize")
    @Mapping(target = "uploadedAt", source = "brochure.uploadedAt")
    BrochureSummaryJobResponse toResponse(BrochureSummaryJobResult result);
}
