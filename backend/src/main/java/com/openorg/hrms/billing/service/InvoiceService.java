package com.openorg.hrms.billing.service;

import com.openorg.hrms.billing.dto.BillingDtos.*;
import com.openorg.hrms.billing.model.*;
import com.openorg.hrms.billing.repository.InvoicePaymentRepository;
import com.openorg.hrms.billing.repository.InvoiceRepository;
import com.openorg.hrms.billing.repository.InvoiceSequenceRepository;
import com.openorg.hrms.employee.model.Employee;
import com.openorg.hrms.project.model.Client;
import com.openorg.hrms.project.model.Project;
import com.openorg.hrms.project.model.ProjectAllocation;
import com.openorg.hrms.project.model.TimesheetEntry;
import com.openorg.hrms.project.service.ClientService;
import com.openorg.hrms.project.service.ProjectService;
import com.openorg.hrms.project.service.TimesheetService;
import com.openorg.hrms.shared.exception.BusinessRuleException;
import com.openorg.hrms.shared.exception.ResourceNotFoundException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HtmlUtils;

@Service
public class InvoiceService {

    private final InvoiceRepository invoiceRepository;
    private final InvoicePaymentRepository paymentRepository;
    private final InvoiceSequenceRepository sequenceRepository;
    private final ClientService clientService;
    private final ProjectService projectService;
    private final TimesheetService timesheetService;

    public InvoiceService(
            InvoiceRepository invoiceRepository,
            InvoicePaymentRepository paymentRepository,
            InvoiceSequenceRepository sequenceRepository,
            ClientService clientService,
            ProjectService projectService,
            TimesheetService timesheetService) {
        this.invoiceRepository = invoiceRepository;
        this.paymentRepository = paymentRepository;
        this.sequenceRepository = sequenceRepository;
        this.clientService = clientService;
        this.projectService = projectService;
        this.timesheetService = timesheetService;
    }

