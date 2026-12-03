package com.openorg.hrms.employee.repository;

import com.openorg.hrms.employee.model.AttendanceLog;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AttendanceLogRepository extends JpaRepository<AttendanceLog, UUID> {

    @EntityGraph(attributePaths = {"employee", "regularizedBy"})
    Optional<AttendanceLog> findByEmployeeIdAndWorkDate(UUID employeeId, LocalDate workDate);

    @EntityGraph(attributePaths = {"employee", "regularizedBy"})
    List<AttendanceLog> findByEmployeeIdAndWorkDateBetweenOrderByWorkDateDesc(
            UUID employeeId, LocalDate from, LocalDate to);

    @EntityGraph(attributePaths = {"employee", "regularizedBy"})
    List<AttendanceLog> findByEmployeeIdInAndWorkDateBetweenOrderByWorkDateDesc(
            Collection<UUID> employeeIds, LocalDate from, LocalDate to);

    @EntityGraph(attributePaths = {"employee", "regularizedBy"})
    List<AttendanceLog> findByWorkDateBetweenOrderByWorkDateDesc(LocalDate from, LocalDate to);
}
