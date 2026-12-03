package com.openorg.hrms.payroll.repository;

import com.openorg.hrms.payroll.model.Payslip;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PayslipRepository extends JpaRepository<Payslip, UUID> {

    @Override
    @EntityGraph(attributePaths = {"employee"})
    Optional<Payslip> findById(UUID id);

    @EntityGraph(attributePaths = {"employee"})
    List<Payslip> findAllByOrderByPayYearDescPayMonthDescCreatedAtDesc();

    @EntityGraph(attributePaths = {"employee"})
    List<Payslip> findByEmployeeIdOrderByPayYearDescPayMonthDesc(UUID employeeId);

    boolean existsByEmployeeIdAndPayYearAndPayMonth(UUID employeeId, int payYear, int payMonth);
}
