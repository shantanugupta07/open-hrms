package com.openorg.hrms.employee.repository;

import com.openorg.hrms.employee.model.ResignationRequest;
import com.openorg.hrms.employee.model.ResignationStatus;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResignationRequestRepository extends JpaRepository<ResignationRequest, UUID> {

    boolean existsByEmployeeIdAndStatusIn(UUID employeeId, Collection<ResignationStatus> statuses);

    List<ResignationRequest> findByEmployeeIdOrderByCreatedAtDesc(UUID employeeId);

    List<ResignationRequest> findByEmployeeReportingManagerIdOrderByCreatedAtDesc(UUID managerId);

    List<ResignationRequest> findAllByOrderByCreatedAtDesc();
}
