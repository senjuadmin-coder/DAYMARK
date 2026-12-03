// server.ts
import "dotenv/config";
import cors from "cors";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// server/routes/anchors.ts
import { Router } from "express";

// server/supabase.ts
import { createClient } from "@supabase/supabase-js";
function cleanEnv(value) {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes("your-project-ref") || trimmed.includes("your_publishable_key") || trimmed.includes("your_supabase_")) {
    return null;
  }
  return trimmed;
}
function getSupabaseConfigStatus() {
  const url = cleanEnv(process.env.SUPABASE_URL) || cleanEnv(process.env.VITE_SUPABASE_URL);
  const serviceRoleKey = cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY) || cleanEnv(process.env.SUPABASE_SECRET_KEY);
  const publishableKey = cleanEnv(process.env.SUPABASE_PUBLISHABLE_KEY) || cleanEnv(process.env.VITE_SUPABASE_PUBLISHABLE_KEY);
  const anonKey = cleanEnv(process.env.SUPABASE_ANON_KEY) || cleanEnv(process.env.VITE_SUPABASE_ANON_KEY);
  let activeKeySource = "none";
  if (serviceRoleKey) {
    activeKeySource = "service_role";
  } else if (publishableKey) {
    activeKeySource = "publishable";
  } else if (anonKey) {
    activeKeySource = "anon";
  }
  return {
    configured: Boolean(url && activeKeySource !== "none"),
    url,
    activeKeySource,
    hasPublishableKey: Boolean(publishableKey),
    hasAnonKey: Boolean(anonKey),
    hasServiceRoleKey: Boolean(serviceRoleKey)
  };
}
var cachedClient = null;
var cachedSignature = "";
function getSupabaseClient() {
  const status = getSupabaseConfigStatus();
  const key = cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY) || cleanEnv(process.env.SUPABASE_SECRET_KEY) || cleanEnv(process.env.SUPABASE_PUBLISHABLE_KEY) || cleanEnv(process.env.VITE_SUPABASE_PUBLISHABLE_KEY) || cleanEnv(process.env.SUPABASE_ANON_KEY) || cleanEnv(process.env.VITE_SUPABASE_ANON_KEY);
  if (!status.url || !key) {
    throw new Error(
      "Supabase is not configured. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY or SUPABASE_ANON_KEY in your .env file."
    );
  }
  const signature = `${status.url}:${key}`;
  if (!cachedClient || cachedSignature !== signature) {
    cachedClient = createClient(status.url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
    cachedSignature = signature;
  }
  return cachedClient;
}
function mapFolioRow(row) {
  return {
    id: row.id,
    indexLabel: row.index_label,
    title: row.title,
    subtitle: row.subtitle ?? "",
    category: row.category,
    brief: row.brief ?? "",
    status: row.status,
    updatedAt: row.updated_at
  };
}
function toFolioInsert(folio) {
  return {
    id: folio.id,
    index_label: folio.indexLabel,
    title: folio.title,
    subtitle: folio.subtitle ?? "",
    category: folio.category,
    brief: folio.brief ?? "",
    status: folio.status,
    updated_at: folio.updatedAt
  };
}
function mapTaskRow(row) {
  return {
    id: row.id,
    title: row.title,
    completed: Boolean(row.completed),
    completedAt: row.completed_at ?? void 0,
    date: row.date,
    priority: row.priority,
    category: row.category,
    folioId: row.folio_id ?? void 0,
    estimatedMinutes: Number(row.estimated_minutes ?? 30),
    scheduledTime: row.scheduled_time ?? void 0,
    notes: row.notes ?? "",
    subtasks: Array.isArray(row.subtasks) ? row.subtasks : [],
    focusSessions: Number(row.focus_sessions ?? 0),
    createdAt: row.created_at
  };
}
function toTaskInsert(task) {
  return {
    id: task.id,
    title: task.title,
    completed: Boolean(task.completed),
    completed_at: task.completedAt ?? null,
    date: task.date,
    priority: task.priority,
    category: task.category,
    folio_id: task.folioId ?? null,
    estimated_minutes: Number(task.estimatedMinutes ?? 30),
    scheduled_time: task.scheduledTime ?? null,
    notes: task.notes ?? "",
    subtasks: Array.isArray(task.subtasks) ? task.subtasks : [],
    focus_sessions: Number(task.focusSessions ?? 0),
    created_at: task.createdAt
  };
}
function mapAnchorRow(row) {
  return {
    id: row.id,
    date: row.date,
    time: row.time,
    endTime: row.end_time ?? void 0,
    title: row.title,
    location: row.location ?? void 0,
    completed: Boolean(row.completed)
  };
}
function toAnchorInsert(anchor) {
  return {
    id: anchor.id,
    date: anchor.date,
    time: anchor.time,
    end_time: anchor.endTime ?? null,
    title: anchor.title,
    location: anchor.location ?? null,
    completed: Boolean(anchor.completed)
  };
}
function mapDailyEntryRow(row) {
  return {
    date: row.date,
    intention: row.intention ?? "",
    reflection: row.reflection ?? "",
    promptIndex: Number(row.prompt_index ?? 0)
  };
}
function toDailyEntryInsert(entry) {
  return {
    date: entry.date,
    intention: entry.intention ?? "",
    reflection: entry.reflection ?? "",
    prompt_index: Number(entry.promptIndex ?? 0)
  };
}

