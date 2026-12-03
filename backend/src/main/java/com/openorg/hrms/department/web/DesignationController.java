package com.openorg.hrms.department.web;

import com.openorg.hrms.department.dto.DesignationRequest;
import com.openorg.hrms.department.dto.DesignationResponse;
import com.openorg.hrms.department.service.DesignationService;
import com.openorg.hrms.shared.config.OpenApiConfig;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/designations")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH_SCHEME)
@Tag(name = "Designations")
public class DesignationController {

    private final DesignationService designationService;

    public DesignationController(DesignationService designationService) {
        this.designationService = designationService;
    }

    @GetMapping
    public List<DesignationResponse> list(@RequestParam(required = false) UUID departmentId) {
        return designationService.list(departmentId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    public DesignationResponse create(@Valid @RequestBody DesignationRequest request) {
        return designationService.create(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    public DesignationResponse update(@PathVariable UUID id, @Valid @RequestBody DesignationRequest request) {
        return designationService.update(id, request);
    }
}
