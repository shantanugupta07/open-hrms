export type RoleName = 'ADMIN' | 'HR' | 'MANAGER' | 'FINANCE' | 'EMPLOYEE';
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACTOR' | 'INTERN';
export type EmploymentStatus = 'ACTIVE' | 'ON_LEAVE' | 'RESIGNED' | 'TERMINATED';

export interface SystemInfo {
  application: string;
  version: string;
  status: string;
  database: string;
  demoSeedEnabled: boolean;
  timestamp: string;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  active: boolean;
  roles: RoleName[];
  avatarUrl: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: User;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  costCenter: string | null;
  parentDepartmentId: string | null;
  parentDepartmentName: string | null;
  active: boolean;
  createdAt: string;
}

export interface DepartmentTreeNode {
  id: string;
  code: string;
  name: string;
  costCenter: string | null;
  active: boolean;
  children: DepartmentTreeNode[];
}

export interface Designation {
  id: string;
  title: string;
  level: string | null;
  departmentId: string | null;
  departmentName: string | null;
  active: boolean;
}

export interface Employee {
  id: string;
  employeeCode: string;
  userId: string | null;
  avatarUrl: string | null;
  firstName: string;
  lastName: string;
  fullName: string;
  workEmail: string;
  phone: string | null;
  departmentId: string | null;
  departmentName: string | null;
  designationId: string | null;
  designationTitle: string | null;
  reportingManagerId: string | null;
  reportingManagerName: string | null;
  employmentType: EmploymentType;
  employmentStatus: EmploymentStatus;
  joinDate: string;
  exitDate: string | null;
}

export interface OrgTreeNode {
  id: string;
  employeeCode: string;
  fullName: string;
  workEmail: string;
  avatarUrl: string | null;
  departmentName: string | null;
  designationTitle: string | null;
  employmentStatus: EmploymentStatus;
  directReports: OrgTreeNode[];
}

export type JobChangeType = 'PROMOTION' | 'DEMOTION' | 'TRANSFER';

export interface JobChangeRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  changeType: JobChangeType;
  previousDesignationId: string | null;
  previousDesignationTitle: string | null;
  newDesignationId: string | null;
  newDesignationTitle: string | null;
  previousDepartmentId: string | null;
  previousDepartmentName: string | null;
  newDepartmentId: string | null;
  newDepartmentName: string | null;
  previousBaseSalary: number | null;
  newBaseSalary: number | null;
  effectiveDate: string;
  reason: string | null;
  recordedBy: string;
  createdAt: string;
}

export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type AttendanceStatus = 'PRESENT' | 'HALF_DAY' | 'ON_LEAVE' | 'REGULARIZED';

export interface Holiday {
  id: string;
  holidayDate: string;
  name: string;
  optionalHoliday: boolean;
}

export interface LeaveType {
  id: string;
  code: string;
  name: string;
  defaultAnnualAllocation: number;
  paid: boolean;
}

