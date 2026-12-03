package com.openorg.hrms.department.service;

import com.openorg.hrms.department.dto.DesignationRequest;
import com.openorg.hrms.department.dto.DesignationResponse;
import com.openorg.hrms.department.model.Department;
import com.openorg.hrms.department.model.Designation;
import com.openorg.hrms.department.repository.DesignationRepository;
import com.openorg.hrms.shared.exception.ResourceNotFoundException;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DesignationService {

    private final DesignationRepository designationRepository;
    private final DepartmentService departmentService;

    public DesignationService(
            DesignationRepository designationRepository,
            DepartmentService departmentService) {
        this.designationRepository = designationRepository;
        this.departmentService = departmentService;
    }

    @Transactional(readOnly = true)
    public List<DesignationResponse> list(UUID departmentId) {
        List<Designation> items = (departmentId != null)
                ? designationRepository.findByDepartmentId(departmentId)
                : designationRepository.findAll();
        return items.stream()
                .sorted(Comparator.comparing(Designation::getTitle, String.CASE_INSENSITIVE_ORDER))
                .map(DesignationResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public Designation findEntityById(UUID id) {
        return designationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Designation not found: " + id));
    }

    @Transactional
    public Designation createEntity(DesignationRequest request) {
        Designation designation = new Designation();
        designation.setTitle(request.title().trim());
        designation.setLevel(request.level() != null ? request.level().trim() : null);
        designation.setActive(request.active() == null || request.active());
        if (request.departmentId() != null) {
            Department dept = departmentService.findEntityById(request.departmentId());
            designation.setDepartment(dept);
        }
        return designationRepository.save(designation);
    }

    @Transactional
    public DesignationResponse create(DesignationRequest request) {
        return DesignationResponse.from(createEntity(request));
    }

    @Transactional
    public DesignationResponse update(UUID id, DesignationRequest request) {
        Designation designation = findEntityById(id);
        designation.setTitle(request.title().trim());
        designation.setLevel(request.level() != null ? request.level().trim() : null);
        designation.setDepartment(request.departmentId() != null
                ? departmentService.findEntityById(request.departmentId())
                : null);
        if (request.active() != null) {
            designation.setActive(request.active());
        }
        return DesignationResponse.from(designationRepository.save(designation));
    }
}
