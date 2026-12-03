package com.openorg.hrms.billing.repository;

import com.openorg.hrms.billing.model.InvoiceSequence;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface InvoiceSequenceRepository extends JpaRepository<InvoiceSequence, Integer> {

    @Query(
            value = """
                    INSERT INTO invoice_sequences (year, last_number)
                    VALUES (:year, 1)
                    ON CONFLICT (year) DO UPDATE
                    SET last_number = invoice_sequences.last_number + 1
                    RETURNING last_number
                    """,
            nativeQuery = true)
    int incrementAndGetNext(@Param("year") int year);
}
