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
