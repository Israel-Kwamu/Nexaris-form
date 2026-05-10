import express from "express";
import { createServer as createViteServer } from "vite";
import cors from "cors";
import path from "path";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import fs from "fs/promises";

const JWT_SECRET = process.env.JWT_SECRET || "super-secret-key-for-dev";
const DB_FILE = path.join(process.cwd(), "database.json");

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware
  app.use(cors());
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // Debug middleware
  app.use((req, res, next) => {
    if (req.url.startsWith('/api')) {
      console.log(`${req.method} ${req.url}`);
    }
    next();
  });

  // Database Initialization (JSON file)
  const initDB = async () => {
    try {
      await fs.access(DB_FILE);
    } catch {
      const defaultData = {
        admins: [],
        leads: []
      };
      await fs.writeFile(DB_FILE, JSON.stringify(defaultData, null, 2));
    }

    const data = JSON.parse(await fs.readFile(DB_FILE, "utf-8"));

    // Seed default admin if it doesn't exist
    const adminEmail = "kwamuisrael@gmail.com";
    if (!data.admins.find((a: any) => a.email === adminEmail)) {
      const hashedPassword = await bcrypt.hash("Migration$1", 10);
      data.admins.push({
        id: Date.now(),
        email: adminEmail,
        password: hashedPassword
      });
      await fs.writeFile(DB_FILE, JSON.stringify(data, null, 2));
    }
  };

  await initDB();

  const getDB = async () => JSON.parse(await fs.readFile(DB_FILE, "utf-8"));
  const saveDB = async (data: any) => await fs.writeFile(DB_FILE, JSON.stringify(data, null, 2));

  // Auth Middleware
  const requireAdmin = (req: any, res: any, next: any) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "Unauthorized" });

    jwt.verify(token, JWT_SECRET, (err: any, decoded: any) => {
      if (err) return res.status(401).json({ error: "Invalid token" });
      req.adminId = decoded.id;
      next();
    });
  };

  // --- API Routes ---
  console.log("Registering API routes...");

  // Test Route
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  // Admin Login
  app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body;
    try {
      const db = await getDB();
      const admin = db.admins.find((a: any) => a.email === email);
      if (!admin) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const isMatch = await bcrypt.compare(password, admin.password);
      if (!isMatch) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const token = jwt.sign({ id: admin.id, email: admin.email }, JWT_SECRET, { expiresIn: '1d' });
      res.json({ token });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Submit Lead
  app.post("/api/leads", async (req, res) => {
    console.log("POST /api/leads - Received request", { 
      hasBody: !!req.body, 
      fullName: req.body?.fullName
    });
    try {
      const db = await getDB();
      const newLead = { 
        ...req.body, 
        fullName: req.body?.fullName || "Anonymous Client",
        id: Date.now(), 
        createdAt: new Date().toISOString(),
        status: 'new'
      };
      
      db.leads.push(newLead);
      await saveDB(db);

      console.log("POST /api/leads - Lead saved successfully", { id: newLead.id });
      res.status(201).json({ id: newLead.id, message: "Lead submitted" });
    } catch (error) {
      console.error("POST /api/leads - Error:", error);
      res.status(500).json({ error: "Internal processing error" });
    }
  });

  // Get Leads (Admin only, paginated & searchable)
  app.get("/api/leads", requireAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const search = (req.query.search as string) || '';
      
      const db = await getDB();
      let leads = db.leads;

      // Sort by descending createdAt
      leads.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      if (search) {
        const term = search.toLowerCase();
        leads = leads.filter((l: any) => 
          (l.fullName || '').toLowerCase().includes(term) ||
          (l.email || '').toLowerCase().includes(term) ||
          (l.businessName || '').toLowerCase().includes(term)
        );
      }

      const totalCount = leads.length;
      const offset = (page - 1) * limit;
      const paginatedLeads = leads.slice(offset, offset + limit);

      const stats = {
        total: db.leads.length,
        new: db.leads.filter((l: any) => !l.status || l.status === 'new').length,
        pending: db.leads.filter((l: any) => l.status === 'pending').length,
        completed: db.leads.filter((l: any) => l.status === 'completed').length,
        rejected: db.leads.filter((l: any) => l.status === 'rejected').length,
      };

      res.json({
        leads: paginatedLeads,
        total: totalCount,
        page,
        totalPages: Math.ceil(totalCount / limit),
        stats
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch leads" });
    }
  });


  // Update Lead Status
  app.patch("/api/leads/:id/status", async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    console.log(`PATCH /api/leads/${id}/status - Request status: ${status}`);

    try {
      const db = await getDB();
      const index = db.leads.findIndex((l: any) => l.id === parseInt(id));

      if (index === -1) {
        return res.status(404).json({ error: "Lead not found" });
      }

      db.leads[index].status = status;
      db.leads[index].updatedAt = new Date().toISOString();
      await saveDB(db);

      console.log(`PATCH /api/leads/${id}/status - Success`);
      res.json({ message: `Status updated to ${status}` });
    } catch (error) {
      console.error("PATCH /api/leads/status - Error:", error);
      res.status(500).json({ error: "Failed to update status" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(console.error);
