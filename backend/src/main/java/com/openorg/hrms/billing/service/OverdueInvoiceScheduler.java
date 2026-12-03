package com.openorg.hrms.billing.service;

import com.openorg.hrms.billing.model.Invoice;
import com.openorg.hrms.billing.model.InvoiceStatus;
import com.openorg.hrms.billing.repository.InvoiceRepository;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Scheduled job that marks past-due SENT / PARTIALLY_PAID invoices as OVERDUE,
 * guarded against overlapping execution via AtomicBoolean.
 */
@Component
public class OverdueInvoiceScheduler {

    private static final Logger log = LoggerFactory.getLogger(OverdueInvoiceScheduler.class);
    private static final Set<InvoiceStatus> CANDIDATE_STATUSES =
            Set.of(InvoiceStatus.SENT, InvoiceStatus.PARTIALLY_PAID);

    private final InvoiceRepository invoiceRepository;
    private final AtomicBoolean running = new AtomicBoolean(false);

    public OverdueInvoiceScheduler(InvoiceRepository invoiceRepository) {
        this.invoiceRepository = invoiceRepository;
    }

    @Scheduled(cron = "0 0 1 * * *")
    @Transactional
    public void markOverdueInvoices() {
        if (!running.compareAndSet(false, true)) {
            log.warn("OverdueInvoiceScheduler skipped: previous run still in progress.");
            return;
        }
        try {
            LocalDate today = LocalDate.now(ZoneOffset.UTC);
            List<Invoice> overdue = invoiceRepository.findByStatusInAndDueDateBefore(CANDIDATE_STATUSES, today);
            if (!overdue.isEmpty()) {
                overdue.forEach(inv -> inv.setStatus(InvoiceStatus.OVERDUE));
                invoiceRepository.saveAll(overdue);
                log.info("OverdueInvoiceScheduler marked {} invoices as OVERDUE.", overdue.size());
            }
        } finally {
            running.set(false);
        }
    }
}
