package com.openorg.hrms.project.service;

import com.openorg.hrms.project.dto.ProjectDtos.ClientRequest;
import com.openorg.hrms.project.dto.ProjectDtos.ClientResponse;
import com.openorg.hrms.project.model.Client;
import com.openorg.hrms.project.repository.ClientRepository;
import com.openorg.hrms.shared.exception.ConflictException;
import com.openorg.hrms.shared.exception.ResourceNotFoundException;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ClientService {

    private final ClientRepository clientRepository;

    public ClientService(ClientRepository clientRepository) {
        this.clientRepository = clientRepository;
    }

    @Transactional(readOnly = true)
    public List<ClientResponse> listAll() {
        return clientRepository.findAll().stream()
                .sorted(Comparator.comparing(Client::getName, String.CASE_INSENSITIVE_ORDER))
                .map(ClientResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<Client> findAllActiveEntities() {
        return clientRepository.findAll().stream()
                .filter(Client::isActive)
                .sorted(Comparator.comparing(Client::getName, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    @Transactional(readOnly = true)
    public Client findEntityById(UUID id) {
        return clientRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Client not found: " + id));
    }

    @Transactional(readOnly = true)
    public long countClients() {
        return clientRepository.count();
    }

    @Transactional
    public Client createEntity(ClientRequest req) {
        String code = req.code().trim().toUpperCase();
        if (clientRepository.existsByCodeIgnoreCase(code)) {
            throw new ConflictException("Client code '" + code + "' already exists.");
        }
        Client client = new Client();
        applyFields(client, code, req);
        return clientRepository.save(client);
    }

    @Transactional
    public ClientResponse create(ClientRequest req) {
        return ClientResponse.from(createEntity(req));
    }

    @Transactional
    public ClientResponse update(UUID id, ClientRequest req) {
        Client client = findEntityById(id);
        String code = req.code().trim().toUpperCase();
        clientRepository.findByCodeIgnoreCase(code)
                .filter(existing -> !existing.getId().equals(id))
                .ifPresent(existing -> {
                    throw new ConflictException("Client code '" + code + "' already exists.");
                });
        applyFields(client, code, req);
        return ClientResponse.from(clientRepository.save(client));
    }

    private void applyFields(Client c, String code, ClientRequest req) {
        c.setCode(code);
        c.setName(req.name().trim());
        c.setContactName(req.contactName() != null ? req.contactName().trim() : null);
        c.setContactEmail(req.contactEmail() != null ? req.contactEmail().trim().toLowerCase() : null);
        c.setBillingCurrency(req.billingCurrency() != null && !req.billingCurrency().isBlank()
                ? req.billingCurrency().trim().toUpperCase()
                : "USD");
        c.setBillingAddress(req.billingAddress() != null ? req.billingAddress().trim() : null);
        if (req.active() != null) {
            c.setActive(req.active());
        }
    }
}
