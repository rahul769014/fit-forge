import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from '../components/common/ProtectedRoute.jsx';
import HomePage from '../pages/Home/HomePage.jsx';
import AboutPage from '../pages/About/AboutPage.jsx';
import MembershipPlansPage from '../pages/Membership/MembershipPlansPage.jsx';
import CheckoutPage from '../pages/Membership/CheckoutPage.jsx';
import ContactPage from '../pages/Contact/ContactPage.jsx';
import RegisterPage from '../pages/Auth/RegisterPage.jsx';
import VerifyEmailPage from '../pages/Auth/VerifyEmailPage.jsx';
import LoginPage from '../pages/Auth/LoginPage.jsx';
import ForgotPasswordPage from '../pages/Auth/ForgotPasswordPage.jsx';
import ResetPasswordPage from '../pages/Auth/ResetPasswordPage.jsx';
import MemberDashboardPage from '../pages/Dashboard/MemberDashboardPage.jsx';
import MyMembershipPage from '../pages/Dashboard/MyMembershipPage.jsx';
import MemberPlansPage from '../pages/Dashboard/MemberPlansPage.jsx';
import PaymentHistoryPage from '../pages/Dashboard/PaymentHistoryPage.jsx';
import ProfileSettingsPage from '../pages/Dashboard/ProfileSettingsPage.jsx';
import StaffVerificationPage from '../pages/Staff/StaffVerificationPage.jsx';

export default function AppRouter() {
  return (
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <Routes>
        {/* Public Pages */}
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/membership" element={<MembershipPlansPage />} />
        <Route path="/plans" element={<MembershipPlansPage />} />
        <Route path="/contact" element={<ContactPage />} />

        {/* Authentication */}
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/signup" element={<Navigate to="/register" replace />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Protected Member Portal & Checkout */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={['member']}>
              <MemberDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/membership"
          element={
            <ProtectedRoute allowedRoles={['member']}>
              <MyMembershipPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/plans"
          element={
            <ProtectedRoute allowedRoles={['member']}>
              <MemberPlansPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/member/plans"
          element={
            <ProtectedRoute allowedRoles={['member']}>
              <Navigate to="/dashboard/plans" replace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/payments"
          element={
            <ProtectedRoute allowedRoles={['member']}>
              <PaymentHistoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/profile"
          element={
            <ProtectedRoute allowedRoles={['member']}>
              <ProfileSettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/checkout"
          element={
            <ProtectedRoute allowedRoles={['member']}>
              <CheckoutPage />
            </ProtectedRoute>
          }
        />

        {/* Protected Staff Verification */}
        <Route
          path="/staff/verify"
          element={
            <ProtectedRoute allowedRoles={['staff']}>
              <StaffVerificationPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
