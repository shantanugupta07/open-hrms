package com.openorg.hrms.employee.model;

import com.openorg.hrms.shared.model.BaseAuditEntity;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "resignation_requests")
public class ResignationRequest extends BaseAuditEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @Column(name = "requested_last_working_date", nullable = false)
    private LocalDate requestedLastWorkingDate;

    @Column(name = "final_last_working_date")
    private LocalDate finalLastWorkingDate;

    @Column(name = "reason", nullable = false, length = 1000)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private ResignationStatus status = ResignationStatus.PENDING_MANAGER;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "manager_reviewer_id")
    private Employee managerReviewer;

    @Column(name = "manager_comment", length = 500)
    private String managerComment;

    @Column(name = "manager_reviewed_at")
    private Instant managerReviewedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "hr_reviewer_id")
    private Employee hrReviewer;

    @Column(name = "hr_comment", length = 500)
    private String hrComment;

    @Column(name = "hr_reviewed_at")
    private Instant hrReviewedAt;

    public Employee getEmployee() {
        return employee;
    }

    public void setEmployee(Employee employee) {
        this.employee = employee;
    }

    public LocalDate getRequestedLastWorkingDate() {
        return requestedLastWorkingDate;
    }

    public void setRequestedLastWorkingDate(LocalDate requestedLastWorkingDate) {
        this.requestedLastWorkingDate = requestedLastWorkingDate;
    }

    public LocalDate getFinalLastWorkingDate() {
        return finalLastWorkingDate;
    }

    public void setFinalLastWorkingDate(LocalDate finalLastWorkingDate) {
        this.finalLastWorkingDate = finalLastWorkingDate;
    }

    public String getReason() {
        return reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }

    public ResignationStatus getStatus() {
        return status;
    }

    public void setStatus(ResignationStatus status) {
        this.status = status;
    }

    public Employee getManagerReviewer() {
        return managerReviewer;
    }

    public void setManagerReviewer(Employee managerReviewer) {
        this.managerReviewer = managerReviewer;
    }

    public String getManagerComment() {
        return managerComment;
    }

    public void setManagerComment(String managerComment) {
        this.managerComment = managerComment;
    }

    public Instant getManagerReviewedAt() {
        return managerReviewedAt;
    }

    public void setManagerReviewedAt(Instant managerReviewedAt) {
        this.managerReviewedAt = managerReviewedAt;
    }

    public Employee getHrReviewer() {
        return hrReviewer;
    }

    public void setHrReviewer(Employee hrReviewer) {
        this.hrReviewer = hrReviewer;
    }

    public String getHrComment() {
        return hrComment;
    }

    public void setHrComment(String hrComment) {
        this.hrComment = hrComment;
    }

    public Instant getHrReviewedAt() {
        return hrReviewedAt;
    }

    public void setHrReviewedAt(Instant hrReviewedAt) {
        this.hrReviewedAt = hrReviewedAt;
    }
}
