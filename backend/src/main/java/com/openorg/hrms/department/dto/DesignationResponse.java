package com.openorg.hrms.department.dto;

import com.openorg.hrms.department.model.Department;
import com.openorg.hrms.department.model.Designation;
import java.util.UUID;

public record DesignationResponse(
        UUID id,
        String title,
        String level,
        UUID departmentId,
        String departmentName,
        boolean active) {

    public static DesignationResponse from(Designation designation) {
        Department dept = designation.getDepartment();
        return new DesignationResponse(
                designation.getId(),
                designation.getTitle(),
                designation.getLevel(),
                dept != null ? dept.getId() : null,
                dept != null ? dept.getName() : null,
                designation.isActive());
    }
}
