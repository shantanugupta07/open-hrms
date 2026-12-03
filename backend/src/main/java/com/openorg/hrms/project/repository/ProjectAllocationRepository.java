package com.openorg.hrms.project.repository;

import com.openorg.hrms.project.model.ProjectAllocation;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProjectAllocationRepository extends JpaRepository<ProjectAllocation, UUID> {

    @EntityGraph(attributePaths = {"project", "project.client", "employee"})
    List<ProjectAllocation> findByProjectId(UUID projectId);

    @EntityGraph(attributePaths = {"project", "project.client", "employee"})
    List<ProjectAllocation> findByEmployeeIdAndActiveTrue(UUID employeeId);

    Optional<ProjectAllocation> findByProjectIdAndEmployeeId(UUID projectId, UUID employeeId);

    boolean existsByProjectIdAndEmployeeIdAndActiveTrue(UUID projectId, UUID employeeId);
}
