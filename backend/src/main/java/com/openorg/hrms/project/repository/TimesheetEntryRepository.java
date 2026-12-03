package com.openorg.hrms.project.repository;

import com.openorg.hrms.project.model.TimesheetEntry;
import com.openorg.hrms.project.model.TimesheetStatus;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TimesheetEntryRepository extends JpaRepository<TimesheetEntry, UUID> {

    @Override
    @EntityGraph(attributePaths = {"employee", "project", "project.client", "reviewer"})
    Optional<TimesheetEntry> findById(UUID id);

    @EntityGraph(attributePaths = {"employee", "project", "project.client", "reviewer"})
    List<TimesheetEntry> findByEmployeeIdAndWorkDateBetweenOrderByWorkDateAscCreatedAtAsc(
            UUID employeeId, LocalDate from, LocalDate to);

    List<TimesheetEntry> findByEmployeeIdAndWorkDate(UUID employeeId, LocalDate workDate);

    @EntityGraph(attributePaths = {"employee", "project", "project.client", "reviewer"})
    List<TimesheetEntry> findByEmployeeIdInOrderByWorkDateDescCreatedAtDesc(Collection<UUID> employeeIds);

    @EntityGraph(attributePaths = {"employee", "project", "project.client", "reviewer"})
    List<TimesheetEntry> findAllByOrderByWorkDateDescCreatedAtDesc();

    @EntityGraph(attributePaths = {"employee", "employee.department", "project", "project.client", "reviewer"})
    List<TimesheetEntry> findByProjectClientIdAndStatusAndBillableTrueAndWorkDateBetween(
            UUID clientId, TimesheetStatus status, LocalDate from, LocalDate to);

    @EntityGraph(attributePaths = {"employee", "employee.department", "project", "project.client"})
    List<TimesheetEntry> findByWorkDateBetween(LocalDate from, LocalDate to);
}
