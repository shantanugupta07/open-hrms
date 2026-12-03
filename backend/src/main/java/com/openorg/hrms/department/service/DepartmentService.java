package com.openorg.hrms.department.service;

import com.openorg.hrms.department.dto.DepartmentRequest;
import com.openorg.hrms.department.dto.DepartmentResponse;
import com.openorg.hrms.department.dto.DepartmentTreeNode;
import com.openorg.hrms.department.model.Department;
import com.openorg.hrms.department.repository.DepartmentRepository;
import com.openorg.hrms.shared.exception.BusinessRuleException;
import com.openorg.hrms.shared.exception.ConflictException;
import com.openorg.hrms.shared.exception.ResourceNotFoundException;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DepartmentService {

    private final DepartmentRepository departmentRepository;

    public DepartmentService(DepartmentRepository departmentRepository) {
        this.departmentRepository = departmentRepository;
    }

    @Transactional(readOnly = true)
    public List<DepartmentResponse> listAll() {
        return departmentRepository.findAll().stream()
                .sorted(Comparator.comparing(Department::getName, String.CASE_INSENSITIVE_ORDER))
                .map(DepartmentResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DepartmentTreeNode> getDepartmentTree() {
        List<Department> all = departmentRepository.findAll();
        Map<Optional<UUID>, List<Department>> byParent = all.stream()
                .collect(Collectors.groupingBy(d -> Optional.ofNullable(d.getParentDepartment())
                        .map(Department::getId)));
        return buildSubtree(Optional.empty(), byParent);
    }

    @Transactional(readOnly = true)
    public Department findEntityById(UUID id) {
        return departmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found: " + id));
    }

    @Transactional(readOnly = true)
    public DepartmentResponse getById(UUID id) {
        return DepartmentResponse.from(findEntityById(id));
    }

    @Transactional
    public Department createEntity(DepartmentRequest request) {
        String normalizedCode = request.code().trim().toUpperCase();
        if (departmentRepository.existsByCodeIgnoreCase(normalizedCode)) {
            throw new ConflictException("Department code '" + normalizedCode + "' already exists.");
        }

        Department dept = new Department();
        dept.setCode(normalizedCode);
        dept.setName(request.name().trim());
        dept.setCostCenter(request.costCenter() != null ? request.costCenter().trim() : null);
        dept.setActive(request.active() == null || request.active());
        if (request.parentDepartmentId() != null) {
            dept.setParentDepartment(findEntityById(request.parentDepartmentId()));
        }
        return departmentRepository.save(dept);
    }

    @Transactional
    public DepartmentResponse create(DepartmentRequest request) {
        return DepartmentResponse.from(createEntity(request));
    }

    @Transactional
    public DepartmentResponse update(UUID id, DepartmentRequest request) {
        Department dept = findEntityById(id);
        String normalizedCode = request.code().trim().toUpperCase();
        departmentRepository.findByCodeIgnoreCase(normalizedCode)
                .filter(existing -> !existing.getId().equals(id))
                .ifPresent(existing -> {
                    throw new ConflictException("Department code '" + normalizedCode + "' already exists.");
                });

        Department newParent = null;
        if (request.parentDepartmentId() != null) {
            newParent = findEntityById(request.parentDepartmentId());
            validateNoParentCycle(id, newParent);
        }

        dept.setCode(normalizedCode);
        dept.setName(request.name().trim());
        dept.setCostCenter(request.costCenter() != null ? request.costCenter().trim() : null);
        dept.setParentDepartment(newParent);
        if (request.active() != null) {
            dept.setActive(request.active());
        }
        return DepartmentResponse.from(departmentRepository.save(dept));
    }

    void validateNoParentCycle(UUID departmentId, Department candidateParent) {
        Set<UUID> visited = new HashSet<>();
        Department current = candidateParent;
        while (current != null) {
            UUID currentId = current.getId();
            if (departmentId.equals(currentId)) {
                throw new BusinessRuleException("Circular department hierarchy detected: cannot assign parent.");
            }
            if (!visited.add(currentId)) {
                throw new BusinessRuleException("Existing circular department chain detected.");
            }
            current = current.getParentDepartment();
        }
    }

    private List<DepartmentTreeNode> buildSubtree(
            Optional<UUID> parentKey,
            Map<Optional<UUID>, List<Department>> byParent) {
        return byParent.getOrDefault(parentKey, List.of()).stream()
                .sorted(Comparator.comparing(Department::getName, String.CASE_INSENSITIVE_ORDER))
                .map(dept -> new DepartmentTreeNode(
                        dept.getId(),
                        dept.getCode(),
                        dept.getName(),
                        dept.getCostCenter(),
                        dept.isActive(),
                        buildSubtree(Optional.of(dept.getId()), byParent)))
                .toList();
    }
}