export interface LeaveBalance {
  id: string;
  leaveTypeId: string;
  leaveTypeCode: string;
  leaveTypeName: string;
  paid: boolean;
  year: number;
  allocatedDays: number;
  usedDays: number;
  pendingDays: number;
  availableDays: number;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  leaveTypeId: string;
  leaveTypeCode: string;
  leaveTypeName: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string | null;
  status: LeaveStatus;
  reviewerName: string | null;
  reviewComment: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface AttendanceLog {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  workDate: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  workMinutes: number | null;
  status: AttendanceStatus;
  notes: string | null;
  regularizedByName: string | null;
}

export type ProjectType = 'TIME_AND_MATERIALS' | 'FIXED_PRICE' | 'RETAINER' | 'NON_BILLABLE';
export type ProjectStatus = 'PLANNED' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';
export type TimesheetStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'INVOICED';

export interface Client {
  id: string;
  code: string;
  name: string;
  contactName: string | null;
  contactEmail: string | null;
  billingCurrency: string;
  billingAddress: string | null;
  active: boolean;
}

export interface Project {
  id: string;
  clientId: string;
  clientCode: string;
  clientName: string;
  billingCurrency: string;
  code: string;
  name: string;
  projectType: ProjectType;
  defaultHourlyRate: number;
  startDate: string | null;
  endDate: string | null;
  status: ProjectStatus;
}

export interface ProjectAllocation {
  id: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  roleOnProject: string | null;
  overrideHourlyRate: number | null;
  effectiveHourlyRate: number;
  billingCurrency: string;
  allocationPercent: number;
  startDate: string | null;
  endDate: string | null;
  active: boolean;
}

export interface MyProjectAllocation {
  allocationId: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  clientName: string;
  projectType: ProjectType;
  projectStatus: ProjectStatus;
  roleOnProject: string | null;
  allocationPercent: number;
  startDate: string | null;
  endDate: string | null;
  active: boolean;
}

export interface TimesheetEntry {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  clientName: string;
  workDate: string;
  taskSummary: string;
  hours: number;
  billable: boolean;
  status: TimesheetStatus;
  reviewerName: string | null;
  reviewComment: string | null;
  reviewedAt: string | null;
}

export interface WeeklyTimesheetSummary {
  weekStart: string;
  weekEnd: string;
  totalHours: number;
  billableHours: number;
  nonBillableHours: number;
  billableRatioPercent: number;
  entries: TimesheetEntry[];
}

export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'VOID';

export interface InvoiceSummary {
  id: string;
  invoiceNumber: string;
  clientId: string;
  clientCode: string;
  clientName: string;
  periodStart: string;
  periodEnd: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  subtotal: number;
  taxRatePercent: number;
  taxAmount: number;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  status: InvoiceStatus;
}

export interface InvoiceLineItem {
  id: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  employeeId: string;
  employeeName: string;
  description: string;
  hours: number;
  hourlyRate: number;
  lineTotal: number;
}

export interface InvoicePayment {
  id: string;
  paymentDate: string;
  amount: number;
  paymentMethod: string;
  referenceNumber: string | null;
  notes: string | null;
}

export interface InvoiceDetail {
  summary: InvoiceSummary;
  clientContactName: string | null;
  clientContactEmail: string | null;
  clientBillingAddress: string | null;
  notes: string | null;
  lineItems: InvoiceLineItem[];
  payments: InvoicePayment[];
}

export interface BatchItemResult {
  clientId: string;
  clientName: string;
  status: 'CREATED' | 'SKIPPED' | 'FAILED';
  invoiceId: string | null;
  invoiceNumber: string | null;
  totalAmount: number | null;
  message: string;
}

export interface BillingAnalyticsOverview {
  from: string;
  to: string;
  totalInvoiced: number;
  totalCollected: number;
  totalOutstanding: number;
  orgBillableHours: number;
  orgNonBillableHours: number;
  orgUtilizationPercent: number;
  employeeUtilization: {
    employeeId: string;
    employeeCode: string;
    employeeName: string;
    departmentName: string;
    billableHours: number;
    nonBillableHours: number;
    totalHours: number;
    utilizationPercent: number;
  }[];
  departmentUtilization: {
    departmentName: string;
    billableHours: number;
    nonBillableHours: number;
    totalHours: number;
    billableRatioPercent: number;
  }[];
  invoiceAging: {
    bucket: string;
    invoiceCount: number;
    outstandingAmount: number;
  }[];
}

export type MarginHealthStatus = 'HEALTHY' | 'WATCH' | 'AT_RISK' | 'INTERNAL';

export interface ProjectProfitability {
  projectId: string;
  projectCode: string;
  projectName: string;
  clientId: string;
  clientName: string;
  projectType: string;
  billableHours: number;
  nonBillableHours: number;
  accruedRevenue: number;
  invoicedAmount: number;
  deliveryCost: number;
  grossProfit: number;
  grossMarginPercent: number;
  effectiveHourlyRate: number;
  healthStatus: MarginHealthStatus;
}

export interface ClientProfitability {
  clientId: string;
  clientCode: string;
  clientName: string;
  currency: string;
  projectCount: number;
  billableHours: number;
  accruedRevenue: number;
  invoicedAmount: number;
  deliveryCost: number;
  grossProfit: number;
  grossMarginPercent: number;
  healthStatus: MarginHealthStatus;
}

export interface ProfitabilityOverview {
  from: string;
  to: string;
  monthlyWorkHoursBasis: number;
  totalAccruedRevenue: number;
  totalInvoicedAmount: number;
  totalDeliveryCost: number;
  totalGrossProfit: number;
  blendedMarginPercent: number;
  missingSalaryStructureCount: number;
  projects: ProjectProfitability[];
  clients: ClientProfitability[];
}

export type PayslipStatus = 'GENERATED' | 'PAID';

export interface SalaryStructure {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  currency: string;
  baseSalary: number;
  housingAllowance: number;
  transportAllowance: number;
  otherAllowances: number;
  taxDeductionPercent: number;
  otherDeductions: number;
  effectiveFrom: string;
  active: boolean;
}

export interface Payslip {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  payYear: number;
  payMonth: number;
  currency: string;
  grossPay: number;
  taxDeduction: number;
  otherDeductions: number;
  totalDeductions: number;
  netPay: number;
  status: PayslipStatus;
  paidAt: string | null;
}

export interface PayslipBatchItemResult {
  employeeId: string;
  employeeName: string;
  status: 'CREATED' | 'SKIPPED' | 'FAILED';
  payslipId: string | null;
  netPay: number | null;
  message: string;
}

export type ResignationStatus =
  | 'PENDING_MANAGER'
  | 'PENDING_HR'
  | 'APPROVED'
  | 'REJECTED'
  | 'WITHDRAWN';

export interface ResignationRecord {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  workEmail: string;
  departmentName: string | null;
  designationTitle: string | null;
  reportingManagerId: string | null;
  reportingManagerName: string | null;
  requestedLastWorkingDate: string;
  finalLastWorkingDate: string | null;
  reason: string;
  status: ResignationStatus;
  managerReviewerName: string | null;
  managerComment: string | null;
  managerReviewedAt: string | null;
  hrReviewerName: string | null;
  hrComment: string | null;
  hrReviewedAt: string | null;
  createdAt: string;
}
