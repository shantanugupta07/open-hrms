package com.openorg.hrms.project.repository;

import com.openorg.hrms.project.model.Client;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClientRepository extends JpaRepository<Client, UUID> {

    boolean existsByCodeIgnoreCase(String code);

    Optional<Client> findByCodeIgnoreCase(String code);
}
