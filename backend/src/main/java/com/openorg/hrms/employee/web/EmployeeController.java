package com.openorg.hrms.employee.web;

import com.openorg.hrms.employee.dto.AssignManagerRequest;
import com.openorg.hrms.employee.dto.CreateEmployeeRequest;
import com.openorg.hrms.employee.dto.EmployeeResponse;
import com.openorg.hrms.employee.dto.OrgTreeNode;
import com.openorg.hrms.employee.dto.UpdateEmployeeRequest;
import com.openorg.hrms.employee.model.EmploymentStatus;
import com.openorg.hrms.employee.service.EmployeeService;
import com.openorg.hrms.shared.config.OpenApiConfig;
import com.openorg.hrms.user.security.UserPrincipal;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/employees")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH_SCHEME)
@Tag(name = "Employees")
public class EmployeeController {

    private final EmployeeService employeeService;

    public EmployeeController(EmployeeService employeeService) {
        this.employeeService = employeeService;
    }

    @GetMapping
    public List<EmployeeResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID departmentId,
            @RequestParam(required = false) EmploymentStatus status) {
        return employeeService.listEmployees(q, departmentId, status);
    }

    @GetMapping("/org-tree")
    public List<OrgTreeNode> getOrgTree() {
        return employeeService.getOrgTree();
    }

    @GetMapping("/me")
    public EmployeeResponse getMyProfile(@AuthenticationPrincipal UserPrincipal principal) {
        return employeeService.getMyProfile(principal.getId());
    }

    @PatchMapping("/me/phone")
    public EmployeeResponse updateMyPhone(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, String> body) {
        return employeeService.updateMyPhone(principal.getId(), body.get("phone"));
    }

    @GetMapping("/{id}")
    public EmployeeResponse getOne(@PathVariable UUID id) {
        return employeeService.getById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    public EmployeeResponse create(@Valid @RequestBody CreateEmployeeRequest request) {
        return employeeService.create(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    public EmployeeResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateEmployeeRequest request) {
        return employeeService.update(id, request);
    }

    @PatchMapping("/{id}/manager")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    public EmployeeResponse assignManager(
            @PathVariable UUID id,
            @RequestBody AssignManagerRequest request) {
        return employeeService.assignReportingManager(id, request.reportingManagerId());
    }
}
