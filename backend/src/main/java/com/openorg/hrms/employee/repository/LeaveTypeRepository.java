package com.openorg.hrms.employee.repository;

import com.openorg.hrms.employee.model.LeaveType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LeaveTypeRepository extends JpaRepository<LeaveType, UUID> {

    List<LeaveType> findByActiveTrueOrderByNameAsc();

    Optional<LeaveType> findByCodeIgnoreCase(String code);
}
