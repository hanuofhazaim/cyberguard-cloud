
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const db = require("./database.cjs");
const { authenticateToken, requireRole } = require("./auth.cjs");

const app = express();
const PORT = process.env.PORT || 4000;

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters in .env");
}

app.use(helmet());
const allowedOrigins = [
  process.env.CLIENT_URL,
  "https://cyberguard-cloud-15605.web.app",
  "https://cyberguardcloud.42web.io",
  "https://hanuofhazaim.github.io",
  "http://localhost:5173"
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  }
}));


app.use(express.json({ limit: "1mb" }));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Try again later."
  }
});

function logActivity(userId, action, details, ip) {
  db.prepare(`
    INSERT INTO activity_logs (user_id, action, details, ip_address)
    VALUES (?, ?, ?, ?)
  `).run(userId || null, action, details || null, ip || null);
}

function validText(value, max = 200) {
  return typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= max;
}

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "CYBERGUARD CLOUD API is running."
  });
});

// Login
app.post("/api/auth/login", loginLimiter, (req, res) => {
  const { email, password } = req.body || {};

  if (
    !validText(email, 254) ||
    typeof password !== "string" ||
    password.length === 0 ||
    password.length > 128
  ) {
    return res.status(400).json({
      success: false,
      message: "Valid email and password are required."
    });
  }

  const user = db.prepare(`
    SELECT id, name, email, password, role, status
    FROM users
    WHERE email = ?
  `).get(email.trim().toLowerCase());

  if (
    !user ||
    user.status !== "active" ||
    !bcrypt.compareSync(password, user.password)
  ) {
    return res.status(401).json({
      success: false,
      message: "Invalid email or password."
    });
  }

  const token = jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role
    },
    process.env.JWT_SECRET,
    { expiresIn: "8h" }
  );

  logActivity(user.id, "LOGIN", "User logged in", req.ip);

  res.json({
    success: true,
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  });
});

// Current user
app.get("/api/auth/me", authenticateToken, (req, res) => {
  const user = db.prepare(`
    SELECT id, name, email, role, status, created_at
    FROM users
    WHERE id = ?
  `).get(req.user.id);

  if (!user || user.status !== "active") {
    return res.status(401).json({
      success: false,
      message: "User account is unavailable."
    });
  }

  res.json({ success: true, user });
});

// Get reports
app.get("/api/reports", authenticateToken, (req, res) => {
  const reports = db.prepare(`
    SELECT r.*, u.name AS creator_name
    FROM reports r
    LEFT JOIN users u ON r.created_by = u.id
    ORDER BY r.id DESC
  `).all();

  res.json({ success: true, reports });
});

// Create report
app.post("/api/reports", authenticateToken, (req, res) => {
  const {
    title,
    description = "",
    severity = "medium",
    category = "",
    source = ""
  } = req.body || {};

  if (
    !validText(title, 200) ||
    !["low", "medium", "high", "critical"].includes(severity) ||
    typeof description !== "string" ||
    description.length > 5000 ||
    typeof category !== "string" ||
    category.length > 100 ||
    typeof source !== "string" ||
    source.length > 200
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid report information."
    });
  }

  const result = db.prepare(`
    INSERT INTO reports
      (title, description, severity, category, source, created_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    title.trim(),
    description.trim(),
    severity,
    category.trim(),
    source.trim(),
    req.user.id
  );

  logActivity(
    req.user.id,
    "REPORT_CREATED",
    `Created report #${result.lastInsertRowid}`,
    req.ip
  );

  res.status(201).json({
    success: true,
    message: "Report created.",
    id: result.lastInsertRowid
  });
});

// Update report
app.put("/api/reports/:id", authenticateToken, (req, res) => {
  const id = Number(req.params.id);
  const { title, description, severity, status } = req.body || {};

  if (
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    !validText(title, 200) ||
    typeof description !== "string" ||
    description.length > 5000 ||
    !["low", "medium", "high", "critical"].includes(severity) ||
    !["open", "in_progress", "resolved", "closed"].includes(status)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid report information."
    });
  }

  const result = db.prepare(`
    UPDATE reports
    SET title = ?,
        description = ?,
        severity = ?,
        status = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    title.trim(),
    description.trim(),
    severity,
    status,
    id
  );

  if (result.changes === 0) {
    return res.status(404).json({
      success: false,
      message: "Report not found."
    });
  }

  logActivity(req.user.id, "REPORT_UPDATED", `Updated report #${id}`, req.ip);

  res.json({ success: true, message: "Report updated." });
});

