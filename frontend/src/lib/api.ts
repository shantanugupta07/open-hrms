import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type {
  AttendanceLog,
  AuthResponse,
  BatchItemResult,
  BillingAnalyticsOverview,
  Client,
  Department,
  DepartmentTreeNode,
  Designation,
  Employee,
  EmploymentStatus,
  EmploymentType,
  Holiday,
  InvoiceDetail,
  InvoiceStatus,
  InvoiceSummary,
  JobChangeRecord,
  JobChangeType,
  LeaveBalance,
  LeaveRequest,
  LeaveType,
  MyProjectAllocation,
  OrgTreeNode,
  Payslip,
  PayslipBatchItemResult,
  ProfitabilityOverview,
  Project,
  ProjectAllocation,
  ProjectStatus,
  ProjectType,
  ResignationRecord,
  RoleName,
  SalaryStructure,
  SystemInfo,
  TimesheetEntry,
  TimesheetStatus,
  User,
  WeeklyTimesheetSummary,
} from './types';

export const API_ORIGIN = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8090';

const ACCESS_TOKEN_KEY = 'openorg_access_token';
const REFRESH_TOKEN_KEY = 'openorg_refresh_token';

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens(accessToken: string, refreshToken: string): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export const api = axios.create({
  baseURL: `${API_ORIGIN}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !original.url?.includes('/auth/login') &&
      !original.url?.includes('/auth/refresh')
    ) {
      original._retry = true;
      const refreshToken = getRefreshToken();
      if (refreshToken) {
        if (!refreshPromise) {
          refreshPromise = axios
            .post<AuthResponse>(`${API_ORIGIN}/api/v1/auth/refresh`, { refreshToken })
            .then((res) => {
              setTokens(res.data.accessToken, res.data.refreshToken);
              return res.data.accessToken;
            })
            .catch(() => {
              clearTokens();
              return null;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const newAccess = await refreshPromise;
        if (newAccess) {
          original.headers.Authorization = `Bearer ${newAccess}`;
          return api(original);
        }
      }
    }
    return Promise.reject(error);
  },
);

export function extractErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { detail?: string; title?: string; errors?: Record<string, string> } | undefined;
    if (data?.errors) {
      return Object.entries(data.errors)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ');
    }
    return data?.detail || data?.title || err.message;
  }
  return err instanceof Error ? err.message : 'Unexpected error';
}

// System
export const fetchSystemInfo = () => api.get<SystemInfo>('/system/info').then((r) => r.data);

// Auth
export const loginRequest = (email: string, password: string) =>
  api.post<AuthResponse>('/auth/login', { email, password }).then((r) => r.data);

export const fetchMe = () => api.get<User>('/auth/me').then((r) => r.data);

export const updateMe = (fullName: string) =>
  api.put<User>('/auth/me', { fullName }).then((r) => r.data);

export const changePassword = (currentPassword: string, newPassword: string) =>
  api.post('/auth/change-password', { currentPassword, newPassword }).then(() => undefined);

export const uploadMyAvatar = (file: File) => {
  const form = new FormData();
  form.append('file', file);
  return api
    .post<User>('/auth/me/avatar', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((r) => r.data);
};

export const deleteMyAvatar = () => api.delete<User>('/auth/me/avatar').then((r) => r.data);

export const fetchMyEmployeeProfile = () =>
  api.get<Employee>('/employees/me').then((r) => r.data);

export const updateMyEmployeePhone = (phone: string) =>
  api.patch<Employee>('/employees/me/phone', { phone }).then((r) => r.data);

export const logoutRequest = (refreshToken: string | null) =>
  api.post('/auth/logout', refreshToken ? { refreshToken } : {}).catch(() => undefined);

// Users
export const fetchUsers = () => api.get<User[]>('/users').then((r) => r.data);
export const createUser = (payload: {
  email: string;
  password: string;
  fullName: string;
  roles: RoleName[];
}) => api.post<User>('/users', payload).then((r) => r.data);
export const updateUserStatus = (id: string, active: boolean) =>
  api.patch<User>(`/users/${id}/status`, null, { params: { active } }).then((r) => r.data);

export const updateUserRoles = (id: string, roles: RoleName[]) =>
  api.put<User>(`/users/${id}/roles`, { roles }).then((r) => r.data);

export const adminResetUserPassword = (id: string, newPassword: string) =>
  api.post(`/users/${id}/reset-password`, { newPassword }).then(() => undefined);

// Departments & Designations
export const fetchDepartments = () => api.get<Department[]>('/departments').then((r) => r.data);
export const fetchDepartmentTree = () =>
  api.get<DepartmentTreeNode[]>('/departments/tree').then((r) => r.data);
export const createDepartment = (payload: {
  code: string;
  name: string;
  costCenter?: string;
  parentDepartmentId?: string | null;
}) => api.post<Department>('/departments', payload).then((r) => r.data);
export const updateDepartment = (
  id: string,
  payload: {
    code: string;
    name: string;
    costCenter?: string;
    parentDepartmentId?: string | null;
    active?: boolean;
  },
) => api.put<Department>(`/departments/${id}`, payload).then((r) => r.data);

export const fetchDesignations = (departmentId?: string) =>
  api
    .get<Designation[]>('/designations', { params: departmentId ? { departmentId } : {} })
    .then((r) => r.data);
export const createDesignation = (payload: {
  title: string;
  level?: string;
  departmentId?: string | null;
}) => api.post<Designation>('/designations', payload).then((r) => r.data);

// Employees
export const fetchEmployees = (params?: {
  q?: string;
  departmentId?: string;
  status?: EmploymentStatus | '';
}) => {
  const cleanParams: Record<string, string> = {};
  if (params?.q) cleanParams.q = params.q;
  if (params?.departmentId) cleanParams.departmentId = params.departmentId;
  if (params?.status) cleanParams.status = params.status;
  return api.get<Employee[]>('/employees', { params: cleanParams }).then((r) => r.data);
};

export const fetchEmployee = (id: string) =>
  api.get<Employee>(`/employees/${id}`).then((r) => r.data);

export const fetchOrgTree = () => api.get<OrgTreeNode[]>('/employees/org-tree').then((r) => r.data);

export const createEmployee = (payload: {
  employeeCode: string;
  firstName: string;
  lastName: string;
  workEmail: string;
  phone?: string;
  departmentId?: string | null;
  designationId?: string | null;
  reportingManagerId?: string | null;
  employmentType: EmploymentType;
  joinDate: string;
  createUserAccount?: boolean;
  initialPassword?: string;
  userRoles?: RoleName[];
  sendWelcomeEmail?: boolean;
}) => api.post<Employee>('/employees', payload).then((r) => r.data);

export const updateEmployee = (
  id: string,
  payload: {
    firstName: string;
    lastName: string;
    phone?: string;
    departmentId?: string | null;
    designationId?: string | null;
    reportingManagerId?: string | null;
    employmentType: EmploymentType;
    employmentStatus: EmploymentStatus;
    joinDate: string;
    exitDate?: string | null;
  },
) => api.put<Employee>(`/employees/${id}`, payload).then((r) => r.data);

export const assignEmployeeManager = (id: string, reportingManagerId: string | null) =>
  api.patch<Employee>(`/employees/${id}/manager`, { reportingManagerId }).then((r) => r.data);

export const recordEmployeeJobChange = (
  id: string,
  payload: {
    changeType: JobChangeType;
    newDesignationId?: string | null;
    newDepartmentId?: string | null;
    newReportingManagerId?: string | null;
    newBaseSalary?: number | null;
    effectiveDate: string;
    reason?: string;
  },
) => api.post<JobChangeRecord>(`/employees/${id}/job-changes`, payload).then((r) => r.data);

export const fetchEmployeeJobChanges = (id: string) =>
  api.get<JobChangeRecord[]>(`/employees/${id}/job-changes`).then((r) => r.data);

export const fetchMyJobChanges = () =>
  api.get<JobChangeRecord[]>('/employees/me/job-changes').then((r) => r.data);

// Holidays & Leave
export const fetchHolidays = (year?: number) =>
  api.get<Holiday[]>('/holidays', { params: year ? { year } : {} }).then((r) => r.data);

export const fetchLeaveTypes = () => api.get<LeaveType[]>('/leaves/types').then((r) => r.data);

export const fetchMyLeaveBalances = (year?: number) =>
  api.get<LeaveBalance[]>('/leaves/balances/my', { params: year ? { year } : {} }).then((r) => r.data);

export const fetchMyLeaves = () => api.get<LeaveRequest[]>('/leaves/my').then((r) => r.data);

export const applyLeave = (payload: {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  reason?: string;
}) => api.post<LeaveRequest>('/leaves', payload).then((r) => r.data);

export const cancelLeave = (id: string) =>
  api.post<LeaveRequest>(`/leaves/${id}/cancel`).then((r) => r.data);

export const fetchTeamLeaves = () => api.get<LeaveRequest[]>('/leaves/team').then((r) => r.data);

export const approveLeave = (id: string, comment?: string) =>
  api.post<LeaveRequest>(`/leaves/${id}/approve`, { comment }).then((r) => r.data);

export const rejectLeave = (id: string, comment?: string) =>
  api.post<LeaveRequest>(`/leaves/${id}/reject`, { comment }).then((r) => r.data);

// Attendance
export const checkIn = (notes?: string) =>
  api.post<AttendanceLog>('/attendance/check-in', notes ? { notes } : {}).then((r) => r.data);

export const checkOut = (notes?: string) =>
  api.post<AttendanceLog>('/attendance/check-out', notes ? { notes } : {}).then((r) => r.data);

export const fetchMyAttendance = () =>
  api.get<AttendanceLog[]>('/attendance/my').then((r) => r.data);

export const fetchTeamAttendance = () =>
  api.get<AttendanceLog[]>('/attendance/team').then((r) => r.data);

export const regularizeAttendance = (payload: {
  employeeId: string;
  workDate: string;
  checkInAt: string;
  checkOutAt: string;
  notes?: string;
}) => api.post<AttendanceLog>('/attendance/regularize', payload).then((r) => r.data);

// Clients, Projects & Allocations
export const fetchClients = () => api.get<Client[]>('/clients').then((r) => r.data);
export const createClient = (payload: {
  code: string;
  name: string;
  contactName?: string;
  contactEmail?: string;
  billingCurrency?: string;
  billingAddress?: string;
}) => api.post<Client>('/clients', payload).then((r) => r.data);

export const fetchProjects = () => api.get<Project[]>('/projects').then((r) => r.data);
export const fetchMyProjects = () => api.get<Project[]>('/projects/my').then((r) => r.data);
export const fetchMyProjectAllocations = () =>
  api.get<MyProjectAllocation[]>('/projects/my-allocations').then((r) => r.data);
export const createProject = (payload: {
  clientId: string;
  code: string;
  name: string;
  projectType: ProjectType;
  defaultHourlyRate: number;
  startDate?: string;
  endDate?: string;
  status?: ProjectStatus;
}) => api.post<Project>('/projects', payload).then((r) => r.data);

export const fetchProjectAllocations = (projectId: string) =>
  api.get<ProjectAllocation[]>(`/projects/${projectId}/allocations`).then((r) => r.data);

export const assignProjectEmployee = (
  projectId: string,
  payload: {
    employeeId: string;
    roleOnProject?: string;
    overrideHourlyRate?: number | null;
    allocationPercent?: number;
  },
) => api.post<ProjectAllocation>(`/projects/${projectId}/allocations`, payload).then((r) => r.data);

// Timesheets
export const fetchMyWeeklyTimesheet = (weekStart?: string) =>
  api
    .get<WeeklyTimesheetSummary>('/timesheets/my', { params: weekStart ? { weekStart } : {} })
    .then((r) => r.data);

export const createTimesheetEntry = (payload: {
  projectId: string;
  workDate: string;
  taskSummary: string;
  hours: number;
  billable: boolean;
}) => api.post<TimesheetEntry>('/timesheets', payload).then((r) => r.data);

export const deleteTimesheetEntry = (id: string) =>
  api.delete(`/timesheets/${id}`).then(() => undefined);

export const submitTimesheetWeek = (weekStart?: string) =>
  api
    .post<TimesheetEntry[]>('/timesheets/submit-week', null, {
      params: weekStart ? { weekStart } : {},
    })
    .then((r) => r.data);

export const fetchTeamTimesheets = (status?: TimesheetStatus | '') =>
  api
    .get<TimesheetEntry[]>('/timesheets/team', { params: status ? { status } : {} })
    .then((r) => r.data);

export const approveTimesheet = (id: string, comment?: string) =>
  api.post<TimesheetEntry>(`/timesheets/${id}/approve`, { comment }).then((r) => r.data);

export const rejectTimesheet = (id: string, comment?: string) =>
  api.post<TimesheetEntry>(`/timesheets/${id}/reject`, { comment }).then((r) => r.data);

// Billing, Invoices & Analytics
export const fetchInvoices = (status?: InvoiceStatus | '') =>
  api.get<InvoiceSummary[]>('/invoices', { params: status ? { status } : {} }).then((r) => r.data);

export const fetchInvoiceDetail = (id: string) =>
  api.get<InvoiceDetail>(`/invoices/${id}`).then((r) => r.data);

export const generateInvoice = (payload: {
  clientId: string;
  periodStart: string;
  periodEnd: string;
  taxRatePercent?: number;
  dueDays?: number;
  notes?: string;
}) => api.post<InvoiceDetail>('/invoices/generate', payload).then((r) => r.data);

export const generateBatchInvoices = (payload: {
  periodStart: string;
  periodEnd: string;
  taxRatePercent?: number;
  dueDays?: number;
}) => api.post<BatchItemResult[]>('/invoices/generate-batch', payload).then((r) => r.data);

export const markInvoiceSent = (id: string) =>
  api.post<InvoiceSummary>(`/invoices/${id}/send`).then((r) => r.data);

export const recordInvoicePayment = (
  id: string,
  payload: {
    paymentDate: string;
    amount: number;
    paymentMethod?: string;
    referenceNumber?: string;
    notes?: string;
  },
) => api.post<InvoiceDetail>(`/invoices/${id}/payments`, payload).then((r) => r.data);

export const fetchBillingAnalytics = (from?: string, to?: string) =>
  api
    .get<BillingAnalyticsOverview>('/analytics/overview', {
      params: { ...(from ? { from } : {}), ...(to ? { to } : {}) },
    })
    .then((r) => r.data);

export const fetchProfitabilityAnalytics = (from?: string, to?: string) =>
  api
    .get<ProfitabilityOverview>('/analytics/profitability', {
      params: { ...(from ? { from } : {}), ...(to ? { to } : {}) },
    })
    .then((r) => r.data);

// Payroll (v2)
export const fetchSalaryStructures = () =>
  api.get<SalaryStructure[]>('/payroll/structures').then((r) => r.data);

export const upsertSalaryStructure = (
  employeeId: string,
  payload: {
    currency?: string;
    baseSalary: number;
    housingAllowance?: number;
    transportAllowance?: number;
    otherAllowances?: number;
    taxDeductionPercent?: number;
    otherDeductions?: number;
    effectiveFrom: string;
  },
) => api.put<SalaryStructure>(`/payroll/structures/${employeeId}`, payload).then((r) => r.data);

export const runMonthlyPayrollBatch = (year: number, month: number) =>
  api
    .post<PayslipBatchItemResult[]>('/payroll/run-batch', null, { params: { year, month } })
    .then((r) => r.data);

export const fetchAllPayslips = () => api.get<Payslip[]>('/payroll/payslips').then((r) => r.data);
export const fetchMyPayslips = () => api.get<Payslip[]>('/payroll/payslips/my').then((r) => r.data);
export const markPayslipPaid = (id: string) =>
  api.post<Payslip>(`/payroll/payslips/${id}/mark-paid`).then((r) => r.data);

export const fetchPayslipHtml = (id: string) =>
  api.get<string>(`/payroll/payslips/${id}/html`, { responseType: 'text' }).then((r) => r.data);

// Resignation & 2-Stage Offboarding
export const submitResignation = (payload: { requestedLastWorkingDate: string; reason: string }) =>
  api.post<ResignationRecord>('/resignations', payload).then((r) => r.data);

export const fetchMyResignations = () =>
  api.get<ResignationRecord[]>('/resignations/my').then((r) => r.data);

export const withdrawResignation = (id: string) =>
  api.post<ResignationRecord>(`/resignations/${id}/withdraw`).then((r) => r.data);

export const fetchResignationQueue = () =>
  api.get<ResignationRecord[]>('/resignations/queue').then((r) => r.data);

export const managerApproveResignation = (id: string, comment?: string) =>
  api.post<ResignationRecord>(`/resignations/${id}/manager-approve`, { comment }).then((r) => r.data);

export const managerRejectResignation = (id: string, comment?: string) =>
  api.post<ResignationRecord>(`/resignations/${id}/manager-reject`, { comment }).then((r) => r.data);

export const hrApproveResignation = (
  id: string,
  payload?: { finalLastWorkingDate?: string; comment?: string },
) => api.post<ResignationRecord>(`/resignations/${id}/hr-approve`, payload ?? {}).then((r) => r.data);

export const hrRejectResignation = (id: string, comment?: string) =>
  api.post<ResignationRecord>(`/resignations/${id}/hr-reject`, { comment }).then((r) => r.data);
