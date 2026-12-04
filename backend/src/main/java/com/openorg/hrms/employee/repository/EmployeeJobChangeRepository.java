package com.openorg.hrms.employee.repository;

import com.openorg.hrms.employee.model.EmployeeJobChange;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmployeeJobChangeRepository extends JpaRepository<EmployeeJobChange, UUID> {

    @EntityGraph(attributePaths = {
            "employee",
            "previousDesignation",
            "newDesignation",
            "previousDepartment",
            "newDepartment"
    })
    List<EmployeeJobChange> findByEmployeeIdOrderByEffectiveDateDescCreatedAtDesc(UUID employeeId);
}
