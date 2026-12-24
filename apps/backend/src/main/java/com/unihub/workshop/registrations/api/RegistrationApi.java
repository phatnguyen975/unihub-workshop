package com.unihub.workshop.registrations.api;

import com.unihub.workshop.registrations.api.dto.ConfirmPaidRegistrationCommand;
import com.unihub.workshop.registrations.api.dto.FailPaidRegistrationCommand;
import com.unihub.workshop.registrations.api.dto.RegistrationConfirmedDto;
import com.unihub.workshop.registrations.api.dto.RegistrationPaymentContextDto;
import com.unihub.workshop.registrations.api.dto.RegistrationStudentSummaryDto;
import com.unihub.workshop.registrations.api.dto.RegistrationTicketContextDto;
import java.util.Collection;
import java.util.Map;
import java.util.UUID;

/**
 * Public synchronous facade interface for Registrations management required by peer modules (e.g. payments).
 */
public interface RegistrationApi {
    long countConfirmedByWorkshopId(UUID workshopId);

    /**
     * Confirms a PENDING paid registration:
     * - Transitions registration from PENDING to CONFIRMED
     * - Generates and sets signed QR ticket fields atomically
     * - Publishes WorkshopRegisteredEvent to Spring Modulith outbox within the transaction
     *
     * @param command confirmation command containing registrationId and providerPaymentId
     * @return details of the confirmed registration, or null if registration not found or not in PENDING state
     */
    RegistrationConfirmedDto confirmPaidRegistration(
        ConfirmPaidRegistrationCommand command
    );

    /**
     * Fails a PENDING paid registration:
     * - Transitions registration from PENDING to FAILED
     * - Releases reserved workshop capacity in Redis (INCR)
     * - Does NOT publish WorkshopRegisteredEvent
     *
     * @param command failure command containing registrationId and failureReason
     * @return true if successfully transitioned to FAILED, false if registration not found or not in PENDING state
     */
    boolean failPaidRegistration(FailPaidRegistrationCommand command);

    /**
     * Resolves the payment-facing context of several registrations in a single read.
     *
     * <p>Callers use this to enrich a page of payment records without performing
     * per-record lookups. Unknown identifiers are simply absent from the result.
     *
     * @param registrationIds registration identifiers to resolve
     * @return registration context keyed by registration identifier; empty when no ids are supplied
     */
    Map<UUID, RegistrationPaymentContextDto> getPaymentContexts(
        Collection<UUID> registrationIds
    );

    /**
     * Resolves the ticket-validation context of several registrations in a single read.
     *
     * <p>Callers use this to decide whether a scanned ticket may be admitted without
     * performing per-entry lookups. Unknown identifiers are simply absent from the result.
     *
     * @param workshopId workshop whose registrations may be returned
     * @param registrationIds registration identifiers to resolve
     * @return registration context keyed by registration identifier; empty when no ids are supplied
     */
    Map<UUID, RegistrationTicketContextDto> getTicketContexts(
        UUID workshopId,
        Collection<UUID> registrationIds
    );

    /**
     * Resolves student identity summaries for registrations belonging to a workshop
     * in a single batched lookup. Registrations without a matching student profile
     * are omitted from the returned map.
     *
     * @param workshopId workshop owning the registrations
     * @param registrationIds registration identifiers to resolve
     * @return student summaries keyed by registration identifier; empty when none match
     */
    Map<UUID, RegistrationStudentSummaryDto> getStudentSummariesByRegistrationIds(
        UUID workshopId,
        Collection<UUID> registrationIds
    );

    /**
     * Broadcasts the real-time 6-field seat count snapshot for a given workshop
     * to the workshop channel on registration state changes.
     *
     * @param workshopId unique identifier of the target workshop
     */
    void broadcastSeatCountSnapshot(UUID workshopId);
}
