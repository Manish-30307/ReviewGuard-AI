import { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import AppLayout from "./components/AppLayout";
import AppErrorBoundary from "./components/AppErrorBoundary";
import ScrollToTop from "./components/ScrollToTop";
import CustomerLayout from "./layouts/CustomerLayout";

import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import Reviews from "./pages/Reviews";
import Login from "./pages/Login";
import Register from "./pages/Register";
import NotFound from "./pages/NotFound";
import CustomerProducts from "./pages/CustomerProducts";
import CustomerProductDetail from "./pages/CustomerProductDetail";
import MyReviews from "./pages/MyReviews";
import BusinessAIWorkbench from "./pages/BusinessAIWorkbench";
import OrganizationMembers from "./pages/OrganizationMembers";
import Profile from "./pages/Profile";
import ProductComparison from "./pages/ProductComparison";
import ReportExport from "./pages/ReportExport";

import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";

function LoadingScreen() {
  return (
    <main className="rg-app-loading" aria-live="polite" aria-busy="true">
      <div className="rg-app-loading-spinner" />
      <p>Loading ReviewGuard AI...</p>
    </main>
  );
}

function RequireAuth({ role, children }) {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (role && user.role !== role) {
    return <Navigate to={user.role === "business" ? "/" : "/customer"} replace />;
  }

  return children;
}

function AppRoutes() {
  const { user, organizations, setOrganizations, loading } = useAuth();
  const [selectedOrganization, setSelectedOrganization] = useState(null);

  useEffect(() => {
    if (user?.role !== "business") {
      setSelectedOrganization(null);
      return;
    }

    const savedId = Number(localStorage.getItem("reviewguard_org_id"));
    const savedOrganization = organizations.find((item) => item.id === savedId);

    setSelectedOrganization((current) => {
      if (current && organizations.some((item) => item.id === current.id)) {
        return organizations.find((item) => item.id === current.id);
      }
      return savedOrganization || organizations[0] || null;
    });
  }, [user, organizations]);

  useEffect(() => {
    if (selectedOrganization) {
      localStorage.setItem("reviewguard_org_id", String(selectedOrganization.id));
    } else {
      localStorage.removeItem("reviewguard_org_id");
    }
  }, [selectedOrganization]);

  if (loading) return <LoadingScreen />;

  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route
          path="/login"
          element={
            user
              ? <Navigate to={user.role === "business" ? "/" : "/customer"} replace />
              : <Login />
          }
        />
        <Route
          path="/register"
          element={
            user
              ? <Navigate to={user.role === "business" ? "/" : "/customer"} replace />
              : <Register />
          }
        />

        <Route
          path="/"
          element={
            <RequireAuth role="business">
              <AppLayout
                organizations={organizations}
                selectedOrganization={selectedOrganization}
                setSelectedOrganization={setSelectedOrganization}
                setOrganizations={setOrganizations}
              />
            </RequireAuth>
          }
        >
          <Route index element={<Dashboard organizationId={selectedOrganization?.id} />} />
          <Route path="products" element={<Products />} />
          <Route path="reviews" element={<Reviews />} />
          <Route path="ai-insights" element={<BusinessAIWorkbench />} />
          <Route path="comparison" element={<ProductComparison organizationId={selectedOrganization?.id} />} />
          <Route path="reports" element={<ReportExport organizationId={selectedOrganization?.id} />} />
          <Route path="team" element={<OrganizationMembers />} />
          <Route path="profile" element={<Profile />} />
        </Route>

        <Route
          path="/customer"
          element={
            <RequireAuth role="customer">
              <CustomerLayout />
            </RequireAuth>
          }
        >
          <Route index element={<CustomerProducts />} />
          <Route path="products/:productId" element={<CustomerProductDetail />} />
          <Route path="my-reviews" element={<MyReviews />} />
          <Route path="profile" element={<Profile />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppErrorBoundary>
          <AppRoutes />
        </AppErrorBoundary>
      </AuthProvider>
    </ThemeProvider>
  );
}
