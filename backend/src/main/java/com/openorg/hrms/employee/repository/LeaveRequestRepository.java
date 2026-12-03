package com.openorg.hrms.employee.repository;

import com.openorg.hrms.employee.model.LeaveRequest;
import com.openorg.hrms.employee.model.LeaveStatus;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface LeaveRequestRepository extends JpaRepository<LeaveRequest, UUID> {

    @EntityGraph(attributePaths = {"employee", "leaveType", "reviewer"})
    List<LeaveRequest> findByEmployeeIdOrderByCreatedAtDesc(UUID employeeId);

    @EntityGraph(attributePaths = {"employee", "leaveType", "reviewer"})
    List<LeaveRequest> findByEmployeeIdInOrderByCreatedAtDesc(Collection<UUID> employeeIds);

    @EntityGraph(attributePaths = {"employee", "leaveType", "reviewer"})
    List<LeaveRequest> findAllByOrderByCreatedAtDesc();

    @Query("""
            SELECT COUNT(lr) > 0 FROM LeaveRequest lr
            WHERE lr.employee.id = :employeeId
              AND lr.status IN :activeStatuses
              AND lr.startDate <= :endDate
              AND lr.endDate >= :startDate
            """)
    boolean existsOverlapping(
            UUID employeeId,
            LocalDate startDate,
            LocalDate endDate,
            Collection<LeaveStatus> activeStatuses);
}
