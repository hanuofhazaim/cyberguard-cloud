import { jsPDF } from "jspdf";
import { db } from "./firebase";
import {
  doc,
  setDoc,
  serverTimestamp
} from "firebase/firestore";
import React, { useEffect, useMemo, useState } from "react";
import {
  Shield, LayoutDashboard, AlertTriangle, Activity, Users, Settings,
  Search, Bell, LogOut, Menu, X, Plus, Trash2, CheckCircle2,
  Clock3, Server, Globe, Lock, Eye, TrendingUp, ShieldAlert,
  ChevronRight, MoreHorizontal, Filter, Download, UserCircle,
  Zap, Database, Wifi, RefreshCw
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, CartesianGrid, XAxis, YAxis,
  Tooltip, BarChart, Bar
} from "recharts";

const trafficData = [
  { day: "Mon", threats: 18, blocked: 14 },
  { day: "Tue", threats: 25, blocked: 21 },
  { day: "Wed", threats: 17, blocked: 15 },
  { day: "Thu", threats: 32, blocked: 27 },
  { day: "Fri", threats: 23, blocked: 20 },
  { day: "Sat", threats: 38, blocked: 34 },
  { day: "Sun", threats: 28, blocked: 25 }
];



const API_BASE = "https://cyberguard-api-np3e.onrender.com";
async function apiRequest(path, options = {}) {
  const token = localStorage.getItem("cg_token");
  const headers = { ...(options.headers || {}) };

  if (options.body) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status})`);
  }

  return data;
}

const titleCase = value =>
  String(value || "").replace(/_/g, " ").replace(/\b\w/g, char => char.toUpperCase());

function normalizeReport(report) {
  return {
    ...report,
    asset: report.source || report.category || "Unspecified",
    severity: titleCase(report.severity),
    status: report.status === "in_progress"
      ? "Investigating"
      : titleCase(report.status),
    date: String(report.created_at || "").slice(0, 10) || "—"
  };
}

function apiSeverity(value) {
  return String(value || "Medium").toLowerCase();
}

function apiStatus(value) {
  return value === "Investigating"
    ? "in_progress"
    : String(value || "Open").toLowerCase();
}

function normalizeUser(user) {
  const roles = {
    admin: "Administrator",
    analyst: "Analyst",
    viewer: "Viewer"
  };

  return {
    ...user,
    role: roles[user.role] || titleCase(user.role),
    status: titleCase(user.status)
  };
}

const navItems = [
  { id: "Dashboard", icon: LayoutDashboard },
  { id: "Security Reports", icon: AlertTriangle },
  { id: "Threat Intelligence", icon: Globe },
  { id: "User Management", icon: Users },
  { id: "Activity Logs", icon: Activity },
  { id: "My Profile", icon: UserCircle },
  { id: "Settings", icon: Settings },
{ id: "Firebase Database Test", icon: Database },
{ id: "MySQL Database Test", icon: Database },
];

function App() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);

  const [page, setPage] = useState("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [reports, setReports] = useState([]);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);

  const [query, setQuery] = useState("");
  const [showReportForm, setShowReportForm] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);

  const [toast, setToast] = useState("");
  const [profileName, setProfileName] = useState("System Administrator");
  const [profileEmail, setProfileEmail] = useState("admin@cyberguard.local");
  const [darkMode, setDarkMode] = useState(true);
  const [firebaseSaving, setFirebaseSaving] = useState(false);
  const [mysqlSaving, setMysqlSaving] = useState(false);
const [mysqlMessage, setMysqlMessage] = useState("");
const [mysqlRecords, setMysqlRecords] = useState([]);
const [firebaseMessage, setFirebaseMessage] = useState("");

const saveFirebaseTest = async () => {
  try {
    setFirebaseSaving(true);
    setFirebaseMessage("");

    await setDoc(
      doc(db, "test_records", "cyberguard-test-from-app-001"),
      {
        test_code: "CYBERGUARD-TEST-2026-7K9P",
        source: "CyberGuard Cloud app",
        createdAt: serverTimestamp()
      }
    );

    setFirebaseMessage("Test record saved successfully to Firebase!");
  } catch (error) {
    console.error("Firebase error:", error);
    setFirebaseMessage("Firebase error: " + error.message);
  } finally {
    setFirebaseSaving(false);
  }
};
const loadMysqlRecords = async () => {
  const response = await fetch(
    "https://cyberguardcloud.42web.io/db-test.php"
  );

  const data = await response.json();

  if (!data.success) {
    throw new Error(data.message || "MySQL loading failed");
  }

  setMysqlRecords(data.records || []);
};

const saveMysqlTest = async () => {
  try {
    setMysqlSaving(true);
    setMysqlMessage("");

    const response = await fetch(
      "https://cyberguardcloud.42web.io/db-test.php",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          student_name: "CyberGuard Student",
          test_code: "CYBERGUARD-TEST-2026-7K9P"
        })
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "MySQL save failed");
    }

    setMysqlRecords(data.records || []);
    setMysqlMessage("Test record saved successfully to MySQL!");
  } catch (error) {
    console.error("MySQL error:", error);
    setMysqlMessage("MySQL error: " + error.message);
  } finally {
    setMysqlSaving(false);
  }
};

  useEffect(() => {
    const token = localStorage.getItem("cg_token");

    if (!token) {
      setAuthLoading(false);
      return;
    }

    apiRequest("/api/auth/me")
      .then(({ user }) => {
        setCurrentUser(user);
        setProfileName(user.name);
        setProfileEmail(user.email);
        setLoggedIn(true);
      })
      .catch(() => {
        localStorage.removeItem("cg_token");
        setLoggedIn(false);
      })
      .finally(() => setAuthLoading(false));
  }, []);

  const notify = message => {
    setToast(message);
    setTimeout(() => setToast(""), 2600);
  };

  const loadReports = async () => {
    const data = await apiRequest("/api/reports");
    setReports((data.reports || []).map(normalizeReport));
  };

  const loadUsers = async () => {
    const data = await apiRequest("/api/users");
    setUsers((data.users || []).map(normalizeUser));
  };

  const loadLogs = async () => {
    const data = await apiRequest("/api/logs");

    setLogs(
      (data.logs || []).map(log =>
        `${log.created_at} — ${log.user_name || "System"}: ${log.action}${
          log.details ? ` — ${log.details}` : ""
        }`
      )
    );
  };

  useEffect(() => {
    if (!loggedIn) return;

    loadReports().catch(error => notify(error.message));

    if (currentUser?.role === "admin") {
      loadUsers().catch(error => notify(error.message));
      loadLogs().catch(error => notify(error.message));
    }
  }, [loggedIn, currentUser]);

  const stats = useMemo(() => ({
    total: reports.length,
    open: reports.filter(
      r => r.status === "Open" || r.status === "Investigating"
    ).length,
    critical: reports.filter(
      r => r.severity === "Critical" && r.status !== "Resolved"
    ).length,
    resolved: reports.filter(r => r.status === "Resolved").length
  }), [reports]);

  const filteredReports = reports.filter(r =>
    `${r.title} ${r.asset} ${r.severity} ${r.status}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  const addReport = async event => {
    event.preventDefault();

    const data = new FormData(event.currentTarget);

    try {
      await apiRequest("/api/reports", {
        method: "POST",
        body: JSON.stringify({
          title: data.get("title"),
          source: data.get("asset"),
          severity: apiSeverity(data.get("severity")),
          description: data.get("description")
        })
      });

      await loadReports();
      setShowReportForm(false);
      notify("Security report saved to database");
    } catch (error) {
      notify(error.message);
    }
  };

  const changeStatus = async (id, status) => {
    const report = reports.find(item => item.id === id);
    if (!report) return;

    try {
      await apiRequest(`/api/reports/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: report.title,
          description: report.description || "",
          severity: apiSeverity(report.severity),
          status: apiStatus(status)
        })
      });

      await loadReports();
      notify("Report status updated");
    } catch (error) {
      notify(error.message);
    }
  };

  const deleteReport = async id => {
    try {
      await apiRequest(`/api/reports/${id}`, {
        method: "DELETE"
      });

      await loadReports();
      setSelectedReport(null);
      notify("Report deleted from database");
    } catch (error) {
      notify(error.message);
    }
  };

  const logout = () => {
    localStorage.removeItem("cg_token");
    setCurrentUser(null);
    setLoggedIn(false);
    setReports([]);
    setUsers([]);
    setLogs([]);
    setPage("Dashboard");
  };

  if (authLoading) {
    return (
      <div className="login-screen">
        <div className="login-panel">
          <strong>CYBERGUARD CLOUD</strong>
          <p>Verifying secure session...</p>
        </div>
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <Login
        onLogin={async (email, password) => {
          const data = await apiRequest("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password })
          });

          localStorage.setItem("cg_token", data.token);
          setCurrentUser(data.user);
          setProfileName(data.user.name);
          setProfileEmail(data.user.email);
          setLoggedIn(true);
        }}
      />
    );
  }

  return (
    <div className={`app-shell ${darkMode ? "dark" : "light"}`}>
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <Shield size={25} />
          </div>

          <div>
            <strong>CYBERGUARD</strong>
            <span>CLOUD SECURITY</span>
          </div>

          <button
            className="mobile-close icon-btn"
            onClick={() => setSidebarOpen(false)}
          >
            <X />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <div className="workspace-card">
          <div className="workspace-icon">
            <Database size={18} />
          </div>

          <div>
            <strong>Enterprise Cloud</strong>
            <span>Security environment</span>
          </div>

          <span className="online-dot" />
        </div>

        <div className="nav-label">MAIN MENU</div>

        <nav className="nav-list">
          {navItems
            .filter(item =>
              (
                (item.id !== "User Management" && item.id !== "Activity Logs") ||
                currentUser?.role === "admin"
              ) &&
              (
                item.id !== "Firebase Database Test" ||
                window.location.hostname === "cyberguard-cloud-15605.web.app"
              ) &&
              (
                item.id !== "MySQL Database Test" ||
                window.location.hostname === "cyberguardcloud.42web.io"
              )
            )
            .map(item => {
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  className={`nav-item ${page === item.id ? "active" : ""}`}
                  onClick={() => {
                    setPage(item.id);
                    setSidebarOpen(false);
                  }}
                >
                  <Icon size={18} />
                  <span>{item.id}</span>

                  {item.id === "Security Reports" && stats.open > 0 && (
                    <small>{stats.open}</small>
                  )}
                </button>
              );
            })}
        </nav>

        <div className="sidebar-bottom">
          <div className="protection-card">
            <div className="protection-icon">
              <Shield size={19} />
            </div>

            <strong>Protection active</strong>
            <span>Your workspace is being monitored.</span>

            <div className="protection-line">
              <i />
            </div>

            <small>
              System health <b>98%</b>
            </small>
          </div>

          <button className="nav-item logout" onClick={logout}>
            <LogOut size={18} />
            <span>Sign out</span>
          </button>

          <div className="sidebar-version">
            CYBERGUARD CLOUD <span>v1.0.0</span>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-btn mobile-menu"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu />
            </button>

            <div className="breadcrumb">
              Workspace <ChevronRight size={14} /> <strong>{page}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="system-status">
              <span className="online-dot" />
              All systems operational
            </div>

            <button
              className="icon-btn notification-btn"
              onClick={() => notify("You are all caught up")}
            >
              <Bell size={19} />
              <i />
            </button>

            <div className="top-user">
              <div className="avatar">
                {(profileName || "U")
                  .split(" ")
                  .map(n => n[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </div>

              <div>
                <strong>{profileName}</strong>
                <span>{titleCase(currentUser?.role || "user")}</span>
              </div>
            </div>
          </div>
        </header>

        <div className="page-content">
          {page === "Dashboard" && (
            <Dashboard
              stats={stats}
              reports={reports}
              onNavigate={setPage}
              trafficData={trafficData}
            />
          )}

          {page === "Security Reports" && (
            <Reports
              reports={filteredReports}
              query={query}
              setQuery={setQuery}
              onAdd={() => setShowReportForm(true)}
              onSelect={setSelectedReport}
            />
          )}

          {page === "Threat Intelligence" && <ThreatIntel />}

          {page === "User Management" && currentUser?.role === "admin" && (
            <UserManagement
              users={users}
              onRefresh={loadUsers}
              notify={notify}
            />
          )}

          {page === "Activity Logs" && currentUser?.role === "admin" && (
            <ActivityLogs logs={logs} />
          )}

          {page === "My Profile" && (
            <Profile
              name={profileName}
              setName={setProfileName}
              email={profileEmail}
              setEmail={setProfileEmail}
              notify={notify}
            />
          )}

          {page === "Settings" && (
            
            <SettingsPage
              darkMode={darkMode}
              setDarkMode={setDarkMode}
              notify={notify}
            />
          )}
          {page === "Firebase Database Test" && (
  <div className="settings-page">
    <h2>Firebase Database Connection</h2>
    <p>
      Test saving a record directly from CyberGuard Cloud to Firestore.
    </p>

    <div className="settings-card">
      <p><strong>Test Code:</strong> CYBERGUARD-TEST-2026-7K9P</p>
      <p><strong>Collection:</strong> test_records</p>
      <p><strong>Document ID:</strong> cyberguard-test-from-app-001</p>

      <button
        className="primary-btn"
        onClick={saveFirebaseTest}
        disabled={firebaseSaving}
      >
        {firebaseSaving ? "Saving..." : "Save Test Record to Firebase"}
      </button>

      {firebaseMessage && (
        <p role="status">{firebaseMessage}</p>
      )}
    </div>
  </div>
)}
{page === "MySQL Database Test" && (
  <div className="settings-page">
    <h2>MySQL Database Connection</h2>

    <p>
      Test saving records directly from CyberGuard Cloud to InfinityFree MySQL.
    </p>

    <div className="settings-card">
      <p><strong>Test Code:</strong> CYBERGUARD-TEST-2026-7K9P</p>
      <p><strong>Database:</strong> InfinityFree MySQL</p>
      <p><strong>Table:</strong> test_records</p>

      <button
        className="primary-btn"
        onClick={saveMysqlTest}
        disabled={mysqlSaving}
      >
        {mysqlSaving ? "Saving..." : "Save Test Record to MySQL"}
      </button>

      <button
        className="primary-btn"
        onClick={() => loadMysqlRecords().catch(error =>
          setMysqlMessage("MySQL error: " + error.message)
        )}
      >
        Refresh MySQL Records
      </button>

      {mysqlMessage && (
        <p role="status">{mysqlMessage}</p>
      )}

      <h3>Saved MySQL Records</h3>

      {mysqlRecords.map(record => (
        <div key={record.id} className="settings-card">
          <p><strong>ID:</strong> {record.id}</p>
          <p><strong>Student:</strong> {record.student_name}</p>
          <p><strong>Test Code:</strong> {record.test_code}</p>
          <p><strong>Source:</strong> {record.source}</p>
          <p><strong>Created:</strong> {record.created_at}</p>
        </div>
      ))}
    </div>
  </div>
)}
        </div>

        <footer className="footer">
          <span>© 2026 CYBERGUARD CLOUD</span>
          <span>
            SECURE YOUR DIGITAL WORLD <Shield size={13} />
          </span>
        </footer>
      </main>

      {showReportForm && (
        <Modal
          title="Create security report"
          onClose={() => setShowReportForm(false)}
        >
          <form className="report-form" onSubmit={addReport}>
            <label>
              Report title
              <input
                name="title"
                placeholder="e.g. Suspicious login activity"
                required
              />
            </label>

            <label>
              Affected asset
              <input
                name="asset"
                placeholder="e.g. Web Server"
                required
              />
            </label>

            <label>
              Severity
              <select name="severity">
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
                <option>Critical</option>
              </select>
            </label>

            <label>
              Description
              <textarea
                name="description"
                placeholder="Describe the security event..."
                rows="4"
                required
              />
            </label>

            <button className="primary-btn full-btn" type="submit">
              <Plus size={17} /> Create report
            </button>
          </form>
        </Modal>
      )}

      {selectedReport && (
        <Modal
          title="Security report details"
          onClose={() => setSelectedReport(null)}
        >
          <div className="detail-content">
            <div className="detail-heading">
              <span
                className={`severity-badge ${selectedReport.severity.toLowerCase()}`}
              >
                {selectedReport.severity}
              </span>

              <span className="muted">#{selectedReport.id}</span>
            </div>

            <h2>{selectedReport.title}</h2>
            <p>{selectedReport.description}</p>

            <div className="detail-row">
              <span>Asset</span>
              <strong>{selectedReport.asset}</strong>
            </div>

            <div className="detail-row">
              <span>Date detected</span>
              <strong>{selectedReport.date}</strong>
            </div>

            <div className="detail-row">
              <span>Status</span>
              <strong>{selectedReport.status}</strong>
            </div>

            <label className="status-label">
              Update status

              <select
                value={selectedReport.status}
                onChange={e => {
                  const nextStatus = e.target.value;
                  changeStatus(selectedReport.id, nextStatus);
                  setSelectedReport({
                    ...selectedReport,
                    status: nextStatus
                  });
                }}
              >
                <option>Open</option>
                <option>Investigating</option>
                <option>Resolved</option>
                <option>Closed</option>
              </select>
            </label>

            <button
              className="danger-btn full-btn"
              onClick={() => deleteReport(selectedReport.id)}
            >
              <Trash2 size={16} /> Delete report
            </button>
          </div>
        </Modal>
      )}

      {toast && (
        <div className="toast">
          <CheckCircle2 size={18} />
          {toast}
        </div>
      )}
    </div>
  );
}

function Login({ onLogin }) {
  const [email, setEmail] = useState("admin@cyberguard.local");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async e => {
    e.preventDefault();
    setError("");
    setBusy(true);

    try {
      await onLogin(email, password);
    } catch (err) {
      setError(
        err.message || "Unable to sign in. Check your credentials and API connection."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-screen">
      <div className="login-decoration decoration-one" />
      <div className="login-decoration decoration-two" />

      <div className="login-panel">
        <div className="login-brand">
          <div className="brand-mark">
            <Shield size={28} />
          </div>

          <div>
            <strong>CYBERGUARD</strong>
            <span>CLOUD SECURITY PLATFORM</span>
          </div>
        </div>

        <div className="login-intro">
          <span className="eyebrow">
            <span className="online-dot" /> SECURE ACCESS PORTAL
          </span>

          <h1>
            Welcome
            <br />
            back<span>.</span>
          </h1>

          <p>Sign in to access your security command center.</p>
        </div>

        <form onSubmit={submit} className="login-form">
          <label>
            Email address

            <div className="input-wrap">
              <UserCircle size={18} />

              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoComplete="username"
              />
            </div>
          </label>

          <label>
            Password

            <div className="input-wrap">
              <Lock size={18} />

              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>
          </label>

          {error && <div className="login-error">{error}</div>}

          <button
            className="primary-btn full-btn"
            type="submit"
            disabled={busy}
          >
            {busy ? "Signing in..." : "Access dashboard"}
            <ChevronRight size={18} />
          </button>
        </form>

        <div className="login-foot">
  <div className="footer-protected">
    <Shield size={17} />
  </div>

  <div className="footer-developers">
    <div className="developers-title">DEVELOPED BY</div>

    <div className="developers-grid">
      <div className="developer-card">
        <div className="developer-name">AL-hanuof Zamam Hazaim</div>
        <div className="developer-name-ar" dir="rtl">
          الهنوف زمام هزام
        </div>
      </div>

      <div className="developer-card">
        <div className="developer-name">Huda Nasser Farag</div>
        <div className="developer-name-ar" dir="rtl">
          هدى ناصر فرج
        </div>
      </div>
    </div>
  </div>
</div>
      </div>

      <div className="login-side">
        <div className="side-orbit orbit-a" />
        <div className="side-orbit orbit-b" />

        <div className="login-visual">
          <div className="visual-ring ring-one" />
          <div className="visual-ring ring-two" />

          <div className="visual-shield">
            <Shield size={76} strokeWidth={1.2} />
          </div>

          <div className="floating-tag tag-top">
            <CheckCircle2 size={16} />
            Threat protection active
          </div>

          <div className="floating-tag tag-bottom">
            <Activity size={16} />
            Live security monitoring
          </div>
        </div>

        <div className="login-side-copy">
          <span>DEFEND. DETECT. RESPOND.</span>
          <h2>
            One platform.
            <br />
            Complete visibility.
          </h2>
          <p>
            Monitor threats, manage incidents, and protect your cloud
            infrastructure from one intelligent workspace.
          </p>
        </div>
      </div>
    </div>
  );
}

function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>

      {action}
    </div>
  );
}

function StatCard({ label, value, note, icon: Icon, color, trend }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>

        <div className={`stat-icon ${color}`}>
          <Icon size={20} />
        </div>
      </div>

      <div className="stat-value">{value}</div>

      <div className="stat-note">
        <span className="trend">
          <TrendingUp size={13} /> {trend}
        </span>

        {note}
      </div>
    </div>
  );
}

function Dashboard({ stats, reports, onNavigate, trafficData }) {
  const recent = reports.slice(0, 4);

  return (
    <>
      <PageHeading
        eyebrow="OVERVIEW / SECURITY CENTER"
        title="Security dashboard"
        description="Monitor your cloud security posture and stay ahead of emerging threats."
        action={
          <button
            className="outline-btn"
            onClick={() => onNavigate("Security Reports")}
          >
            <Eye size={16} /> View all reports
          </button>
        }
      />

      <div className="welcome-banner">
        <div>
          <span>THURSDAY, DECEMBER 25, 2026</span>
          <h2>Your security command center.</h2>
          <p>
            Here's what's happening across your cloud environment today.
          </p>
        </div>

        <div className="banner-shield">
          <Shield size={54} />
        </div>

        <div className="banner-status">
          <span className="online-dot" /> LIVE MONITORING
        </div>
      </div>

      <div className="stats-grid">
        <StatCard
          label="Total security reports"
          value={stats.total}
          note="All recorded incidents"
          icon={ShieldAlert}
          color="purple"
          trend="Tracking"
        />

        <StatCard
          label="Open incidents"
          value={stats.open}
          note="Require attention"
          icon={AlertTriangle}
          color="orange"
          trend="Active"
        />

        <StatCard
          label="Critical threats"
          value={stats.critical}
          note="High priority alerts"
          icon={Zap}
          color="red"
          trend="Priority"
        />

        <StatCard
          label="Resolved incidents"
          value={stats.resolved}
          note="Successfully handled"
          icon={CheckCircle2}
          color="green"
          trend="Completed"
        />
      </div>

      <div className="dashboard-grid">
        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h3>Threat activity</h3>
              <p>Security events over the last 7 days</p>
            </div>

            <span className="live-label">
              <i /> LIVE DATA
            </span>
          </div>

          <div className="chart-legend">
            <span>
              <i className="legend-threat" /> Detected threats
            </span>
            <span>
              <i className="legend-blocked" /> Blocked threats
            </span>
          </div>

          <div className="chart-area">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trafficData}>
                <defs>
                  <linearGradient
                    id="threatFill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor="#8b75ff"
                      stopOpacity={0.28}
                    />
                    <stop
                      offset="95%"
                      stopColor="#8b75ff"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  stroke="#283044"
                  strokeDasharray="3 5"
                  vertical={false}
                />

                <XAxis
                  dataKey="day"
                  stroke="#788197"
                  tickLine={false}
                  axisLine={false}
                />

                <YAxis
                  stroke="#788197"
                  tickLine={false}
                  axisLine={false}
                />

                <Tooltip
                  contentStyle={{
                    background: "#171e2d",
                    border: "1px solid #30394c",
                    borderRadius: 10,
                    color: "#fff"
                  }}
                />

                <Area
                  type="monotone"
                  dataKey="threats"
                  stroke="#9b86ff"
                  strokeWidth={2.5}
                  fill="url(#threatFill)"
                />

                <Area
                  type="monotone"
                  dataKey="blocked"
                  stroke="#42cba5"
                  strokeWidth={2}
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="panel posture-panel">
          <div className="panel-heading">
            <div>
              <h3>Security posture</h3>
              <p>Environment health overview</p>
            </div>

            <MoreHorizontal size={20} />
          </div>

          <div className="posture-score">
            <div className="score-ring">
              <div>
                <strong>98<span>%</span></strong>
                <small>HEALTHY</small>
              </div>
            </div>
          </div>

          <div className="posture-list">
            <div>
              <span><i className="green-dot" /> Network security</span>
              <b>Optimal</b>
            </div>

            <div>
              <span><i className="green-dot" /> Access control</span>
              <b>Protected</b>
            </div>

            <div>
              <span><i className="yellow-dot" /> Threat monitoring</span>
              <b>Active</b>
            </div>
          </div>
        </section>
      </div>

      <section className="panel recent-panel">
        <div className="panel-heading">
          <div>
            <h3>Recent security reports</h3>
            <p>Latest activity across your environment</p>
          </div>

          <button
            className="text-btn"
            onClick={() => onNavigate("Security Reports")}
          >
            View all <ChevronRight size={15} />
          </button>
        </div>

        <ReportTable
          reports={recent}
          onSelect={() => onNavigate("Security Reports")}
          compact
        />
      </section>

      <div className="bottom-info-grid">
        <div className="info-tile">
          <div className="tile-icon blue"><Server size={19} /></div>
          <div>
            <strong>Infrastructure</strong>
            <span>8 assets monitored</span>
          </div>
          <span className="tile-state">Online</span>
        </div>

        <div className="info-tile">
          <div className="tile-icon green"><Wifi size={19} /></div>
          <div>
            <strong>Network status</strong>
            <span>All connections secure</span>
          </div>
          <span className="tile-state">Healthy</span>
        </div>

        <div className="info-tile">
          <div className="tile-icon purple"><Lock size={19} /></div>
          <div>
            <strong>Access control</strong>
            <span>Policies enforced</span>
          </div>
          <span className="tile-state">Enabled</span>
        </div>
      </div>
    </>
  );
}

function ReportTable({ reports, onSelect, compact = false }) {
  if (!reports.length) {
    return (
      <div className="empty-state">
        <Shield size={30} />
        <strong>No reports found</strong>
        <span>There are no security reports to display.</span>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>REPORT</th>
            <th>ASSET</th>
            <th>SEVERITY</th>
            <th>STATUS</th>
            <th>DATE</th>
            {!compact && <th />}
          </tr>
        </thead>

        <tbody>
          {reports.map(r => (
            <tr
              key={r.id}
              onClick={() => onSelect(r)}
              className="clickable-row"
            >
              <td>
                <strong>{r.title}</strong>
                <small>INC-{String(r.id).slice(-5)}</small>
              </td>

              <td>{r.asset}</td>

              <td>
                <span className={`severity-badge ${r.severity.toLowerCase()}`}>
                  {r.severity}
                </span>
              </td>

              <td>
                <span className={`status-badge ${r.status.toLowerCase()}`}>
                  {r.status}
                </span>
              </td>

              <td>{r.date}</td>

              {!compact && (
                <td><ChevronRight size={16} /></td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Reports({ reports, query, setQuery, onAdd, onSelect }) {
  return (
    <>
      <PageHeading
        eyebrow="SECURITY OPERATIONS"
        title="Security reports"
        description="Track, investigate, and resolve security incidents across your infrastructure."
        action={
          <button className="primary-btn" onClick={onAdd}>
            <Plus size={17} /> New report
          </button>
        }
      />

      <div className="report-summary">
        <div>
          <AlertTriangle />
          <span><b>{reports.length}</b> reports displayed</span>
        </div>

        <div>
          <span className="online-dot" />
          Incident management active
        </div>
      </div>

      <section className="panel reports-panel">
        <div className="table-toolbar">
          <div>
            <h3>All incidents</h3>
            <p>Review and manage reported security events.</p>
          </div>

          <div className="toolbar-actions">
            <div className="search-box">
              <Search size={17} />
              <input
                placeholder="Search reports..."
                value={query}
                onChange={e => setQuery(e.target.value)}
              />
            </div>

            <button
              className="outline-btn small-btn"
              onClick={() => setQuery("")}
            >
              <Filter size={15} /> Clear
            </button>
          </div>
        </div>

        <ReportTable reports={reports} onSelect={onSelect} />
      </section>
    </>
  );
}



function ThreatIntel() {
    const [threats, setThreats] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [query, setQuery] = useState("");
    const [riskFilter, setRiskFilter] = useState("All");
    const [lastUpdated, setLastUpdated] = useState(null);
  
    // Calculate a heuristic risk score from URLhaus indicator data.
    const analyzeThreat = item => {
      const threat = String(item.threat || "").toLowerCase();
      const tags = Array.isArray(item.tags)
        ? item.tags.join(" ").toLowerCase()
        : "";
      const status = String(item.status || "").toLowerCase();
  
      const text = `${threat} ${tags}`;
      let score = 30;
  
      const criticalKeywords = [
        "ransomware", "banker", "stealer", "botnet",
        "exploit", "backdoor"
      ];
  
      const highKeywords = [
        "malware", "trojan", "phishing", "credential",
        "dropper", "loader"
      ];
  
      const mediumKeywords = [
        "spam", "scam", "download", "payload"
      ];
  
      if (criticalKeywords.some(word => text.includes(word))) {
        score += 45;
      } else if (highKeywords.some(word => text.includes(word))) {
        score += 30;
      } else if (mediumKeywords.some(word => text.includes(word))) {
        score += 15;
      }
  
      if (status === "online") score += 15;
      if (Array.isArray(item.tags) && item.tags.length >= 3) {
        score += 10;
      }
  
      score = Math.min(100, score);
  
      let level = "Low";
  
      if (score >= 85) level = "Critical";
      else if (score >= 65) level = "High";
      else if (score >= 45) level = "Medium";
  
      return { score, level };
    };
  
    const loadThreats = async () => {
      setLoading(true);
      setError("");
  
      try {
        const data = await apiRequest("/api/threat-intel");
  
        const rows =
          data.threats ||
          data.urls ||
          data.data?.urls ||
          data.data?.threats ||
          (Array.isArray(data.data) ? data.data : []);
  
        if (!Array.isArray(rows)) {
          throw new Error("Unexpected threat intelligence response.");
        }
  
        setThreats(rows);
        setLastUpdated(new Date());
      } catch (err) {
        setError(err.message || "Unable to load threat intelligence.");
      } finally {
        setLoading(false);
      }
    };
  
    useEffect(() => {
      loadThreats();
    }, []);
  
    const analyzedThreats = useMemo(() => {
      return threats
        .map((item, index) => ({
          ...item,
          _key: item.id || item.url || index,
          ...analyzeThreat(item)
        }))
        .sort((a, b) => b.score - a.score);
    }, [threats]);
  
    const counts = useMemo(() => ({
      critical: analyzedThreats.filter(t => t.level === "Critical").length,
      high: analyzedThreats.filter(t => t.level === "High").length,
      medium: analyzedThreats.filter(t => t.level === "Medium").length,
      low: analyzedThreats.filter(t => t.level === "Low").length
    }), [analyzedThreats]);
  
    const online = threats.filter(
      item => String(item.status || "").toLowerCase() === "online"
    ).length;
  
    const offline = threats.filter(
      item => String(item.status || "").toLowerCase() === "offline"
    ).length;
  
    const filteredThreats = analyzedThreats.filter(item => {
      const searchable = [
        item.url,
        item.host,
        item.threat,
        item.status,
        item.level,
        ...(Array.isArray(item.tags) ? item.tags : [])
      ].join(" ").toLowerCase();
  
      const matchesQuery = searchable.includes(query.toLowerCase());
      const matchesRisk =
        riskFilter === "All" || item.level === riskFilter;
  
      return matchesQuery && matchesRisk;
    });
  
    const formatDate = value => {
      if (!value) return "—";
  
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return String(value);
  
      return date.toLocaleString();
    };
  
    const exportCSV = () => {
      const headers = [
        "Host",
        "URL",
        "Threat",
        "Status",
        "Risk Score",
        "Risk Level",
        "Tags"
      ];
  
      const rows = filteredThreats.map(item => [
        item.host || "",
        item.url || "",
        item.threat || "",
        item.status || "",
        item.score,
        item.level,
        Array.isArray(item.tags) ? item.tags.join("; ") : ""
      ]);
  
      const escapeCSV = value =>
        `"${String(value ?? "").replace(/"/g, '""')}"`;
  
      const csv = [
        headers.map(escapeCSV).join(","),
        ...rows.map(row => row.map(escapeCSV).join(","))
      ].join("\n");
  
      const blob = new Blob(["\uFEFF" + csv], {
        type: "text/csv;charset=utf-8;"
      });
  
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
  
      link.href = url;
      link.download = "cyberguard-threat-analysis.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
  
      URL.revokeObjectURL(url);
    };
  
