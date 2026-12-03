package com.openorg.hrms;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * Full-stack integration test booting against a clean PostgreSQL 16 Testcontainer.
 * Verifies all 9 Flyway migrations (V1-V9), Hibernate ddl-auto=validate, DemoDataSeeder,
 * JWT auth, org hierarchy, leaves, projects, and concurrent monthly batch payroll.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@TestPropertySource(properties = {
        "app.seed-demo-data=true",
        "app.security.jwt.secret=integration-test-jwt-secret-key-256-bit-minimum"
})
class OpenOrgIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void endToEndMigrationsAuthOrgTreeAndBatchPayroll() throws Exception {
        // 1. System health info
        mockMvc.perform(get("/api/v1/system/info"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.database").value("UP"));

        // 2. Unauthenticated blocked
        mockMvc.perform(get("/api/v1/employees"))
                .andExpect(status().isUnauthorized());

        // 3. Login as seeded admin
        MvcResult loginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@openorg.com\",\"password\":\"Admin@123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andReturn();

        JsonNode authJson = objectMapper.readTree(loginRes.getResponse().getContentAsString());
        String token = authJson.get("accessToken").asText();

        // 4. Org tree, leave types, and projects
        mockMvc.perform(get("/api/v1/employees/org-tree")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].fullName").value("Aarav Mehta"));

        mockMvc.perform(get("/api/v1/leaves/types")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(4)));

        mockMvc.perform(get("/api/v1/projects")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)));

        // 5. Concurrent monthly batch payroll (first run creates 6 payslips, second run skips all 6)
        mockMvc.perform(post("/api/v1/payroll/run-batch?year=2026&month=11")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(6)))
                .andExpect(jsonPath("$[*].status", everyItem(equalTo("CREATED"))));

        mockMvc.perform(post("/api/v1/payroll/run-batch?year=2026&month=11")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(6)))
                .andExpect(jsonPath("$[*].status", everyItem(equalTo("SKIPPED"))));
    }
}
