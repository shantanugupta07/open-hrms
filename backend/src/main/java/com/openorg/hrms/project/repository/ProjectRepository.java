package com.openorg.hrms.project.repository;

import com.openorg.hrms.project.model.Project;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProjectRepository extends JpaRepository<Project, UUID> {

    boolean existsByCodeIgnoreCase(String code);

    Optional<Project> findByCodeIgnoreCase(String code);

    @Override
    @EntityGraph(attributePaths = {"client"})
    List<Project> findAll();

    @Override
    @EntityGraph(attributePaths = {"client"})
    Optional<Project> findById(UUID id);
}