// server/utils/http.ts
var ApiError = class extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
};
function requireSupabaseConfigured(_req, res, next) {
  const status = getSupabaseConfigStatus();
  if (!status.configured) {
    res.status(503).json({
      error: "Supabase is not configured on the backend",
      configured: false,
      hint: "Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY) in .env"
    });
    return;
  }
  next();
}
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
function handleSupabaseError(error) {
  if (error.code === "PGRST116") {
    throw new ApiError(404, "Record not found", error.details || error.message);
  }
  throw new ApiError(500, error.message || "Database error", error.details);
}

// server/routes/anchors.ts
var router = Router();
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    let query = supabase.from("anchors").select("*").order("date", { ascending: true }).order("time", { ascending: true });
    if (typeof req.query.date === "string" && req.query.date) {
      query = query.eq("date", req.query.date);
    }
    const { data, error } = await query;
    if (error) handleSupabaseError(error);
    res.json({ anchors: data.map(mapAnchorRow) });
  })
);
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("anchors").select("*").eq("id", req.params.id).single();
    if (error) handleSupabaseError(error);
    res.json({ anchor: mapAnchorRow(data) });
  })
);
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) {
      throw new ApiError(400, "Anchor title is required");
    }
    const todayIso = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const anchor = {
      id: typeof body.id === "string" && body.id.trim() ? body.id.trim() : `anc-${Date.now()}`,
      date: typeof body.date === "string" && body.date ? body.date : todayIso,
      time: typeof body.time === "string" && body.time ? body.time : "09:00",
      endTime: typeof body.endTime === "string" && body.endTime ? body.endTime : void 0,
      title,
      location: typeof body.location === "string" && body.location.trim() ? body.location.trim() : void 0,
      completed: Boolean(body.completed)
    };
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("anchors").insert(toAnchorInsert(anchor)).select("*").single();
    if (error) handleSupabaseError(error);
    res.status(201).json({ anchor: mapAnchorRow(data) });
  })
);
router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const updates = {};
    if (typeof body.date === "string") updates.date = body.date;
    if (typeof body.time === "string") updates.time = body.time;
    if (body.endTime !== void 0) updates.end_time = body.endTime || null;
    if (typeof body.title === "string") updates.title = body.title;
    if (body.location !== void 0) updates.location = body.location || null;
    if (typeof body.completed === "boolean") updates.completed = body.completed;
    if (Object.keys(updates).length === 0) {
      throw new ApiError(400, "No valid anchor fields provided for update");
    }
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("anchors").update(updates).eq("id", req.params.id).select("*").single();
    if (error) handleSupabaseError(error);
    res.json({ anchor: mapAnchorRow(data) });
  })
);
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("anchors").delete().eq("id", req.params.id).select("id").maybeSingle();
    if (error) handleSupabaseError(error);
    if (!data) {
      throw new ApiError(404, "Anchor not found");
    }
    res.json({ deleted: true, id: data.id });
  })
);
var anchors_default = router;

