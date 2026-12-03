package com.openorg.hrms.billing.repository;

import com.openorg.hrms.billing.model.InvoicePayment;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvoicePaymentRepository extends JpaRepository<InvoicePayment, UUID> {

    List<InvoicePayment> findByInvoiceIdOrderByPaymentDateDescCreatedAtDesc(UUID invoiceId);
}
