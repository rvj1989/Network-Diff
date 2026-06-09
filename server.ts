import express, { Request, Response, NextFunction } from "express";
import path from "path";
import multer from "multer";
import { createServer as createViteServer } from "vite";
import * as diff from "diff";
import { GoogleGenAI } from "@google/genai";
import winston from "winston";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { v4 as uuidv4 } from "uuid";
import { createClient, Client } from "@libsql/client";
import NodeCache from "node-cache";

// Type augmentations for Express
declare global {
  namespace Express {
    interface Request {
      reqId: string;
      user?: { id: string; role: string };
    }
  }
}

// ==========================================
// 1. Error Tracking & Logs (Legendary Coverage)
// ==========================================
const logger = winston.createLogger({
  level: "info",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: "network-config-analyzer", env: process.env.NODE_ENV || 'development' },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message, reqId, stack }) => {
          return `[${timestamp}] ${level}: ${reqId ? `[${reqId}] ` : ''}${message} ${stack || ''}`;
        })
      ),
    }),
  ],
});

// ==========================================
// 2. Database & Storage (SQLite POC Spec)
// ==========================================
let db: Client;
async function initializeDB() {
  db = createClient({
    url: "file:database.sqlite",
  });

  await db.execute(`
    CREATE TABLE IF NOT EXISTS analyses (
      id TEXT PRIMARY KEY,
      old_filename TEXT,
      new_filename TEXT,
      patch TEXT,
      analysis TEXT,
      risk_severity TEXT,
      created_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  logger.info("SQLite Database initialized with Schema.");
}

// ==========================================
// 3. Caching (High Performance Idempotency)
// ==========================================
const diffCache = new NodeCache({ stdTTL: 3600, checkperiod: 600 }); // 1 hour TTL

// ==========================================
// 4. Client Instantiation
// ==========================================
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("CRITICAL: GEMINI_API_KEY environment variable is missing. Halting AI process.");
  }
  return new GoogleGenAI({ apiKey });
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Initialize Data Persistence Tier
  await initializeDB();

  // ==========================================
  // 5. Security & RLS (Helmet, CORS)
  // ==========================================
  app.set("trust proxy", 1); // Trust first proxy for rate limiting behind load balancers
  app.use(helmet({
    contentSecurityPolicy: false, // Disabled for Vite development HMR/eval
    crossOriginEmbedderPolicy: false
  }));
  app.use(cors());
  app.use(express.json({ limit: "10mb" }));

  // ==========================================
  // 6. Rate Limiting (DDoS & Abuse Protection)
  // ==========================================
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per windowMs
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests from this IP, please try again after 15 minutes." },
    handler: (req, res, next, options) => {
      logger.warn(`Rate limit exceeded for IP: ${req.ip}`);
      res.status(options.statusCode).json(options.message);
    }
  });

  // ==========================================
  // 7. Request Tracing & Simulated Auth
  // ==========================================
  app.use((req, res, next) => {
    req.reqId = uuidv4();
    // Simulate Auth JWT Token decoding
    req.user = { id: "admin-user", role: "Network_Admin" }; 
    const start = Date.now();
    res.on("finish", () => {
      const duration = Date.now() - start;
      logger.info(`${req.method} ${req.url} ${res.statusCode} - ${duration}ms`, {
        reqId: req.reqId,
        method: req.method,
        url: req.url,
        ip: req.ip,
        status: res.statusCode,
        duration,
        user: req.user?.id
      });
    });
    next();
  });

  // Healthcheck for Load Balancing & Availability
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString(), db_connected: !!db });
  });

  // Upload memory limit
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  });

  // ==========================================
  // 8. Core APIs & Backend Logic
  // ==========================================
  app.post(
    "/api/analyze-diff",
    apiLimiter,
    upload.fields([{ name: "oldConfig", maxCount: 1 }, { name: "newConfig", maxCount: 1 }]),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const files = req.files as { [fieldname: string]: Express.Multer.File[] };
        const oldFile = files["oldConfig"]?.[0];
        const newFile = files["newConfig"]?.[0];

        if (!oldFile || !newFile) {
          logger.warn("Validation Error: Missing configuration files", { reqId: req.reqId });
          res.status(400).json({ error: "Both oldConfig and newConfig text files are required." });
          return;
        }

        const oldText = oldFile.buffer.toString("utf-8");
        const newText = newFile.buffer.toString("utf-8");
        
        // Cache Key generation
        const cacheKey = `diff_${Buffer.from(oldText).toString('base64').substring(0, 50)}_${Buffer.from(newText).toString('base64').substring(0, 50)}`;
        
        const cachedResult = diffCache.get(cacheKey);
        if (cachedResult) {
          logger.info("Serving diff analysis from Cache", { reqId: req.reqId, cacheKey });
          res.json(cachedResult);
          return;
        }

        const patchDiff = diff.createTwoFilesPatch(
          oldFile.originalname || "oldConfig.txt",
          newFile.originalname || "newConfig.txt",
          oldText,
          newText
        );

        logger.info("Generated diff. Prompting AI Agent...", { reqId: req.reqId, diffLength: patchDiff.length });

        const ai = getGeminiClient();
        const systemInstruction = `You are an elite, highly vigilant Network Security Review-Agent.
Your job is to review a given unified diff of two network configuration files.
Generate a production-ready 'Approval Pack' intended for CAB (Change Advisory Boards).

STRICT MANDATORY FORMAT (Markdown):
# Network Configuration Change Approval Pack

## 1. Executive Summary
Give a 2-3 sentence overview.

## 2. Plain English Diff Review
A bulleted list translating the technical diff.

## 3. Operational & Security Risks
Identify the impacts (ACLs, Routes, Peers).

## 4. Final Risk Severity Score
Output EXACTLY one of the following on a single line:
**Severity:** [🟢 Low / 🟡 Medium / 🔴 High / 🚨 Critical]
Briefly justify this score in 1 sentence.`;

        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: "Here is the diff:\\n\\n" + patchDiff,
          config: { systemInstruction }
        });

        const resultText = response.text || "No response generated.";
        
        // Extract Severity for metadata
        const severityMatch = resultText.match(/\\*\\*Severity:\\*\\* \\[(.*?)\\]/);
        const extractedSeverity = severityMatch ? severityMatch[1] : "Unknown";

        const analysisId = uuidv4();

        // Database persistence (Automated Auditing)
        await db.execute({
          sql: `INSERT INTO analyses (id, old_filename, new_filename, patch, analysis, risk_severity, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [analysisId, oldFile.originalname || 'oldConfig', newFile.originalname || 'newConfig', patchDiff, resultText, extractedSeverity, req.user?.id || 'anonymous']
        });

        const payload = {
          id: analysisId,
          patch: patchDiff,
          analysis: resultText,
          severity: extractedSeverity,
          cached: false
        };

        diffCache.set(cacheKey, { ...payload, cached: true });

        logger.info("Gemini analysis complete and saved to audit DB.", { reqId: req.reqId, analysisId });
        res.json(payload);
      } catch (error: any) {
        next(error); // Route to global error handler
      }
    }
  );

  app.get("/api/history", async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Return history sorted by newest
      const history = await db.execute(`SELECT id, old_filename, new_filename, risk_severity, created_at, created_by FROM analyses ORDER BY created_at DESC LIMIT 50`);
      res.json({ history: history.rows });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/history/:id", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const record = await db.execute({
        sql: `SELECT * FROM analyses WHERE id = ?`,
        args: [req.params.id]
      });
      if (record.rows.length === 0) {
        res.status(404).json({ error: "Record not found" });
        return;
      }
      res.json(record.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  // Catch-all for undefined API routes before forwarding to SPA
  app.all("/api/*", (req: Request, res: Response) => {
    res.status(404).json({ error: "API route not found" });
  });

  // Global Error Handler
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    logger.error("Unhandled API Exception", { reqId: req.reqId, message: err.message, stack: err.stack });
    
    // Specifically handle Gemini API errors
    const errorCode = err.status || err.code || err.statusCode;
    
    if (errorCode === 429) {
      res.status(429).json({
        error: "Quota Exceeded",
        message: "We're currently hitting AI API limits. Please wait a few seconds and try again.",
        reqId: req.reqId
      });
      return;
    }

    if (errorCode === 503) {
      res.status(503).json({
        error: "Service Unavailable",
        message: "The AI analysis engine is currently busy. Please try again in 15 seconds.",
        reqId: req.reqId
      });
      return;
    }

    res.status(errorCode || 500).json({
      error: "Internal Server Error",
      reqId: req.reqId,
      message: process.env.NODE_ENV === "development" ? err.message : "An unexpected error occurred. Please contact IT support."
    });
  });

  // ==========================================
  // 9. Vite SPA Middleware / Static Serving
  // ==========================================
  if (process.env.NODE_ENV !== "production") {
    logger.info("Attaching Vite middleware for development");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    logger.info("Serving static dist/ build for production");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get(["*", "/*", "*all"], (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // ==========================================
  // 10. Start Server & Graceful Shutdown
  // ==========================================
  const server = app.listen(PORT, "0.0.0.0", () => {
    logger.info(`Server running securely on http://0.0.0.0:${PORT}`);
  });

  // Graceful shutdown protocol (Availability & Recovery)
  const gracefulShutdown = async (signal: string) => {
    logger.warn(`Received ${signal}. Gracefully shutting down...`);
    server.close(async () => {
      logger.info("HTTP server closed.");
      if (db) {
        db.close();
        logger.info("SQLite connection closed.");
      }
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));
}

startServer().catch((err) => {
  logger.error("Failed to start server", { stack: err.stack });
  process.exit(1);
});
