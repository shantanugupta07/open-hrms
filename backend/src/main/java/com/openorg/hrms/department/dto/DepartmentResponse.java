package com.openorg.hrms.department.dto;

import com.openorg.hrms.department.model.Department;
import java.time.Instant;
import java.util.UUID;

public record DepartmentResponse(
        UUID id,
        String code,
        String name,
        String costCenter,
        UUID parentDepartmentId,
        String parentDepartmentName,
        boolean active,
        Instant createdAt) {

    public static DepartmentResponse from(Department dept) {
        Department parent = dept.getParentDepartment();
        return new DepartmentResponse(
                dept.getId(),
                dept.getCode(),
                dept.getName(),
                dept.getCostCenter(),
                parent != null ? parent.getId() : null,
                parent != null ? parent.getName() : null,
                dept.isActive(),
                dept.getCreatedAt());
    }
}