const exportPDF = () => {
    if (!analyzedThreats.length) return;
  
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - margin * 2;
    let y = 20;
  
    const addText = (value, options = {}) => {
      const {
        size = 10,
        bold = false,
        color = [45, 55, 72],
        gap = 6
      } = options;
  
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.setFontSize(size);
      doc.setTextColor(...color);
  
      const lines = doc.splitTextToSize(
        String(value ?? ""),
        contentWidth
      );
  
      const neededHeight = lines.length * (size * 0.45) + gap;
  
      if (y + neededHeight > pageHeight - 15) {
        doc.addPage();
        y = 20;
      }
  
      doc.text(lines, margin, y);
      y += neededHeight;
    };
  
    // Report header
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 42, "F");
  
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(21);
    doc.text("CYBERGUARD CLOUD", margin, 19);
  
    doc.setFontSize(12);
    doc.text("SECURITY INTELLIGENCE REPORT", margin, 29);
  
    doc.setFontSize(9);
    doc.text(
      `Generated: ${new Date().toLocaleString("en-US")}`,
      margin,
      36
    );
  
    y = 53;
  
    addText("1. EXECUTIVE SUMMARY", {
      size: 14,
      bold: true,
      color: [30, 64, 175]
    });
  
    addText(`Total indicators: ${analyzedThreats.length}`);
    addText(`Critical threats: ${counts.critical}`);
    addText(`High threats: ${counts.high}`);
    addText(`Medium threats: ${counts.medium}`);
    addText(`Low threats: ${counts.low}`);
    addText(`Online indicators: ${online}`);
    addText(`Offline indicators: ${offline}`);
  
    addText("2. OVERALL RISK ASSESSMENT", {
      size: 14,
      bold: true,
      color: [30, 64, 175],
      gap: 8
    });
  
    const highPriority = counts.critical + counts.high;
  
    let assessment = "LOW";
  
    if (counts.critical > 0) assessment = "CRITICAL";
    else if (counts.high > 0) assessment = "HIGH";
    else if (counts.medium > 0) assessment = "MEDIUM";
  
    addText(`Overall classification: ${assessment}`, {
      bold: true
    });
  
    addText(
      `High-priority indicators requiring investigation: ${highPriority}`
    );
  
    addText("3. TOP 10 HIGHEST-RISK INDICATORS", {
      size: 14,
      bold: true,
      color: [30, 64, 175],
      gap: 8
    });
  
    analyzedThreats.slice(0, 10).forEach((item, index) => {
      addText(
        `${index + 1}. ${item.host || "Unknown host"} | Score: ${item.score}/100 | ${item.level}`,
        { bold: true }
      );
  
      addText(`URL: ${item.url || "Unavailable"}`);
      addText(`Threat: ${item.threat || "Unknown"}`);
      addText(`Status: ${item.status || "Unknown"}`);
  
      if (Array.isArray(item.tags) && item.tags.length) {
        addText(`Tags: ${item.tags.join(", ")}`);
      }
    });
  
    addText("4. SECURITY RECOMMENDATIONS", {
      size: 14,
      bold: true,
      color: [30, 64, 175],
      gap: 8
    });
  
    const recommendations = [];
  
    if (counts.critical > 0) {
      recommendations.push(
        "Immediately investigate critical-risk indicators and review affected systems."
      );
    }
  
    if (counts.high > 0) {
      recommendations.push(
        "Prioritize high-risk indicators for security investigation."
      );
    }
  
    if (online > 0) {
      recommendations.push(
        "Review online malicious URLs and assess whether internal systems have interacted with them."
      );
    }
  
    recommendations.push(
      "Review firewall, DNS, proxy, and endpoint security logs for suspicious activity."
    );
  
    recommendations.push(
      "Keep endpoint protection, operating systems, and security signatures updated."
    );
  
    recommendations.push(
      "Validate indicators before taking blocking or containment actions."
    );
  
    recommendations.forEach((recommendation, index) => {
      addText(`${index + 1}. ${recommendation}`);
    });
  
    addText("5. METHODOLOGY AND LIMITATIONS", {
      size: 14,
      bold: true,
      color: [30, 64, 175],
      gap: 8
    });
  
    addText(
      "Risk scores are heuristic estimates calculated from threat names, feed tags, URL status, and indicator metadata. They are not official CVSS scores."
    );
  
    addText(
      "Threat indicators are retrieved from the external URLhaus feed. Their online/offline status reflects the feed information."
    );
  
    addText(
      "This report does not represent a live network scan, confirmed compromise, or automatic threat blocking."
    );
  
    // Footer on every page
    const totalPages = doc.internal.getNumberOfPages();
  
    for (let page = 1; page <= totalPages; page++) {
      doc.setPage(page);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 120);
  
      doc.text(
        "CYBERGUARD CLOUD | Security Intelligence Report",
        margin,
        pageHeight - 8
      );
  
      doc.text(
        `Page ${page} of ${totalPages}`,
        pageWidth - margin,
        pageHeight - 8,
        { align: "right" }
      );
    }
  
    doc.save("CYBERGUARD-CLOUD-Security-Report.pdf");
  };
  
    const riskClass = level => level.toLowerCase();
  
    return (
      <>
        <PageHeading
          eyebrow="THREAT INTELLIGENCE / AI RISK ANALYSIS"
          title="Threat intelligence"
          description="Analyze malicious URL indicators, calculate risk scores, and prioritize external threats."
          action={
            <div className="toolbar-actions">
              <button
                className="outline-btn"
                onClick={loadThreats}
                disabled={loading}
              >
                <RefreshCw
                  size={16}
                  className={loading ? "spin" : ""}
                />
                {loading ? "Refreshing..." : "Refresh feed"}
              </button>
  
              <div className="toolbar-actions">
  <button
    className="outline-btn"
    onClick={exportPDF}
    disabled={!analyzedThreats.length}
  >
    <Download size={16} /> Download PDF Report
  </button>

  <button
    className="primary-btn"
    onClick={exportCSV}
    disabled={!filteredThreats.length}
  >
    <Download size={16} /> Export CSV
  </button>
</div>
            </div>
          }
        />
  
        <div className="stats-grid intel-stats">
          <StatCard
            label="Total indicators"
            value={threats.length}
            note="Loaded from URLhaus"
            icon={Eye}
            color="purple"
            trend="Feed data"
          />
  
          <StatCard
            label="Critical risk"
            value={counts.critical}
            note="Scores from 85 to 100"
            icon={ShieldAlert}
            color="red"
            trend="Critical"
          />
  
          <StatCard
            label="High risk"
            value={counts.high}
            note="Scores from 65 to 84"
            icon={AlertTriangle}
            color="orange"
            trend="High priority"
          />
  
          <StatCard
            label="Online URLs"
            value={online}
            note={`${offline} reported offline`}
            icon={Globe}
            color="blue"
            trend="URLhaus status"
          />
        </div>
  
        <section className="panel intel-panel">
          <div className="panel-heading">
            <div>
              <h3>Threat risk distribution</h3>
              <p>Classification of indicators using the risk scoring model.</p>
            </div>
            <ShieldAlert size={22} />
          </div>
  
          <div className="stats-grid">
            {[
              { label: "Critical", value: counts.critical, color: "red" },
              { label: "High", value: counts.high, color: "orange" },
              { label: "Medium", value: counts.medium, color: "purple" },
              { label: "Low", value: counts.low, color: "green" }
            ].map(item => (
              <div className="stat-card" key={item.label}>
                <div className="stat-top">
                  <span>{item.label} risk</span>
                  <div className={`stat-icon ${item.color}`}>
                    <AlertTriangle size={19} />
                  </div>
                </div>
                <div className="stat-value">{item.value}</div>
                <div className="stat-note">Analyzed indicators</div>
              </div>
            ))}
          </div>
        </section>
  
        <section className="panel intel-panel">
          <div className="table-toolbar">
            <div>
              <h3>AI threat analysis</h3>
              <p>
                Indicators are ranked by their calculated risk score.
              </p>
            </div>
  
            <div className="toolbar-actions">
              <div className="search-box">
                <Search size={17} />
                <input
                  placeholder="Search URL, host or threat..."
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                />
              </div>
  
              <select
                value={riskFilter}
                onChange={e => setRiskFilter(e.target.value)}
                className="risk-filter"
              >
                <option value="All">All risk levels</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>
  
          {lastUpdated && (
            <div className="report-summary">
              <div>
                <span className="online-dot" />
                Last updated: {lastUpdated.toLocaleTimeString()}
              </div>
              <div>
                {filteredThreats.length} indicators displayed
              </div>
            </div>
          )}
  
          {loading && (
            <div className="empty-state">
              <RefreshCw size={28} />
              <strong>Analyzing threat intelligence...</strong>
              <span>Retrieving indicators and calculating risk scores.</span>
            </div>
          )}
  
          {!loading && error && (
            <div className="notice-box">
              <AlertTriangle size={19} />
              <div>
                <strong>Unable to load threat feed</strong>
                <p>{error}</p>
                <button
                  className="outline-btn small-btn"
                  onClick={loadThreats}
                >
                  <RefreshCw size={15} /> Try again
                </button>
              </div>
            </div>
          )}
  
          {!loading && !error && threats.length === 0 && (
            <div className="empty-state">
              <Shield size={30} />
              <strong>No indicators received</strong>
              <span>The feed returned no threat records.</span>
            </div>
          )}
  
          {!loading && !error && threats.length > 0 && (
            <div className="threat-list">
              {filteredThreats.map(item => {
                const isOnline =
                  String(item.status || "").toLowerCase() === "online";
  
                return (
                  <div className="threat-item" key={item._key}>
                    <div className="threat-icon">
                      <Globe size={20} />
                    </div>
  
                    <div className="threat-main">
                      <strong>{item.host || "Unknown host"}</strong>
                      <span>{item.url || "URL unavailable"}</span>
  
                      <span>
                        Threat: {titleCase(item.threat || "Unknown")}
                      </span>
  
                      <span>
                        Date added: {formatDate(item.dateAdded)}
                      </span>
  
                      {Array.isArray(item.tags) && item.tags.length > 0 && (
                        <span>
                          Tags: {item.tags.join(", ")}
                        </span>
                      )}
  
                      <div className="risk-score-row">
                        <strong>Risk score: {item.score}/100</strong>
                        <span className={`severity-badge ${riskClass(item.level)}`}>
                          {item.level} risk
                        </span>
                      </div>
  
                      <div className="risk-progress">
                        <div
                          className={`risk-progress-fill ${riskClass(item.level)}`}
                          style={{ width: `${item.score}%` }}
                        />
                      </div>
                    </div>
  
                    <span
                      className={`status-badge ${
                        isOnline ? "critical" : "resolved"
                      }`}
                    >
                      {titleCase(item.status || "Unknown")}
                    </span>
                  </div>
                );
              })}
  
              {filteredThreats.length === 0 && (
                <div className="empty-state">
                  <Search size={28} />
                  <strong>No matching indicators</strong>
                  <span>Try another search term or risk level.</span>
                </div>
              )}
            </div>
          )}
        </section>
  
        <div className="notice-box">
          <Shield size={19} />
          <div>
            <strong>Risk scoring methodology</strong>
            <p>
              Scores are heuristic estimates calculated from threat names,
              feed tags, URL status, and indicator metadata. Critical: 85–100,
              High: 65–84, Medium: 45–64, Low: 0–44. This classification
              prioritizes investigation; it is not a confirmed CVSS score,
              live network scan, or automatic blocking action.
            </p>
          </div>
        </div>
  
        <div className="notice-box">
          <Lock size={19} />
          <div>
            <strong>URLhaus intelligence notice</strong>
            <p>
              Indicators are retrieved from the external URLhaus feed.
              Online and offline describe the status reported by that feed.
              Displaying or scoring an indicator does not mean CYBERGUARD CLOUD
              has blocked or removed it.
            </p>
          </div>
        </div>
      </>
    );
  }
  
  
