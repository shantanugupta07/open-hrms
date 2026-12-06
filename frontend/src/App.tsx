import { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import type { RoleName } from './lib/types';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { AttendanceLeavePage } from './pages/AttendanceLeavePage';
import { DashboardPage } from './pages/DashboardPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { EmployeeProfilePage } from './pages/EmployeeProfilePage';
import { EmployeesPage } from './pages/EmployeesPage';
import { InvoiceDetailPage } from './pages/InvoiceDetailPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { LoginPage } from './pages/LoginPage';
import { MyProjectsPage } from './pages/MyProjectsPage';
import { OrgTreePage } from './pages/OrgTreePage';
import { PayrollPage } from './pages/PayrollPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ResignationApprovalsPage } from './pages/ResignationApprovalsPage';
import { ResignationPage } from './pages/ResignationPage';
import { SettingsPage } from './pages/SettingsPage';
import { TimesheetApprovalsPage } from './pages/TimesheetApprovalsPage';
import { TimesheetsPage } from './pages/TimesheetsPage';
import { UsersPage } from './pages/UsersPage';

function ProtectedShell() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Loading workspace…
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Layout />;
}

function RoleGuard({ roles, children }: { roles: RoleName[]; children: ReactNode }) {
  const { hasAnyRole } = useAuth();
  if (!hasAnyRole(...roles)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedShell />}>
            {/* All Authenticated Employees */}
            <Route index element={<DashboardPage />} />
            <Route path="/attendance-leave" element={<AttendanceLeavePage />} />
            <Route path="/timesheets" element={<TimesheetsPage />} />
            <Route path="/payroll" element={<PayrollPage />} />
            <Route path="/my-projects" element={<MyProjectsPage />} />
            <Route path="/resignation" element={<ResignationPage />} />
            <Route path="/settings" element={<SettingsPage />} />

            {/* Manager / HR / Finance / Admin Routes */}
            <Route
              path="/approvals"
              element={<RoleGuard roles={['ADMIN', 'HR', 'MANAGER']}><ApprovalsPage /></RoleGuard>}
            />
            <Route
              path="/resignation-approvals"
              element={<RoleGuard roles={['ADMIN', 'HR', 'MANAGER']}><ResignationApprovalsPage /></RoleGuard>}
            />
            <Route
              path="/timesheet-approvals"
              element={<RoleGuard roles={['ADMIN', 'MANAGER', 'FINANCE']}><TimesheetApprovalsPage /></RoleGuard>}
            />
            <Route
              path="/projects"
              element={<RoleGuard roles={['ADMIN', 'MANAGER', 'FINANCE', 'HR']}><ProjectsPage /></RoleGuard>}
            />
            <Route
              path="/invoices"
              element={<RoleGuard roles={['ADMIN', 'FINANCE', 'MANAGER']}><InvoicesPage /></RoleGuard>}
            />
            <Route
              path="/invoices/:id"
              element={<RoleGuard roles={['ADMIN', 'FINANCE', 'MANAGER']}><InvoiceDetailPage /></RoleGuard>}
            />
            <Route
              path="/analytics"
              element={<RoleGuard roles={['ADMIN', 'FINANCE', 'MANAGER']}><AnalyticsPage /></RoleGuard>}
            />
            <Route
              path="/departments"
              element={<RoleGuard roles={['ADMIN', 'HR', 'MANAGER', 'FINANCE']}><DepartmentsPage /></RoleGuard>}
            />
            <Route
              path="/employees"
              element={<RoleGuard roles={['ADMIN', 'HR', 'MANAGER', 'FINANCE']}><EmployeesPage /></RoleGuard>}
            />
            <Route
              path="/employees/:id"
              element={<RoleGuard roles={['ADMIN', 'HR', 'MANAGER', 'FINANCE']}><EmployeeProfilePage /></RoleGuard>}
            />
            <Route
              path="/org-tree"
              element={<RoleGuard roles={['ADMIN', 'HR', 'MANAGER', 'FINANCE']}><OrgTreePage /></RoleGuard>}
            />
            <Route
              path="/users"
              element={<RoleGuard roles={['ADMIN']}><UsersPage /></RoleGuard>}
            />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
