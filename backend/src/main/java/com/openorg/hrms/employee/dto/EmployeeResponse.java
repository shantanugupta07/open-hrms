package com.openorg.hrms.employee.dto;

import com.openorg.hrms.department.model.Department;
import com.openorg.hrms.department.model.Designation;
import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.employee.model.EmploymentStatus;
import com.openorg.hrms.employee.model.EmploymentType;
import com.openorg.hrms.user.model.User;
import java.time.LocalDate;
import java.util.UUID;

public record EmployeeResponse(
        UUID id,
        String employeeCode,
        UUID userId,
        String avatarUrl,
        String firstName,
        String lastName,
        String fullName,
        String workEmail,
        String phone,
        UUID departmentId,
        String departmentName,
        UUID designationId,
        String designationTitle,
        UUID reportingManagerId,
        String reportingManagerName,
        EmploymentType employmentType,
        EmploymentStatus employmentStatus,
        LocalDate joinDate,
        LocalDate exitDate) {

    public static EmployeeResponse from(Employee emp) {
        Department dept = emp.getDepartment();
        Designation desig = emp.getDesignation();
        Employee mgr = emp.getReportingManager();
        User user = emp.getUser();
        return new EmployeeResponse(
                emp.getId(),
                emp.getEmployeeCode(),
                user != null ? user.getId() : null,
                user != null ? user.buildAvatarUrl() : null,
                emp.getFirstName(),
                emp.getLastName(),
                emp.getFullName(),
                emp.getWorkEmail(),
                emp.getPhone(),
                dept != null ? dept.getId() : null,
                dept != null ? dept.getName() : null,
                desig != null ? desig.getId() : null,
                desig != null ? desig.getTitle() : null,
                mgr != null ? mgr.getId() : null,
                mgr != null ? mgr.getFullName() : null,
                emp.getEmploymentType(),
                emp.getEmploymentStatus(),
                emp.getJoinDate(),
                emp.getExitDate());
    }
}
