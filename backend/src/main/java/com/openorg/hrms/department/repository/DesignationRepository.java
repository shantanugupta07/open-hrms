package com.openorg.hrms.department.repository;

import com.openorg.hrms.department.model.Designation;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DesignationRepository extends JpaRepository<Designation, UUID> {

    List<Designation> findByDepartmentId(UUID departmentId);
}
