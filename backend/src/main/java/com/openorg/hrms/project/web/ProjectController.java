package com.openorg.hrms.project.web;

import com.openorg.hrms.project.dto.ProjectDtos.*;
import com.openorg.hrms.project.model.ProjectStatus;
import com.openorg.hrms.project.service.ProjectService;
import com.openorg.hrms.shared.config.OpenApiConfig;
import com.openorg.hrms.user.security.UserPrincipal;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/projects")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH_SCHEME)
@Tag(name = "Projects & Rate Cards")
public class ProjectController {

    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) {
        this.projectService = projectService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'FINANCE', 'HR')")
    public List<ProjectResponse> list(
            @RequestParam(required = false) UUID clientId,
            @RequestParam(required = false) ProjectStatus status) {
        return projectService.listProjects(clientId, status);
    }

    @GetMapping("/my")
    public List<ProjectResponse> listMyProjects(@AuthenticationPrincipal UserPrincipal principal) {
        return projectService.listMyProjects(principal);
    }

    @GetMapping("/my-allocations")
    public List<MyProjectAllocationResponse> listMyAllocations(@AuthenticationPrincipal UserPrincipal principal) {
        return projectService.listMyAllocations(principal);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'FINANCE', 'HR')")
    public ProjectResponse getOne(@PathVariable UUID id) {
        return projectService.getById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'FINANCE')")
    public ProjectResponse create(@Valid @RequestBody ProjectRequest request) {
        return projectService.create(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'FINANCE')")
    public ProjectResponse update(@PathVariable UUID id, @Valid @RequestBody ProjectRequest request) {
        return projectService.update(id, request);
    }

    @GetMapping("/{projectId}/allocations")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'FINANCE', 'HR')")
    public List<AllocationResponse> listAllocations(@PathVariable UUID projectId) {
        return projectService.listAllocations(projectId);
    }

    @PostMapping("/{projectId}/allocations")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'FINANCE')")
    public AllocationResponse assignEmployee(
            @PathVariable UUID projectId,
            @Valid @RequestBody AllocationRequest request) {
        return projectService.assignEmployee(projectId, request);
    }
}
