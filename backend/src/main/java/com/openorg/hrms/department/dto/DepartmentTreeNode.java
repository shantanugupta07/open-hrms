package com.openorg.hrms.department.dto;

import java.util.List;
import java.util.UUID;

public record DepartmentTreeNode(
        UUID id,
        String code,
        String name,
        String costCenter,
        boolean active,
        List<DepartmentTreeNode> children) {
}