// Delete report
app.delete("/api/reports/:id", authenticateToken, (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({
      success: false,
      message: "Invalid report ID."
    });
  }

  const result = db.prepare(
    "DELETE FROM reports WHERE id = ?"
  ).run(id);

  if (result.changes === 0) {
    return res.status(404).json({
      success: false,
      message: "Report not found."
    });
  }

  logActivity(req.user.id, "REPORT_DELETED", `Deleted report #${id}`, req.ip);

  res.json({ success: true, message: "Report deleted." });
});

// List users (administrator only)
app.get(
  "/api/users",
  authenticateToken,
  requireRole("admin"),
  (req, res) => {
    const users = db.prepare(`
      SELECT id, name, email, role, status, created_at
      FROM users
      ORDER BY id DESC
    `).all();

    res.json({ success: true, users });
  }
);

// Create user (administrator only)
app.post(
  "/api/users",
  authenticateToken,
  requireRole("admin"),
  (req, res) => {
    const { name, email, password, role = "analyst" } = req.body || {};

    if (
      !validText(name, 100) ||
      !validText(email, 254) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== "string" ||
      password.length < 10 ||
      password.length > 128 ||
      !["admin", "analyst", "viewer"].includes(role)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid user information. Password must be at least 10 characters."
      });
    }

    try {
      const hashedPassword = bcrypt.hashSync(password, 12);

      const result = db.prepare(`
        INSERT INTO users (name, email, password, role)
        VALUES (?, ?, ?, ?)
      `).run(name.trim(), email.trim().toLowerCase(), hashedPassword, role);

      logActivity(
        req.user.id,
        "USER_CREATED",
        `Created user #${result.lastInsertRowid}`,
        req.ip
      );

      res.status(201).json({
        success: true,
        message: "User created.",
        id: result.lastInsertRowid
      });
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        return res.status(409).json({
          success: false,
          message: "Email already exists."
        });
      }

      throw error;
    }
  }
);

// Delete user (administrator only)
app.delete(
  "/api/users/:id",
  authenticateToken,
  requireRole("admin"),
  (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID."
      });
    }

    if (id === req.user.id) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own account."
      });
    }

    const result = db.prepare(
      "DELETE FROM users WHERE id = ?"
    ).run(id);

    if (result.changes === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    logActivity(req.user.id, "USER_DELETED", `Deleted user #${id}`, req.ip);

    res.json({ success: true, message: "User deleted." });
  }
);

// Activity logs (administrator only)
app.get(
  "/api/logs",
  authenticateToken,
  requireRole("admin"),
  (req, res) => {
    const logs = db.prepare(`
      SELECT l.*, u.name AS user_name
      FROM activity_logs l
      LEFT JOIN users u ON l.user_id = u.id
      ORDER BY l.id DESC
      LIMIT 200
    `).all();

    res.json({ success: true, logs });
  }
);

// Threat Intelligence - URLhaus
app.get("/api/threat-intel", authenticateToken, async (req, res) => {
  const authKey = process.env.URLHAUS_AUTH_KEY;

  if (!authKey) {
    return res.status(503).json({
      success: false,
      message: "URLhaus API key is not configured."
    });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    let response;

    try {
      response = await fetch(
        "https://urlhaus-api.abuse.ch/v1/urls/recent/limit/50/",
        {
          method: "GET",
          headers: {
            "Auth-Key": authKey,
            "Accept": "application/json"
          },
          signal: controller.signal
        }
      );
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      return res.status(502).json({
        success: false,
        message: "Threat intelligence provider is unavailable."
      });
    }

    const data = await response.json();

    if (data.query_status !== "ok" || !Array.isArray(data.urls)) {
      return res.status(502).json({
        success: false,
        message: "Invalid response from URLhaus."
      });
    }

    const threats = data.urls.map(item => ({
      id: item.id,
      url: item.url,
      host: item.host,
      status: item.url_status,
      dateAdded: item.date_added,
      threat: item.threat,
      tags: Array.isArray(item.tags) ? item.tags : []
    }));

    res.json({
      success: true,
      source: "URLhaus",
      count: threats.length,
      threats
    });

  } catch (error) {
    console.error("Threat Intelligence error:", error.message);

    res.status(502).json({
      success: false,
      message: "Unable to retrieve threat intelligence."
    });
  }
});

// Serve React frontend
const path = require("path");

app.use(express.static(path.join(__dirname, "../dist")));

app.use((req, res, next) => {
  if (req.path === "/api" || req.path.startsWith("/api/")) {
    return next();
  }

  res.sendFile(path.join(__dirname, "../dist/index.html"));
});

// Not found
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found."
  });
});

// Error handler
app.use((error, req, res, next) => {
  console.error("Server error:", error.message);

  res.status(500).json({
    success: false,
    message: "Internal server error."
  });
});

app.listen(PORT, () => {
  console.log(`CYBERGUARD CLOUD API running at http://localhost:${PORT}`);
});
