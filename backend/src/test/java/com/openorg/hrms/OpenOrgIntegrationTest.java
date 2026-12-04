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
import org.springframework.mock.web.MockMultipartFile;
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

        // 6. Avatar upload, public serve, and delete
        byte[] fakePng = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
        MockMultipartFile avatarFile = new MockMultipartFile("file", "avatar.png", "image/png", fakePng);
        MvcResult uploadRes = mockMvc.perform(multipart("/api/v1/auth/me/avatar")
                        .file(avatarFile)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatarUrl").isNotEmpty())
                .andReturn();
        String avatarUrl = objectMapper.readTree(uploadRes.getResponse().getContentAsString())
                .get("avatarUrl").asText();

        mockMvc.perform(get(avatarUrl))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"));

        mockMvc.perform(delete("/api/v1/auth/me/avatar")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatarUrl").isEmpty());

        // 7. Change password (wrong current password -> 401, valid -> 204 & login with new password)
        mockMvc.perform(post("/api/v1/auth/change-password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"WrongPass1\",\"newPassword\":\"NewAdmin@123\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/change-password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"Admin@123\",\"newPassword\":\"NewAdmin@123\"}"))
                .andExpect(status().isNoContent());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@openorg.com\",\"password\":\"NewAdmin@123\"}"))
                .andExpect(status().isOk());
    }
}