    @Transactional(readOnly = true)
    public List<InvoiceSummaryResponse> listInvoices(UUID clientId, InvoiceStatus status) {
        return invoiceRepository.findAllByOrderByIssueDateDescCreatedAtDesc().stream()
                .filter(inv -> clientId == null || inv.getClient().getId().equals(clientId))
                .filter(inv -> status == null || inv.getStatus() == status)
                .map(InvoiceSummaryResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public InvoiceDetailResponse getInvoiceDetail(UUID id) {
        Invoice inv = findInvoiceEntity(id);
        List<LineItemResponse> lines = inv.getLineItems().stream()
                .sorted(Comparator.comparing((InvoiceLineItem li) -> li.getProject().getName())
                        .thenComparing(li -> li.getEmployee().getFullName()))
                .map(LineItemResponse::from)
                .toList();
        List<PaymentResponse> payments = paymentRepository
                .findByInvoiceIdOrderByPaymentDateDescCreatedAtDesc(id).stream()
                .map(PaymentResponse::from)
                .toList();

        return new InvoiceDetailResponse(
                InvoiceSummaryResponse.from(inv),
                inv.getClient().getContactName(),
                inv.getClient().getContactEmail(),
                inv.getClient().getBillingAddress(),
                inv.getNotes(),
                lines,
                payments);
    }

    /**
     * Converts unbilled APPROVED billable timesheets into an invoice inside an isolated
     * REQUIRES_NEW transaction so concurrent batch generation per client never cross-aborts.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public InvoiceDetailResponse generateInvoiceForClient(GenerateInvoiceRequest req) {
        if (req.periodEnd().isBefore(req.periodStart())) {
            throw new BusinessRuleException("Period end date cannot be before period start date.");
        }

        Client client = clientService.findEntityById(req.clientId());
        List<TimesheetEntry> entries = timesheetService.findUnbilledApprovedBillableEntries(
                client.getId(), req.projectId(), req.periodStart(), req.periodEnd());

        if (entries.isEmpty()) {
            throw new BusinessRuleException(
                    "No unbilled APPROVED billable timesheets found for client '" + client.getName()
                            + "' between " + req.periodStart() + " and " + req.periodEnd() + ".");
        }

        List<InvoiceLineItem> lineItems = aggregateLineItems(entries);

        BigDecimal subtotal = lineItems.stream()
                .map(InvoiceLineItem::getLineTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal taxRate = req.taxRatePercent() != null ? req.taxRatePercent() : BigDecimal.ZERO;
        BigDecimal taxAmount = subtotal.multiply(taxRate)
                .divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
        BigDecimal totalAmount = subtotal.add(taxAmount).setScale(2, RoundingMode.HALF_UP);

        LocalDate issueDate = LocalDate.now(ZoneOffset.UTC);
        int dueDays = req.dueDays() != null ? req.dueDays() : 30;

        Invoice invoice = new Invoice();
        invoice.setInvoiceNumber(nextInvoiceNumber(issueDate.getYear()));
        invoice.setClient(client);
        invoice.setPeriodStart(req.periodStart());
        invoice.setPeriodEnd(req.periodEnd());
        invoice.setIssueDate(issueDate);
        invoice.setDueDate(issueDate.plusDays(dueDays));
        invoice.setCurrency(client.getBillingCurrency());
        invoice.setSubtotal(subtotal);
        invoice.setTaxRatePercent(taxRate);
        invoice.setTaxAmount(taxAmount);
        invoice.setTotalAmount(totalAmount);
        invoice.setAmountPaid(BigDecimal.ZERO);
        invoice.setStatus(InvoiceStatus.DRAFT);
        invoice.setNotes(req.notes() != null ? req.notes().trim() : null);

        for (InvoiceLineItem item : lineItems) {
            invoice.addLineItem(item);
        }

        Invoice saved = invoiceRepository.save(invoice);
        // Atomically mark all billed timesheets as INVOICED to prevent double-billing
        timesheetService.markEntriesInvoiced(entries, saved.getId());

        return getInvoiceDetail(saved.getId());
    }

    /**
     * Java Streams aggregation: groups approved timesheets by (projectId, employeeId),
     * resolves applicable hourly rate (employeeOverrideRate -> projectDefaultRate),
     * and computes line totals.
     */
    public List<InvoiceLineItem> aggregateLineItems(List<TimesheetEntry> entries) {
        record LineKey(UUID projectId, UUID employeeId) {}

        Map<LineKey, List<TimesheetEntry>> grouped = entries.stream()
                .collect(Collectors.groupingBy(
                        e -> new LineKey(e.getProject().getId(), e.getEmployee().getId()),
                        LinkedHashMap::new,
                        Collectors.toList()));

        return grouped.values().stream()
                .map(group -> {
                    TimesheetEntry sample = group.getFirst();
                    Project project = sample.getProject();
                    Employee employee = sample.getEmployee();

                    BigDecimal totalHours = group.stream()
                            .map(TimesheetEntry::getHours)
                            .reduce(BigDecimal.ZERO, BigDecimal::add)
                            .setScale(2, RoundingMode.HALF_UP);

                    ProjectAllocation alloc = projectService.findAllocationOrNull(project.getId(), employee.getId());
                    BigDecimal rate = projectService.resolveEffectiveHourlyRate(project, alloc)
                            .setScale(2, RoundingMode.HALF_UP);
                    BigDecimal lineTotal = totalHours.multiply(rate).setScale(2, RoundingMode.HALF_UP);

                    InvoiceLineItem item = new InvoiceLineItem();
                    item.setProject(project);
                    item.setEmployee(employee);
                    item.setDescription(project.getName() + " — " + employee.getFullName()
                            + " (" + group.size() + (group.size() == 1 ? " entry)" : " entries)"));
                    item.setHours(totalHours);
                    item.setHourlyRate(rate);
                    item.setLineTotal(lineTotal);
                    return item;
                })
                .toList();
    }

    @Transactional
    public InvoiceSummaryResponse markSent(UUID id) {
        Invoice inv = findInvoiceEntity(id);
        if (inv.getStatus() != InvoiceStatus.DRAFT) {
            throw new BusinessRuleException("Only DRAFT invoices can be marked as SENT.");
        }
        inv.setStatus(InvoiceStatus.SENT);
        return InvoiceSummaryResponse.from(invoiceRepository.save(inv));
    }

    @Transactional
    public InvoiceDetailResponse recordPayment(UUID invoiceId, RecordPaymentRequest req) {
        Invoice inv = findInvoiceEntity(invoiceId);
        if (inv.getStatus() == InvoiceStatus.VOID || inv.getStatus() == InvoiceStatus.PAID) {
            throw new BusinessRuleException("Cannot record payment on a " + inv.getStatus() + " invoice.");
        }

        BigDecimal remaining = inv.getBalanceDue();
        if (req.amount().compareTo(remaining) > 0) {
            throw new BusinessRuleException(
                    "Payment amount (" + req.amount() + ") exceeds remaining balance due (" + remaining + ").");
        }

        InvoicePayment payment = new InvoicePayment();
        payment.setInvoice(inv);
        payment.setPaymentDate(req.paymentDate());
        payment.setAmount(req.amount().setScale(2, RoundingMode.HALF_UP));
        payment.setPaymentMethod(req.paymentMethod() != null && !req.paymentMethod().isBlank()
                ? req.paymentMethod().trim().toUpperCase()
                : "BANK_TRANSFER");
        payment.setReferenceNumber(req.referenceNumber() != null ? req.referenceNumber().trim() : null);
        payment.setNotes(req.notes() != null ? req.notes().trim() : null);
        paymentRepository.save(payment);

        BigDecimal newPaid = inv.getAmountPaid().add(payment.getAmount()).setScale(2, RoundingMode.HALF_UP);
        inv.setAmountPaid(newPaid);
        inv.setStatus(newPaid.compareTo(inv.getTotalAmount()) >= 0
                ? InvoiceStatus.PAID
                : InvoiceStatus.PARTIALLY_PAID);
        invoiceRepository.save(inv);

        return getInvoiceDetail(invoiceId);
    }

    @Transactional(readOnly = true)
    public String renderInvoiceHtml(UUID id) {
        InvoiceDetailResponse detail = getInvoiceDetail(id);
        InvoiceSummaryResponse s = detail.summary();
        StringBuilder rows = new StringBuilder();
        for (LineItemResponse li : detail.lineItems()) {
            rows.append("<tr>")
                    .append("<td>").append(HtmlUtils.htmlEscape(li.description())).append("</td>")
                    .append("<td style='text-align:right'>").append(li.hours()).append("</td>")
                    .append("<td style='text-align:right'>").append(s.currency()).append(" ").append(li.hourlyRate()).append("</td>")
                    .append("<td style='text-align:right'><strong>").append(s.currency()).append(" ").append(li.lineTotal()).append("</strong></td>")
                    .append("</tr>");
        }

        return """
                <!doctype html>
                <html lang="en">
                <head>
                  <meta charset="UTF-8"/>
                  <title>Invoice %s</title>
                  <style>
                    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 40px; }
                    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; }
                    table { width: 100%%; border-collapse: collapse; margin-top: 24px; }
                    th, td { border-bottom: 1px solid #e2e8f0; padding: 10px 8px; text-align: left; font-size: 14px; }
                    th { background: #f8fafc; font-size: 12px; text-transform: uppercase; color: #475569; }
                    .totals { margin-top: 20px; margin-left: auto; width: 280px; font-size: 14px; }
                    .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
                    .grand { border-top: 2px solid #0f172a; font-weight: 700; font-size: 16px; padding-top: 8px !important; }
                  </style>
                </head>
                <body>
                  <div class="header">
                    <div>
                      <h1 style="margin:0;font-size:22px;">OpenOrg HRMS</h1>
                      <div style="color:#64748b;font-size:13px;">Client Billing Invoice</div>
                    </div>
                    <div style="text-align:right;">
                      <h2 style="margin:0;font-size:20px;">%s</h2>
                      <div style="font-size:13px;color:#475569;">Status: %s</div>
                      <div style="font-size:13px;color:#475569;">Issued: %s | Due: %s</div>
                    </div>
                  </div>
                  <div style="margin-top:20px;font-size:14px;">
                    <strong>Bill To:</strong> %s (%s)<br/>
                    <span style="color:#475569;">%s</span><br/>
                    <span style="color:#64748b;font-size:12px;">Billing Period: %s to %s</span>
                  </div>
                  <table>
                    <thead>
                      <tr><th>Description</th><th style="text-align:right">Hours</th><th style="text-align:right">Rate</th><th style="text-align:right">Amount</th></tr>
                    </thead>
                    <tbody>%s</tbody>
                  </table>
                  <div class="totals">
                    <div><span>Subtotal</span><span>%s %s</span></div>
                    <div><span>Tax (%s%%)</span><span>%s %s</span></div>
                    <div class="grand"><span>Total</span><span>%s %s</span></div>
                    <div><span>Amount Paid</span><span>%s %s</span></div>
                    <div><span><strong>Balance Due</strong></span><span><strong>%s %s</strong></span></div>
                  </div>
                </body>
                </html>
                """.formatted(
                HtmlUtils.htmlEscape(s.invoiceNumber()),
                HtmlUtils.htmlEscape(s.invoiceNumber()),
                s.status(),
                s.issueDate(),
                s.dueDate(),
                HtmlUtils.htmlEscape(s.clientName()),
                HtmlUtils.htmlEscape(s.clientCode()),
                HtmlUtils.htmlEscape(detail.clientBillingAddress() != null ? detail.clientBillingAddress() : ""),
                s.periodStart(),
                s.periodEnd(),
                rows.toString(),
                s.currency(), s.subtotal(),
                s.taxRatePercent(), s.currency(), s.taxAmount(),
                s.currency(), s.totalAmount(),
                s.currency(), s.amountPaid(),
                s.currency(), s.balanceDue());
    }

    private String nextInvoiceNumber(int year) {
        int next = sequenceRepository.incrementAndGetNext(year);
        return String.format("INV-%d-%04d", year, next);
    }

    private Invoice findInvoiceEntity(UUID id) {
        return invoiceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Invoice not found: " + id));
    }
}