function UserManagement({ users, onRefresh, notify }) {
  const [formOpen, setFormOpen] = useState(false);

  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    password: "",
    role: "analyst"
  });

  const addUser = async e => {
    e.preventDefault();

    try {
      await apiRequest("/api/users", {
        method: "POST",
        body: JSON.stringify(newUser)
      });

      await onRefresh();

      setNewUser({
        name: "",
        email: "",
        password: "",
        role: "analyst"
      });

      setFormOpen(false);
      notify("User created in database");
    } catch (error) {
      notify(error.message);
    }
  };

  const removeUser = async user => {
    if (!window.confirm(`Remove ${user.name}?`)) return;

    try {
      await apiRequest(`/api/users/${user.id}`, {
        method: "DELETE"
      });

      await onRefresh();
      notify("User removed from database");
    } catch (error) {
      notify(error.message);
    }
  };

  return (
    <>
      <PageHeading
        eyebrow="ACCESS GOVERNANCE"
        title="User management"
        description="Manage workspace members and their access roles."
        action={
          <button
            className="primary-btn"
            onClick={() => setFormOpen(!formOpen)}
          >
            <Plus size={17} /> Add user
          </button>
        }
      />

      {formOpen && (
        <section className="panel add-user-panel">
          <form className="user-form" onSubmit={addUser}>
            <label>
              Full name
              <input
                required
                value={newUser.name}
                onChange={e =>
                  setNewUser({ ...newUser, name: e.target.value })
                }
                placeholder="Full name"
              />
            </label>

            <label>
              Email address
              <input
                required
                type="email"
                value={newUser.email}
                onChange={e =>
                  setNewUser({ ...newUser, email: e.target.value })
                }
                placeholder="name@example.com"
              />
            </label>

            <label>
              Temporary password
              <input
                required
                type="password"
                minLength="10"
                value={newUser.password}
                onChange={e =>
                  setNewUser({ ...newUser, password: e.target.value })
                }
                placeholder="At least 10 characters"
              />
            </label>

            <label>
              Role
              <select
                value={newUser.role}
                onChange={e =>
                  setNewUser({ ...newUser, role: e.target.value })
                }
              >
                <option value="analyst">Analyst</option>
                <option value="viewer">Viewer</option>
                <option value="admin">Administrator</option>
              </select>
            </label>

            <button className="primary-btn" type="submit">
              Save user
            </button>
          </form>
        </section>
      )}

      <div className="stats-grid user-stats">
        <StatCard
          label="Total users"
          value={users.length}
          note="Database members"
          icon={Users}
          color="purple"
          trend="Registered"
        />

        <StatCard
          label="Active accounts"
          value={users.filter(u => u.status === "Active").length}
          note="Enabled accounts"
          icon={CheckCircle2}
          color="green"
          trend="Active"
        />

        <StatCard
          label="Access roles"
          value="3"
          note="Available role types"
          icon={Lock}
          color="blue"
          trend="Configured"
        />

        <StatCard
          label="Workspace"
          value="Secure"
          note="Local API environment"
          icon={Shield}
          color="green"
          trend="Protected"
        />
      </div>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3>Workspace members</h3>
            <p>People with access to this environment</p>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>USER</th>
                <th>ROLE</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>

            <tbody>
              {users.map(user => (
                <tr key={user.id}>
                  <td>
                    <div className="user-cell">
                      <div className="avatar">
                        {user.name
                          .split(" ")
                          .map(n => n[0])
                          .slice(0, 2)
                          .join("")
                          .toUpperCase()}
                      </div>

                      <div>
                        <strong>{user.name}</strong>
                        <small>{user.email}</small>
                      </div>
                    </div>
                  </td>

                  <td>{user.role}</td>

                  <td>
                    <span className="status-badge resolved">
                      {user.status}
                    </span>
                  </td>

                  <td>
                    <button
                      className="icon-btn delete-icon"
                      onClick={() => removeUser(user)}
                      title="Remove user"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function ActivityLogs({ logs }) {
  return (
    <>
      <PageHeading
        eyebrow="AUDIT & COMPLIANCE"
        title="Activity logs"
        description="A record of actions stored by the backend API."
      />

      <section className="panel logs-panel">
        <div className="panel-heading">
          <div>
            <h3>System activity</h3>
            <p>Latest events and administrative actions</p>
          </div>

          <span className="status-badge resolved">RECORDING</span>
        </div>

        <div className="logs-list">
          {logs.map((log, i) => (
            <div className="log-entry" key={i}>
              <div className="log-marker">
                <Activity size={15} />
              </div>

              <div>
                <strong>{log}</strong>
                <span>Backend audit event</span>
              </div>

              <span className="log-index">
                #{String(logs.length - i).padStart(3, "0")}
              </span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function Profile({ name, setName, email, setEmail, notify }) {
  const [n, setN] = useState(name);
  const [e, setE] = useState(email);

  return (
    <>
      <PageHeading
        eyebrow="ACCOUNT SETTINGS"
        title="My profile"
        description="Manage your administrator profile information."
      />

      <section className="panel profile-panel">
        <div className="profile-cover">
          <div className="profile-avatar">
            <UserCircle size={48} />
          </div>
        </div>

        <div className="profile-form-wrap">
          <h3>Personal information</h3>
          <p>Update the details associated with your account.</p>

          <form
            className="profile-form"
            onSubmit={event => {
              event.preventDefault();
              setName(n);
              setEmail(e);
              notify("Profile updated");
            }}
          >
            <label>
              Display name
              <input
                value={n}
                onChange={event => setN(event.target.value)}
                required
              />
            </label>

            <label>
              Email address
              <input
                value={e}
                onChange={event => setE(event.target.value)}
                type="email"
                required
              />
            </label>

            <label>
              Account role
              <input value="Administrator" disabled />
            </label>

            <button className="primary-btn" type="submit">
              Save changes
            </button>
          </form>
        </div>
      </section>
    </>
  );
}

function SettingsPage({ darkMode, setDarkMode, notify }) {
  const [alerts, setAlerts] = useState(true);
  const [monitoring, setMonitoring] = useState(true);

  return (
    <>
      <PageHeading
        eyebrow="PREFERENCES"
        title="Settings"
        description="Configure your local workspace preferences."
      />

      <section className="panel settings-panel">
        <div className="panel-heading">
          <div>
            <h3>Workspace preferences</h3>
            <p>Control the appearance and behavior of your dashboard.</p>
          </div>
        </div>

        <div className="setting-row">
          <div className="setting-icon"><Eye /></div>

          <div>
            <strong>Dark appearance</strong>
            <span>Use the dark security command-center theme.</span>
          </div>

          <button
            className={`toggle ${darkMode ? "on" : ""}`}
            onClick={() => setDarkMode(!darkMode)}
          >
            <i />
          </button>
        </div>

        <div className="setting-row">
          <div className="setting-icon"><Bell /></div>

          <div>
            <strong>Security notifications</strong>
            <span>Show in-app notifications for workspace activity.</span>
          </div>

          <button
            className={`toggle ${alerts ? "on" : ""}`}
            onClick={() => setAlerts(!alerts)}
          >
            <i />
          </button>
        </div>

        <div className="setting-row">
          <div className="setting-icon"><Activity /></div>

          <div>
            <strong>Threat monitoring</strong>
            <span>Display the monitoring status in the dashboard.</span>
          </div>

          <button
            className={`toggle ${monitoring ? "on" : ""}`}
            onClick={() => setMonitoring(!monitoring)}
          >
            <i />
          </button>
        </div>

        <div className="setting-row">
          <div className="setting-icon"><Database /></div>

          <div>
            <strong>Local data storage</strong>
            <span>Workspace demo data is stored in this browser.</span>
          </div>

          <span className="status-badge resolved">ENABLED</span>
        </div>

        <button
          className="primary-btn settings-save"
          onClick={() => notify("Preferences saved for this session")}
        >
          Save preferences
        </button>
      </section>

      <div className="notice-box">
        <Lock size={19} />

        <div>
          <strong>Demo security notice</strong>
          <p>
            This is a front-end prototype. Authentication and browser storage
            are for demonstration only and are not suitable for real sensitive
            information.
          </p>
        </div>
      </div>
    </>
  );
}

function Modal({ title, children, onClose }) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-heading">
          <h3>{title}</h3>

          <button className="icon-btn" onClick={onClose}>
            <X size={19} />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

export default App;