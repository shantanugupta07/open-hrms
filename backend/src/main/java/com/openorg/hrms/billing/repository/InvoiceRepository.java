package com.openorg.hrms.billing.repository;

import com.openorg.hrms.billing.model.Invoice;
import com.openorg.hrms.billing.model.InvoiceStatus;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvoiceRepository extends JpaRepository<Invoice, UUID> {

    @EntityGraph(attributePaths = {"client"})
    List<Invoice> findAllByOrderByIssueDateDescCreatedAtDesc();

    @Override
    @EntityGraph(attributePaths = {"client"})
    Optional<Invoice> findById(UUID id);

    List<Invoice> findByStatusInAndDueDateBefore(Collection<InvoiceStatus> statuses, LocalDate date);
}