// server/routes/dailyEntries.ts
import { Router as Router2 } from "express";
var router2 = Router2();
router2.get(
  "/",
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("daily_entries").select("*").order("date", { ascending: false });
    if (error) handleSupabaseError(error);
    const dailyEntries = {};
    for (const row of data) {
      dailyEntries[row.date] = mapDailyEntryRow(row);
    }
    res.json({ dailyEntries });
  })
);
router2.get(
  "/:date",
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("daily_entries").select("*").eq("date", req.params.date).maybeSingle();
    if (error) handleSupabaseError(error);
    const entry = data ? mapDailyEntryRow(data) : {
      date: req.params.date,
      intention: "",
      reflection: "",
      promptIndex: 0
    };
    res.json({ entry });
  })
);
router2.put(
  "/:date",
  asyncHandler(async (req, res) => {
    const date = req.params.date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new ApiError(400, "Date parameter must be in YYYY-MM-DD format");
    }
    const body = req.body ?? {};
    const supabase = getSupabaseClient();
    const { data: existing, error: fetchError } = await supabase.from("daily_entries").select("*").eq("date", date).maybeSingle();
    if (fetchError) handleSupabaseError(fetchError);
    const base = existing ? mapDailyEntryRow(existing) : { date, intention: "", reflection: "", promptIndex: 0 };
    const merged = {
      date,
      intention: typeof body.intention === "string" ? body.intention : base.intention,
      reflection: typeof body.reflection === "string" ? body.reflection : base.reflection,
      promptIndex: typeof body.promptIndex === "number" && body.promptIndex >= 0 ? Math.floor(body.promptIndex) : base.promptIndex
    };
    const { data, error } = await supabase.from("daily_entries").upsert(toDailyEntryInsert(merged), { onConflict: "date" }).select("*").single();
    if (error) handleSupabaseError(error);
    res.json({ entry: mapDailyEntryRow(data) });
  })
);
router2.delete(
  "/:date",
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("daily_entries").delete().eq("date", req.params.date).select("date").maybeSingle();
    if (error) handleSupabaseError(error);
    if (!data) {
      throw new ApiError(404, "Daily entry not found");
    }
    res.json({ deleted: true, date: data.date });
  })
);
var dailyEntries_default = router2;

// server/routes/folios.ts
import { Router as Router3 } from "express";
var router3 = Router3();
var VALID_CATEGORIES = /* @__PURE__ */ new Set([
  "Editorial",
  "Studio",
  "Research",
  "Personal",
  "Correspondence"
]);
var VALID_STATUSES = /* @__PURE__ */ new Set(["Active", "In Review", "Archived"]);
router3.get(
  "/",
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    let query = supabase.from("folios").select("*").order("index_label", { ascending: true });
    const { category, status } = req.query;
    if (typeof category === "string" && VALID_CATEGORIES.has(category)) {
      query = query.eq("category", category);
    }
    if (typeof status === "string" && VALID_STATUSES.has(status)) {
      query = query.eq("status", status);
    }
    const { data, error } = await query;
    if (error) handleSupabaseError(error);
    res.json({ folios: data.map(mapFolioRow) });
  })
);
router3.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("folios").select("*").eq("id", req.params.id).single();
    if (error) handleSupabaseError(error);
    res.json({ folio: mapFolioRow(data) });
  })
);
router3.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) {
      throw new ApiError(400, "Folio title is required");
    }
    const supabase = getSupabaseClient();
    let indexLabel = typeof body.indexLabel === "string" && body.indexLabel.trim() ? body.indexLabel.trim() : "";
    if (!indexLabel) {
      const { count, error: countError } = await supabase.from("folios").select("id", { count: "exact", head: true });
      if (countError) handleSupabaseError(countError);
      const nextNum = String((count ?? 0) + 1).padStart(2, "0");
      indexLabel = `Folio ${nextNum}`;
    }
    const todayIso = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const folio = {
      id: typeof body.id === "string" && body.id.trim() ? body.id.trim() : `folio-${Date.now()}`,
      indexLabel,
      title,
      subtitle: typeof body.subtitle === "string" && body.subtitle.trim() ? body.subtitle.trim() : "Working monograph & task ledger",
      category: VALID_CATEGORIES.has(body.category) ? body.category : "Editorial",
      brief: typeof body.brief === "string" && body.brief.trim() ? body.brief.trim() : "Document scope, editorial standards, and milestone commitments.",
      status: VALID_STATUSES.has(body.status) ? body.status : "Active",
      updatedAt: typeof body.updatedAt === "string" && body.updatedAt ? body.updatedAt : todayIso
    };
    const { data, error } = await supabase.from("folios").insert(toFolioInsert(folio)).select("*").single();
    if (error) handleSupabaseError(error);
    res.status(201).json({ folio: mapFolioRow(data) });
  })
);
router3.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const updates = {
      updated_at: typeof body.updatedAt === "string" && body.updatedAt ? body.updatedAt : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)
    };
    if (typeof body.indexLabel === "string") updates.index_label = body.indexLabel;
    if (typeof body.title === "string") updates.title = body.title;
    if (typeof body.subtitle === "string") updates.subtitle = body.subtitle;
    if (VALID_CATEGORIES.has(body.category)) updates.category = body.category;
    if (typeof body.brief === "string") updates.brief = body.brief;
    if (VALID_STATUSES.has(body.status)) updates.status = body.status;
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("folios").update(updates).eq("id", req.params.id).select("*").single();
    if (error) handleSupabaseError(error);
    res.json({ folio: mapFolioRow(data) });
  })
);
router3.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("folios").delete().eq("id", req.params.id).select("id").maybeSingle();
    if (error) handleSupabaseError(error);
    if (!data) {
      throw new ApiError(404, "Folio not found");
    }
    res.json({ deleted: true, id: data.id });
  })
);
var folios_default = router3;

