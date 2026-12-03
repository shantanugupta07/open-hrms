package com.openorg.hrms.billing.service;

import com.openorg.hrms.billing.dto.BillingDtos.*;
import com.openorg.hrms.project.model.Client;
import com.openorg.hrms.project.service.ClientService;
import com.openorg.hrms.shared.exception.BusinessRuleException;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

/**
 * Concurrent batch invoice generator using the bounded batchExecutor thread pool.
 * Each client runs in an isolated REQUIRES_NEW transaction returning a structured BatchItemResult
 * so one skipped or failed client never aborts the rest of the batch.
 */
@Service
public class BatchBillingService {

    private static final Logger log = LoggerFactory.getLogger(BatchBillingService.class);

    private final ClientService clientService;
    private final InvoiceService invoiceService;
    private final Executor batchExecutor;

    public BatchBillingService(
            ClientService clientService,
            InvoiceService invoiceService,
            @Qualifier("batchExecutor") Executor batchExecutor) {
        this.clientService = clientService;
        this.invoiceService = invoiceService;
        this.batchExecutor = batchExecutor;
    }

    public List<BatchItemResult> generateBatch(BatchGenerateInvoiceRequest req) {
        List<Client> targetClients = (req.clientIds() != null && !req.clientIds().isEmpty())
                ? req.clientIds().stream().map(clientService::findEntityById).toList()
                : clientService.findAllActiveEntities();

        List<CompletableFuture<BatchItemResult>> futures = targetClients.stream()
                .map(client -> CompletableFuture.supplyAsync(
                        () -> processClient(client, req), batchExecutor))
                .toList();

        return futures.stream()
                .map(CompletableFuture::join)
                .toList();
    }

    private BatchItemResult processClient(Client client, BatchGenerateInvoiceRequest req) {
        try {
            InvoiceDetailResponse detail = invoiceService.generateInvoiceForClient(
                    new GenerateInvoiceRequest(
                            client.getId(),
                            null,
                            req.periodStart(),
                            req.periodEnd(),
                            req.taxRatePercent(),
                            req.dueDays(),
                            "Generated via batch billing run"));
            InvoiceSummaryResponse s = detail.summary();
            return new BatchItemResult(
                    client.getId(),
                    client.getName(),
                    "CREATED",
                    s.id(),
                    s.invoiceNumber(),
                    s.totalAmount(),
                    "Created invoice " + s.invoiceNumber());
        } catch (BusinessRuleException ex) {
            return new BatchItemResult(
                    client.getId(),
                    client.getName(),
                    "SKIPPED",
                    null,
                    null,
                    null,
                    ex.getMessage());
        } catch (Exception ex) {
            log.error("Batch invoice generation failed for client {}", client.getCode(), ex);
            return new BatchItemResult(
                    client.getId(),
                    client.getName(),
                    "FAILED",
                    null,
                    null,
                    null,
                    ex.getMessage());
        }
    }
}
