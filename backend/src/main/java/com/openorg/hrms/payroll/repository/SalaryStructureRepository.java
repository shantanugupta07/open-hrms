package com.openorg.hrms.payroll.repository;

import com.openorg.hrms.payroll.model.SalaryStructure;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SalaryStructureRepository extends JpaRepository<SalaryStructure, UUID> {

    @Override
    @EntityGraph(attributePaths = {"employee"})
    List<SalaryStructure> findAll();

    @EntityGraph(attributePaths = {"employee"})
    List<SalaryStructure> findByActiveTrue();

    @EntityGraph(attributePaths = {"employee"})
    Optional<SalaryStructure> findByEmployeeId(UUID employeeId);
}