// server/routes/tasks.ts
import { Router as Router4 } from "express";
var router4 = Router4();
var VALID_CATEGORIES2 = /* @__PURE__ */ new Set([
  "Editorial",
  "Studio",
  "Research",
  "Personal",
  "Correspondence"
]);
var VALID_PRIORITIES = /* @__PURE__ */ new Set(["primary", "standard"]);
router4.get(
  "/",
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    let query = supabase.from("tasks").select("*").order("created_at", { ascending: false });
    const { date, folioId, completed, priority, category } = req.query;
    if (typeof date === "string" && date) {
      query = query.eq("date", date);
    }
    if (typeof folioId === "string" && folioId) {
      query = query.eq("folio_id", folioId);
    }
    if (completed === "true" || completed === "false") {
      query = query.eq("completed", completed === "true");
    }
    if (typeof priority === "string" && VALID_PRIORITIES.has(priority)) {
      query = query.eq("priority", priority);
    }
    if (typeof category === "string" && VALID_CATEGORIES2.has(category)) {
      query = query.eq("category", category);
    }
    const { data, error } = await query;
    if (error) handleSupabaseError(error);
    res.json({ tasks: data.map(mapTaskRow) });
  })
);
router4.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("tasks").select("*").eq("id", req.params.id).single();
    if (error) handleSupabaseError(error);
    res.json({ task: mapTaskRow(data) });
  })
);
router4.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) {
      throw new ApiError(400, "Task title is required");
    }
    const todayIso = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const task = {
      id: typeof body.id === "string" && body.id.trim() ? body.id.trim() : `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      completed: Boolean(body.completed),
      completedAt: typeof body.completedAt === "string" && body.completedAt ? body.completedAt : void 0,
      date: typeof body.date === "string" && body.date ? body.date : todayIso,
      priority: VALID_PRIORITIES.has(body.priority) ? body.priority : "standard",
      category: VALID_CATEGORIES2.has(body.category) ? body.category : "Editorial",
      folioId: typeof body.folioId === "string" && body.folioId ? body.folioId : void 0,
      estimatedMinutes: typeof body.estimatedMinutes === "number" && body.estimatedMinutes >= 0 ? Math.round(body.estimatedMinutes) : 30,
      scheduledTime: typeof body.scheduledTime === "string" && body.scheduledTime ? body.scheduledTime : void 0,
      notes: typeof body.notes === "string" ? body.notes : "",
      subtasks: Array.isArray(body.subtasks) ? body.subtasks : [],
      focusSessions: typeof body.focusSessions === "number" && body.focusSessions >= 0 ? Math.round(body.focusSessions) : 0,
      createdAt: typeof body.createdAt === "string" && body.createdAt ? body.createdAt : todayIso
    };
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("tasks").insert(toTaskInsert(task)).select("*").single();
    if (error) handleSupabaseError(error);
    res.status(201).json({ task: mapTaskRow(data) });
  })
);
router4.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const updates = {};
    if (typeof body.title === "string") updates.title = body.title;
    if (typeof body.completed === "boolean") {
      updates.completed = body.completed;
      if (body.completed && body.completedAt === void 0) {
        updates.completed_at = (/* @__PURE__ */ new Date()).toISOString();
      } else if (!body.completed && body.completedAt === void 0) {
        updates.completed_at = null;
      }
    }
    if (body.completedAt !== void 0) {
      updates.completed_at = body.completedAt || null;
    }
    if (typeof body.date === "string") updates.date = body.date;
    if (VALID_PRIORITIES.has(body.priority)) updates.priority = body.priority;
    if (VALID_CATEGORIES2.has(body.category)) updates.category = body.category;
    if (body.folioId !== void 0) updates.folio_id = body.folioId || null;
    if (typeof body.estimatedMinutes === "number") {
      updates.estimated_minutes = Math.max(0, Math.round(body.estimatedMinutes));
    }
    if (body.scheduledTime !== void 0) {
      updates.scheduled_time = body.scheduledTime || null;
    }
    if (typeof body.notes === "string") updates.notes = body.notes;
    if (Array.isArray(body.subtasks)) updates.subtasks = body.subtasks;
    if (typeof body.focusSessions === "number") {
      updates.focus_sessions = Math.max(0, Math.round(body.focusSessions));
    }
    if (Object.keys(updates).length === 0) {
      throw new ApiError(400, "No valid task fields provided for update");
    }
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("tasks").update(updates).eq("id", req.params.id).select("*").single();
    if (error) handleSupabaseError(error);
    res.json({ task: mapTaskRow(data) });
  })
);
router4.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from("tasks").delete().eq("id", req.params.id).select("id").maybeSingle();
    if (error) handleSupabaseError(error);
    if (!data) {
      throw new ApiError(404, "Task not found");
    }
    res.json({ deleted: true, id: data.id });
  })
);
var tasks_default = router4;

// server/routes/workspace.ts
import { Router as Router5 } from "express";

// src/utils/dateUtils.ts
function toISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function parseISODate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function addDays(iso, delta) {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + delta);
  return toISODate(d);
}

// src/data/seedData.ts
function createSeedData(baseTodayIso = toISODate(/* @__PURE__ */ new Date())) {
  const yesterday = addDays(baseTodayIso, -1);
  const twoDaysAgo = addDays(baseTodayIso, -2);
  const tomorrow = addDays(baseTodayIso, 1);
  const dayAfter = addDays(baseTodayIso, 2);
  const folios = [
    {
      id: "folio-01",
      indexLabel: "Folio 01",
      title: "Autumn Broadsheet Edition",
      subtitle: "Print layout & typographic proofing for Issue 14",
      category: "Editorial",
      brief: "Finalize the 24-page monograph spread, balance Playfair Display column leads against caption margins, and sign off on uncoated vellum paper stock proofs with the press.",
      status: "Active",
      updatedAt: baseTodayIso
    },
    {
      id: "folio-02",
      indexLabel: "Folio 02",
      title: "Kyoto Pavilion Archive",
      subtitle: "Spatial documentation & joinery drawings",
      category: "Studio",
      brief: "Catalog timber elevation sketches, annotate cedar beam tolerances, and prepare the presentation dossier for Friday\u2019s architectural review.",
      status: "Active",
      updatedAt: yesterday
    },
    {
      id: "folio-03",
      indexLabel: "Folio 03",
      title: "Swiss Grid & Counter-Space",
      subtitle: "Historical essay & footnote citations",
      category: "Research",
      brief: "Synthesize mid-century Basel typesetting notebooks and verify bibliographic citations before peer editorial read-through.",
      status: "In Review",
      updatedAt: twoDaysAgo
    },
    {
      id: "folio-04",
      indexLabel: "Folio 04",
      title: "Quiet Reading Ledger",
      subtitle: "Winter essays, correspondence & slower habits",
      category: "Personal",
      brief: "Maintain a deliberate evening reading cadence free of glowing screens\u2014capturing marginalia by hand and transcribing weekly keepers.",
      status: "Active",
      updatedAt: baseTodayIso
    }
  ];
  const tasks = [
    {
      id: "task-1",
      title: "Approve uncoated vellum press proofs for Issue 14 cover spread",
      completed: false,
      date: baseTodayIso,
      priority: "primary",
      category: "Editorial",
      folioId: "folio-01",
      estimatedMinutes: 45,
      scheduledTime: "09:30",
      notes: "Check vermilion ink density on the 120gsm cotton sheet under north window light before signing press ticket.",
      subtasks: [
        { id: "st-1", title: "Inspect spine fold alignment", completed: true },
        { id: "st-2", title: "Verify Playfair Display headline kerning", completed: true },
        { id: "st-3", title: "Sign press release slip", completed: false }
      ],
      focusSessions: 1,
      createdAt: yesterday
    },
    {
      id: "task-2",
      title: "Draft section elevation notes for Kyoto cedar joinery dossier",
      completed: false,
      date: baseTodayIso,
      priority: "primary",
      category: "Studio",
      folioId: "folio-02",
      estimatedMinutes: 60,
      scheduledTime: "11:00",
      notes: "Focus on mortise tolerances and acoustic baffling details along the east gallery wall.",
      subtasks: [
        { id: "st-4", title: "Measure 1:20 detail sheet", completed: true },
        { id: "st-5", title: "Annotate moisture clearance notes", completed: false }
      ],
      focusSessions: 2,
      createdAt: yesterday
    },
    {
      id: "task-3",
      title: "Verify bibliographic citations in Basel Typesetting essay",
      completed: true,
      completedAt: `${baseTodayIso}T08:40:00`,
      date: baseTodayIso,
      priority: "standard",
      category: "Research",
      folioId: "folio-03",
      estimatedMinutes: 30,
      scheduledTime: "08:15",
      notes: "Cross-checked Emil Ruder and Josef M\xFCller-Brockmann page references against 1967 first edition.",
      subtasks: [],
      focusSessions: 1,
      createdAt: twoDaysAgo
    },
    {
      id: "task-4",
      title: "Send annotated reading list & linen swatches to Clara",
      completed: false,
      date: baseTodayIso,
      priority: "standard",
      category: "Correspondence",
      folioId: "folio-01",
      estimatedMinutes: 20,
      scheduledTime: "14:30",
      notes: "Include bookbinder contact in Antwerp and swatch numbers #14 and #19.",
      subtasks: [],
      focusSessions: 0,
      createdAt: baseTodayIso
    },
    {
      id: "task-5",
      title: "Transcribe handwritten marginalia from Tanizaki essay",
      completed: false,
      date: baseTodayIso,
      priority: "standard",
      category: "Personal",
      folioId: "folio-04",
      estimatedMinutes: 25,
      scheduledTime: "17:30",
      notes: "Pull three quotes on indirect daylight and paper patina into Folio 04.",
      subtasks: [],
      focusSessions: 0,
      createdAt: baseTodayIso
    },
    {
      id: "task-6",
      title: "Curate archival photography plates for winter monograph index",
      completed: false,
      date: tomorrow,
      priority: "primary",
      category: "Editorial",
      folioId: "folio-01",
      estimatedMinutes: 50,
      scheduledTime: "10:00",
      notes: "Select 8 silver-gelatin contact sheets with balanced mid-tone contrast.",
      subtasks: [],
      focusSessions: 0,
      createdAt: baseTodayIso
    },
    {
      id: "task-7",
      title: "Prepare studio desk layout for Friday client walkthrough",
      completed: false,
      date: tomorrow,
      priority: "standard",
      category: "Studio",
      folioId: "folio-02",
      estimatedMinutes: 35,
      scheduledTime: "15:00",
      notes: "Pin A1 elevation drawings and set physical timber samples along the drafting table.",
      subtasks: [],
      focusSessions: 0,
      createdAt: baseTodayIso
    },
    {
      id: "task-8",
      title: "Review final galleys for Issue 14 colophon & credits",
      completed: false,
      date: dayAfter,
      priority: "primary",
      category: "Editorial",
      folioId: "folio-01",
      estimatedMinutes: 40,
      scheduledTime: "09:30",
      notes: "Confirm contributor spellings and paper mill colophon wording.",
      subtasks: [],
      focusSessions: 0,
      createdAt: baseTodayIso
    },
    {
      id: "task-9",
      title: "Calibrate margin rules for broadsheet desktop grid",
      completed: true,
      completedAt: `${yesterday}T16:20:00`,
      date: yesterday,
      priority: "primary",
      category: "Studio",
      folioId: "folio-01",
      estimatedMinutes: 45,
      scheduledTime: "14:00",
      notes: "Locked 3-column reference rail paired with 9-column editorial work studio.",
      subtasks: [],
      focusSessions: 2,
      createdAt: twoDaysAgo
    },
    {
      id: "task-10",
      title: "Catalog 1958 Swiss typography pamphlets in studio cabinet",
      completed: true,
      completedAt: `${twoDaysAgo}T17:10:00`,
      date: twoDaysAgo,
      priority: "standard",
      category: "Research",
      folioId: "folio-03",
      estimatedMinutes: 50,
      scheduledTime: "15:30",
      notes: "Filed chronologically in acid-free archival sleeves.",
      subtasks: [],
      focusSessions: 1,
      createdAt: twoDaysAgo
    }
  ];
  const anchors = [
    {
      id: "anc-1",
      date: baseTodayIso,
      time: "08:30",
      endTime: "09:15",
      title: "Morning Press Review & Espresso",
      location: "North Table",
      completed: true
    },
    {
      id: "anc-2",
      date: baseTodayIso,
      time: "10:30",
      endTime: "11:00",
      title: "Bindery Proof Call with Henrik",
      location: "Studio Line",
      completed: false
    },
    {
      id: "anc-3",
      date: baseTodayIso,
      time: "13:00",
      endTime: "14:00",
      title: "Unplugged Midday Walk & Lunch",
      location: "Botanical Courtyard",
      completed: false
    },
    {
      id: "anc-4",
      date: baseTodayIso,
      time: "16:00",
      endTime: "16:45",
      title: "Kyoto Dossier Peer Critique",
      location: "Drafting Room B",
      completed: false
    },
    {
      id: "anc-5",
      date: tomorrow,
      time: "11:00",
      endTime: "12:00",
      title: "Paper Mill Sample Inspection",
      location: "Studio Table",
      completed: false
    }
  ];
  const dailyEntries = {
    [baseTodayIso]: {
      date: baseTodayIso,
      intention: "Protect the morning hours for unhurried press proofing and clear structural decisions.",
      reflection: "Started early with strong clarity on the Basel essay citations. Keep the afternoon correspondence concise so the Kyoto elevation notes finish before dusk.",
      promptIndex: 0
    },
    [yesterday]: {
      date: yesterday,
      intention: "Establish quiet proportion across the broadsheet layout before adding details.",
      reflection: "Locking the 1px bone hairline divisions made every section breathe naturally. Removing extra borders cleared half the visual noise.",
      promptIndex: 1
    },
    [twoDaysAgo]: {
      date: twoDaysAgo,
      intention: "Catalog physical source pamphlets before drafting the historical footnotes.",
      reflection: "Touch-first archival sorting revealed two forgotten essays that strengthened the opening thesis.",
      promptIndex: 2
    }
  };
  return { folios, tasks, anchors, dailyEntries };
}

// server/routes/workspace.ts
var router5 = Router5();
async function fetchFullWorkspace() {
  const supabase = getSupabaseClient();
  const [foliosRes, tasksRes, anchorsRes, entriesRes] = await Promise.all([
    supabase.from("folios").select("*").order("index_label", { ascending: true }),
    supabase.from("tasks").select("*").order("created_at", { ascending: false }),
    supabase.from("anchors").select("*").order("date", { ascending: true }).order("time", { ascending: true }),
    supabase.from("daily_entries").select("*").order("date", { ascending: false })
  ]);
  if (foliosRes.error) handleSupabaseError(foliosRes.error);
  if (tasksRes.error) handleSupabaseError(tasksRes.error);
  if (anchorsRes.error) handleSupabaseError(anchorsRes.error);
  if (entriesRes.error) handleSupabaseError(entriesRes.error);
  const dailyEntries = {};
  for (const row of entriesRes.data ?? []) {
    dailyEntries[row.date] = mapDailyEntryRow(row);
  }
  return {
    folios: (foliosRes.data ?? []).map(mapFolioRow),
    tasks: (tasksRes.data ?? []).map(mapTaskRow),
    anchors: (anchorsRes.data ?? []).map(mapAnchorRow),
    dailyEntries
  };
}
router5.get(
  "/",
  asyncHandler(async (req, res) => {
    let workspace = await fetchFullWorkspace();
    const isEmpty = workspace.folios.length === 0 && workspace.tasks.length === 0 && workspace.anchors.length === 0 && Object.keys(workspace.dailyEntries).length === 0;
    if (isEmpty && req.query.seedIfEmpty !== "false") {
      const todayIso = typeof req.query.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.today) ? req.query.today : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      await seedDatabase(todayIso);
      workspace = await fetchFullWorkspace();
    }
    res.json(workspace);
  })
);
async function seedDatabase(baseTodayIso) {
  const seed = createSeedData(baseTodayIso);
  const supabase = getSupabaseClient();
  const foliosRes = await supabase.from("folios").upsert(seed.folios.map(toFolioInsert), { onConflict: "id" });
  if (foliosRes.error) handleSupabaseError(foliosRes.error);
  const tasksRes = await supabase.from("tasks").upsert(seed.tasks.map(toTaskInsert), { onConflict: "id" });
  if (tasksRes.error) handleSupabaseError(tasksRes.error);
  const anchorsRes = await supabase.from("anchors").upsert(seed.anchors.map(toAnchorInsert), { onConflict: "id" });
  if (anchorsRes.error) handleSupabaseError(anchorsRes.error);
  const entriesRes = await supabase.from("daily_entries").upsert(Object.values(seed.dailyEntries).map(toDailyEntryInsert), {
    onConflict: "date"
  });
  if (entriesRes.error) handleSupabaseError(entriesRes.error);
}
router5.post(
  "/seed",
  asyncHandler(async (req, res) => {
    const todayIso = typeof req.body?.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.body.today) ? req.body.today : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    await seedDatabase(todayIso);
    const workspace = await fetchFullWorkspace();
    res.status(201).json({ seeded: true, ...workspace });
  })
);
var workspace_default = router5;

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
function createApp() {
  const app = express();
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",") : true,
      credentials: true
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.get("/api/health", async (_req, res) => {
    const config = getSupabaseConfigStatus();
    let connected = false;
    let dbError = null;
    if (config.configured) {
      try {
        const supabase = getSupabaseClient();
        const { error } = await supabase.from("folios").select("id", { count: "exact", head: true });
        if (error) {
          dbError = error.message;
        } else {
          connected = true;
        }
      } catch (err) {
        dbError = err instanceof Error ? err.message : "Unknown Supabase error";
      }
    }
    res.json({
      status: "ok",
      supabase: {
        configured: config.configured,
        connected,
        activeKeySource: config.activeKeySource,
        hasPublishableKey: config.hasPublishableKey,
        hasAnonKey: config.hasAnonKey,
        hasServiceRoleKey: config.hasServiceRoleKey,
        error: dbError
      }
    });
  });
  app.get("/api/config", (_req, res) => {
    const config = getSupabaseConfigStatus();
    res.json({
      supabaseUrl: config.url,
      publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || null,
      anonKey: process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || null,
      configured: config.configured
    });
  });
  app.use("/api/workspace", requireSupabaseConfigured, workspace_default);
  app.use("/api/tasks", requireSupabaseConfigured, tasks_default);
  app.use("/api/folios", requireSupabaseConfigured, folios_default);
  app.use("/api/anchors", requireSupabaseConfigured, anchors_default);
  app.use("/api/daily-entries", requireSupabaseConfigured, dailyEntries_default);
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found" });
  });
  const distDir = path.resolve(__dirname, "dist");
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }
  app.use((err, _req, res, _next) => {
    if (err instanceof ApiError) {
      res.status(err.status).json({
        error: err.message,
        details: err.details
      });
      return;
    }
    const message = err instanceof Error ? err.message : "Internal server error";
    console.error("[Daymark API Error]", err);
    res.status(500).json({ error: message });
  });
  return app;
}
var isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectRun) {
  const port = Number(process.env.PORT || 3001);
  const app = createApp();
  app.listen(port, () => {
    const status = getSupabaseConfigStatus();
    console.log(
      `[Daymark Backend] listening on http://localhost:${port} (Supabase configured: ${status.configured}, key source: ${status.activeKeySource})`
    );
  });
}
export {
  createApp
};
