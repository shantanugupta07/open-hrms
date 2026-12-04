package com.openorg.hrms.employee.dto;

import com.openorg.hrms.employee.model.EmploymentStatus;
import java.util.List;
import java.util.UUID;

public record OrgTreeNode(
        UUID id,
        String employeeCode,
        String fullName,
        String workEmail,
        String avatarUrl,
        String departmentName,
        String designationTitle,
        EmploymentStatus employmentStatus,
        List<OrgTreeNode> directReports) {
}
