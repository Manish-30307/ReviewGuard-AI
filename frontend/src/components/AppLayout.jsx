
import { useState } from "react";
import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  LayoutDashboard,
  Package,
  MessageSquareText,
  ShieldCheck,
  Plus,
  Building2,
  BrainCircuit,
  Users,
  ArrowLeftRight,
  FileDown,
  CircleUserRound,
  Menu,
  X,
  LogOut,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";

import { AnimatePresence, motion } from "framer-motion";

import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import ThemeToggle from "./ThemeToggle";

const navigation = [
  {
    section: "OVERVIEW",
    items: [
      {
        name: "Dashboard",
        path: "/",
        icon: LayoutDashboard,
        end: true,
      },
    ],
  },
  {
    section: "MANAGEMENT",
    items: [
      {
        name: "Products",
        path: "/products",
        icon: Package,
      },
      {
        name: "Reviews",
        path: "/reviews",
        icon: MessageSquareText,
      },
    ],
  },
  {
    section: "INTELLIGENCE",
    items: [
      {
        name: "AI Insights",
        path: "/ai-insights",
        icon: BrainCircuit,
        badge: "AI",
      },
      {
        name: "Compare Products",
        path: "/comparison",
        icon: ArrowLeftRight,
      },
      {
        name: "Reports",
        path: "/reports",
        icon: FileDown,
      },
    ],
  },
  {
    section: "WORKSPACE",
    items: [
      {
        name: "Team Members",
        path: "/team",
        icon: Users,
      },
      {
        name: "My Profile",
        path: "/profile",
        icon: CircleUserRound,
      },
    ],
  },
];

function getPageInfo(pathname) {
  if (pathname === "/") {
    return {
      title: "Dashboard",
      description: "Your business intelligence at a glance.",
    };
  }

  const pages = {
    "/products": {
      title: "Products",
      description: "Manage and monitor your product catalogue.",
    },
    "/reviews": {
      title: "Reviews",
      description: "Monitor customer feedback and review activity.",
    },
    "/ai-insights": {
      title: "AI Insights",
      description: "Understand your customers with AI-powered intelligence.",
    },
    "/comparison": {
      title: "Product Comparison",
      description: "Compare products using customer review intelligence.",
    },
    "/reports": {
      title: "Reports & Exports",
      description: "Generate and export business intelligence reports.",
    },
    "/team": {
      title: "Team Members",
      description: "Manage your organization and team members.",
    },
    "/profile": {
      title: "My Profile",
      description: "Manage your account information and preferences.",
    },
  };

  return pages[pathname] || {
    title: "ReviewGuard AI",
    description: "Product Review Intelligence Platform.",
  };
}

