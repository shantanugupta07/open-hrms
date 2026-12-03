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
  departmentName: string | null;
  designationTitle: string | null;
  employmentStatus: EmploymentStatus;
  directReports: OrgTreeNode[];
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
