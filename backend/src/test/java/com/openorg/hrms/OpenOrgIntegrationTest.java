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
        "app.mail.enabled=false",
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

        // 8. Pure EMPLOYEE visibility controls (403 on org-wide clients/projects, 200 on rate-free my-allocations)
        MvcResult empLogin = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"alice@openorg.com\",\"password\":\"Employee@123\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String empToken = objectMapper.readTree(empLogin.getResponse().getContentAsString())
                .get("accessToken").asText();

        mockMvc.perform(get("/api/v1/clients").header("Authorization", "Bearer " + empToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/projects").header("Authorization", "Bearer " + empToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/projects/my-allocations").header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].overrideHourlyRate").doesNotExist());
        mockMvc.perform(get("/api/v1/payroll/payslips/my").header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));

        // 9. Admin password reset for another user (403 for EMPLOYEE, 204 for ADMIN + login with new password)
        String aliceUserId = objectMapper.readTree(empLogin.getResponse().getContentAsString())
                .get("user").get("id").asText();

        mockMvc.perform(post("/api/v1/users/" + aliceUserId + "/reset-password")
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newPassword\":\"TempPass@999\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/users/" + aliceUserId + "/reset-password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newPassword\":\"TempPass@999\"}"))
                .andExpect(status().isNoContent());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"alice@openorg.com\",\"password\":\"Employee@123\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"alice@openorg.com\",\"password\":\"TempPass@999\"}"))
                .andExpect(status().isOk());

        // 10. Promotion & Demotion with event-driven Payroll salary sync (403 for EMPLOYEE, 201 for ADMIN/HR)
        MvcResult empMeRes = mockMvc.perform(get("/api/v1/employees/me")
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andReturn();
        String aliceEmpId = objectMapper.readTree(empMeRes.getResponse().getContentAsString()).get("id").asText();

        MvcResult desigRes = mockMvc.perform(get("/api/v1/designations")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode desigs = objectMapper.readTree(desigRes.getResponse().getContentAsString());
        String mgrDesigId = "";
        String sweDesigId = "";
        for (JsonNode d : desigs) {
            if ("Engineering Manager".equals(d.get("title").asText())) mgrDesigId = d.get("id").asText();
            if ("Software Engineer".equals(d.get("title").asText())) sweDesigId = d.get("id").asText();
        }

        mockMvc.perform(post("/api/v1/employees/" + aliceEmpId + "/job-changes")
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"changeType\":\"PROMOTION\",\"newDesignationId\":\"" + mgrDesigId + "\",\"effectiveDate\":\"2026-12-04\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/employees/" + aliceEmpId + "/job-changes")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"changeType\":\"PROMOTION\",\"newDesignationId\":\"" + mgrDesigId
                                + "\",\"newBaseSalary\":10500.00,\"effectiveDate\":\"2026-12-04\",\"reason\":\"Outstanding Q4 leadership\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.changeType").value("PROMOTION"))
                .andExpect(jsonPath("$.newDesignationTitle").value("Engineering Manager"))
                .andExpect(jsonPath("$.previousBaseSalary").value(8500.0))
                .andExpect(jsonPath("$.newBaseSalary").value(10500.0));

        mockMvc.perform(post("/api/v1/employees/" + aliceEmpId + "/job-changes")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"changeType\":\"DEMOTION\",\"newDesignationId\":\"" + sweDesigId
                                + "\",\"newBaseSalary\":8000.00,\"effectiveDate\":\"2026-12-04\",\"reason\":\"Role realignment\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.changeType").value("DEMOTION"))
                .andExpect(jsonPath("$.previousBaseSalary").value(10500.0));

        mockMvc.perform(get("/api/v1/employees/" + aliceEmpId + "/job-changes")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));

        // 11. Real-Time Project & Client Profitability (403 for EMPLOYEE, 200 for ADMIN with seeded projects)
        mockMvc.perform(get("/api/v1/analytics/profitability")
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/analytics/profitability?from=2026-01-01&to=2026-12-31")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.monthlyWorkHoursBasis").value(160))
                .andExpect(jsonPath("$.totalAccruedRevenue").isNumber())
                .andExpect(jsonPath("$.totalDeliveryCost").isNumber())
                .andExpect(jsonPath("$.projects", hasSize(greaterThanOrEqualTo(2))))
                .andExpect(jsonPath("$.clients", hasSize(greaterThanOrEqualTo(2))));

        // 12. 2-Stage Resignation Workflow (Bob submits -> Manager approves -> HR final approves -> Resigned login blocked)
        MvcResult bobLogin = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"bob@openorg.com\",\"password\":\"Employee@123\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String bobToken = objectMapper.readTree(bobLogin.getResponse().getContentAsString())
                .get("accessToken").asText();

        MvcResult mgrLogin = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"manager@openorg.com\",\"password\":\"Manager@123\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String mgrToken = objectMapper.readTree(mgrLogin.getResponse().getContentAsString())
                .get("accessToken").asText();

        MvcResult hrLogin = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"hr@openorg.com\",\"password\":\"Hr@123456\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String hrToken = objectMapper.readTree(hrLogin.getResponse().getContentAsString())
                .get("accessToken").asText();

        // Bob submits resignation -> PENDING_MANAGER
        MvcResult resignRes = mockMvc.perform(post("/api/v1/resignations")
                        .header("Authorization", "Bearer " + bobToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"requestedLastWorkingDate\":\"2027-01-15\",\"reason\":\"Relocating abroad\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING_MANAGER"))
                .andReturn();
        String resignationId = objectMapper.readTree(resignRes.getResponse().getContentAsString())
                .get("id").asText();

        // HR cannot final-approve before Manager approves
        mockMvc.perform(post("/api/v1/resignations/" + resignationId + "/hr-approve")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"comment\":\"Early attempt\"}"))
                .andExpect(status().isUnprocessableEntity());

        // Manager approves -> PENDING_HR
        mockMvc.perform(post("/api/v1/resignations/" + resignationId + "/manager-approve")
                        .header("Authorization", "Bearer " + mgrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"comment\":\"Knowledge transfer planned\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING_HR"));

        // HR gives final call -> APPROVED, Bob marked RESIGNED & login deactivated
        mockMvc.perform(post("/api/v1/resignations/" + resignationId + "/hr-approve")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"finalLastWorkingDate\":\"2027-01-15\",\"comment\":\"All exit formalities done\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));

        // Bob's subsequent login attempt is blocked with custom resigned message
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"bob@openorg.com\",\"password\":\"Employee@123\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail", containsString("You have left the organization")));

        // 13. Admin-only /api/v1/users, role promotion, self-lockout guard & HR cannot assign ADMIN
        mockMvc.perform(get("/api/v1/users").header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isForbidden());

        String adminUserId = authJson.get("user").get("id").asText();
        mockMvc.perform(put("/api/v1/users/" + adminUserId + "/roles")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"roles\":[\"EMPLOYEE\"]}"))
                .andExpect(status().isUnprocessableEntity());

        mockMvc.perform(put("/api/v1/users/" + aliceUserId + "/roles")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"roles\":[\"ADMIN\",\"FINANCE\",\"EMPLOYEE\"]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roles", hasItem("ADMIN")));

        mockMvc.perform(post("/api/v1/employees")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"employeeCode\":\"EMP-999\",\"firstName\":\"Test\",\"lastName\":\"Cfo\",\"workEmail\":\"cfo@openorg.com\",\"employmentType\":\"FULL_TIME\",\"joinDate\":\"2026-12-06\",\"createUserAccount\":true,\"initialPassword\":\"Cfo@12345\",\"userRoles\":[\"ADMIN\"]}"))
                .andExpect(status().isForbidden());
    }
}