function getInitials(name) {
  if (!name) return "U";

  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export default function AppLayout({
  organizations,
  selectedOrganization,
  setSelectedOrganization,
  setOrganizations,
}) {
  const { user, logout } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenu, setMobileMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [showOrganizationForm, setShowOrganizationForm] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const [organizationName, setOrganizationName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const pageInfo = getPageInfo(location.pathname);

  async function createOrganization(event) {
    event.preventDefault();

    if (organizationName.trim().length < 2) {
      setError("Organization name must contain at least 2 characters.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      const response = await api.post("/organizations", {
        name: organizationName.trim(),
      });

      const newOrganization = response.data;

      setOrganizations((previous) => [
        newOrganization,
        ...previous,
      ]);

      setSelectedOrganization(newOrganization);

      setOrganizationName("");
      setShowOrganizationForm(false);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to create organization."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setShowProfileMenu(false);
    await logout();
    navigate("/login", { replace: true });
  }

  function handleOrganizationChange(event) {
    const id = Number(event.target.value);

    const organization = organizations.find(
      (item) => item.id === id
    );

    setSelectedOrganization(organization || null);
  }

  function openOrganizationForm() {
    setError("");
    setOrganizationName("");
    setShowOrganizationForm(true);
  }

  function closeMobileMenu() {
    setMobileMenu(false);
  }

  function renderNavigation(isMobile = false) {
    return navigation.map((group) => (
      <div key={group.section} className="sidebar-section">
        <p
          className={`sidebar-section-title ${
            collapsed && !isMobile ? "sidebar-section-hidden" : ""
          }`}
        >
          {group.section}
        </p>

        <div className="sidebar-links">
          {group.items.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                onClick={isMobile ? closeMobileMenu : undefined}
                title={collapsed && !isMobile ? item.name : undefined}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "sidebar-link-active" : ""}`
                }
              >
                <Icon size={19} strokeWidth={1.9} />

                {(!collapsed || isMobile) && (
                  <>
                    <span className="sidebar-link-label">
                      {item.name}
                    </span>

                    {item.badge && (
                      <span className="sidebar-ai-badge">
                        {item.badge}
                      </span>
                    )}
                  </>
                )}

                {collapsed && !isMobile && (
                  <span className="sidebar-tooltip">
                    {item.name}
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>
      </div>
    ));
  }

  const sidebarContent = (isMobile = false) => (
    <>
      <div className="sidebar-brand">
        <div className="brand-mark">
          <ShieldCheck size={25} strokeWidth={2.2} />
        </div>

        {(!collapsed || isMobile) && (
          <div className="brand-details">
            <h1>ReviewGuard</h1>
            <p>AI INTELLIGENCE</p>
          </div>
        )}

        {isMobile && (
          <button
            className="sidebar-close-button"
            onClick={closeMobileMenu}
            aria-label="Close navigation"
          >
            <X size={21} />
          </button>
        )}
      </div>

      <div className="sidebar-navigation">
        {renderNavigation(isMobile)}
      </div>

      <div className="sidebar-bottom">
        <div
          className={`sidebar-workspace ${
            collapsed && !isMobile ? "sidebar-workspace-collapsed" : ""
          }`}
        >
          <Building2 size={18} />

          {(!collapsed || isMobile) && (
            <div className="sidebar-workspace-details">
              <span>ACTIVE WORKSPACE</span>
              <strong title={selectedOrganization?.name}>
                {selectedOrganization?.name || "No organization"}
              </strong>
            </div>
          )}
        </div>

        <button
          onClick={openOrganizationForm}
          className="sidebar-add-workspace"
          title="Add organization"
        >
          <Plus size={18} />

          {(!collapsed || isMobile) && (
            <span>Add organization</span>
          )}
        </button>

        {!isMobile && (
          <button
            className="sidebar-collapse-button"
            onClick={() => setCollapsed((current) => !current)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen size={17} />
            ) : (
              <PanelLeftClose size={17} />
            )}

            {!collapsed && <span>Collapse sidebar</span>}
          </button>
        )}
      </div>
    </>
  );

  return (
    <div
      className={`app-shell ${
        collapsed ? "app-shell-collapsed" : ""
      }`}
    >
      {/* Desktop sidebar */}

      <aside className="app-sidebar desktop-sidebar">
        {sidebarContent(false)}
      </aside>

      {/* Mobile sidebar */}

      <AnimatePresence>
        {mobileMenu && (
          <>
            <motion.div
              className="mobile-sidebar-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeMobileMenu}
            />

            <motion.aside
              className="app-sidebar mobile-sidebar"
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
            >
              {sidebarContent(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main application */}

      <div className="app-main">
        {/* Header */}

        <header className="app-header">
          <div className="header-left">
            <button
              className="header-icon-button mobile-menu-button"
              onClick={() => setMobileMenu(true)}
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </button>

            <div className="header-page-info">
              <h2>{pageInfo.title}</h2>
              <p>{pageInfo.description}</p>
            </div>
          </div>

          <div className="header-actions">
            {/* Workspace selector */}

            <div className="header-workspace">
              <Building2 size={17} />

              <select
                aria-label="Select workspace"
                value={selectedOrganization?.id || ""}
                onChange={handleOrganizationChange}
              >
                <option value="" disabled>
                  Select organization
                </option>

                {organizations.map((organization) => (
                  <option
                    key={organization.id}
                    value={organization.id}
                  >
                    {organization.name}
                  </option>
                ))}
              </select>

              <ChevronDown size={15} />
            </div>

            {/* Theme */}

            <ThemeToggle compact />

            {/* Profile */}

            <div className="header-profile-wrapper">
              <button
                className="header-profile"
                onClick={() => setShowProfileMenu((current) => !current)}
                aria-expanded={showProfileMenu}
              >
                <div className="profile-avatar">
                  {getInitials(user?.full_name)}
                </div>

                <div className="header-profile-details">
                  <strong>{user?.full_name || "User"}</strong>
                  <span>Business account</span>
                </div>

                <ChevronDown size={15} />
              </button>

              <AnimatePresence>
                {showProfileMenu && (
                  <motion.div
                    className="profile-dropdown"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.15 }}
                  >
                    <div className="profile-dropdown-heading">
                      <strong>{user?.full_name}</strong>
                      <span>{user?.email}</span>
                    </div>

                    <button
                      onClick={() => {
                        setShowProfileMenu(false);
                        navigate("/profile");
                      }}
                    >
                      <CircleUserRound size={17} />
                      My profile
                    </button>

                    <button
                      className="profile-logout"
                      onClick={handleLogout}
                    >
                      <LogOut size={17} />
                      Sign out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Page content */}

        <main className="app-content">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.2 }}
            >
              <Outlet context={{ selectedOrganization }} />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Organization creation modal */}

      <AnimatePresence>
        {showOrganizationForm && (
          <motion.div
            className="app-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setShowOrganizationForm(false);
              }
            }}
          >
            <motion.div
              className="app-modal"
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 15, scale: 0.97 }}
            >
              <div className="app-modal-heading">
                <div className="app-modal-icon">
                  <Building2 size={22} />
                </div>

                <button
                  className="header-icon-button"
                  onClick={() => setShowOrganizationForm(false)}
                  aria-label="Close modal"
                >
                  <X size={19} />
                </button>
              </div>

              <h3>Create organization</h3>

              <p className="app-modal-description">
                Set up a new workspace to manage products and customer reviews.
              </p>

              <form onSubmit={createOrganization}>
                <label className="app-modal-label">
                  Organization name

                  <input
                    className="app-input"
                    value={organizationName}
                    onChange={(event) =>
                      setOrganizationName(event.target.value)
                    }
                    placeholder="Enter organization name"
                    required
                    minLength={2}
                    maxLength={200}
                    autoFocus
                  />
                </label>

                {error && (
                  <p className="app-modal-error" role="alert">
                    {error}
                  </p>
                )}

                <div className="app-modal-actions">
                  <button
                    type="button"
                    className="app-button-secondary"
                    onClick={() => setShowOrganizationForm(false)}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="app-button-primary"
                    disabled={saving}
                  >
                    {saving ? "Creating..." : "Create workspace"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
