package com.openorg.hrms.employee.repository;

import com.openorg.hrms.employee.model.Employee;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmployeeRepository extends JpaRepository<Employee, UUID> {

    boolean existsByEmployeeCodeIgnoreCase(String employeeCode);

    boolean existsByWorkEmailIgnoreCase(String workEmail);

    boolean existsByUserId(UUID userId);

    Optional<Employee> findByEmployeeCodeIgnoreCase(String employeeCode);

    Optional<Employee> findByWorkEmailIgnoreCase(String workEmail);

    @EntityGraph(attributePaths = {"department", "designation", "reportingManager", "user"})
    Optional<Employee> findByUserId(UUID userId);

    List<Employee> findByReportingManagerId(UUID reportingManagerId);

    @Override
    @EntityGraph(attributePaths = {"department", "designation", "reportingManager", "user"})
    List<Employee> findAll();

    @Override
    @EntityGraph(attributePaths = {"department", "designation", "reportingManager", "user"})
    Optional<Employee> findById(UUID id);
}
