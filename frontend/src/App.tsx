import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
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
import { OrgTreePage } from './pages/OrgTreePage';
import { PayrollPage } from './pages/PayrollPage';
import { ProjectsPage } from './pages/ProjectsPage';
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

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedShell />}>
            <Route index element={<DashboardPage />} />
            <Route path="/attendance-leave" element={<AttendanceLeavePage />} />
            <Route path="/approvals" element={<ApprovalsPage />} />
            <Route path="/timesheets" element={<TimesheetsPage />} />
            <Route path="/timesheet-approvals" element={<TimesheetApprovalsPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/invoices/:id" element={<InvoiceDetailPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/payroll" element={<PayrollPage />} />
            <Route path="/departments" element={<DepartmentsPage />} />
            <Route path="/employees" element={<EmployeesPage />} />
            <Route path="/employees/:id" element={<EmployeeProfilePage />} />
            <Route path="/org-tree" element={<OrgTreePage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </ToastProvider>
  );
}
