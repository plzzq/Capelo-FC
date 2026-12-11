import { db } from "@/db";
import { auditLogs, securityAlerts } from "@/db/schema";

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const bucket = rateBuckets.get(key);

  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1 };
  }

  bucket.count += 1;
  if (bucket.count > maxRequests) {
    return { allowed: false, remaining: 0 };
  }
  return { allowed: true, remaining: maxRequests - bucket.count };
}

export async function recordAuditLog(params: {
  actorId?: string | null;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId: string | number;
  beforeData?: unknown;
  afterData?: unknown;
  ipAddress?: string;
}): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actorId: params.actorId ?? null,
      actorEmail: params.actorEmail ?? "system",
      action: params.action,
      entityType: params.entityType,
      entityId: String(params.entityId),
      beforeData: params.beforeData ?? null,
      afterData: params.afterData ?? null,
      ipAddress: params.ipAddress ?? "server",
    });
  } catch (err) {
    console.error("[auditLog] Failed to record audit entry:", err);
  }
}

export async function recordSecurityAlert(params: {
  userId?: string | null;
  severity: "low" | "medium" | "high";
  ruleCode: string;
  description: string;
}): Promise<void> {
  try {
    await db.insert(securityAlerts).values({
      userId: params.userId ?? null,
      severity: params.severity,
      ruleCode: params.ruleCode,
      description: params.description,
      status: "open",
    });
  } catch (err) {
    console.error("[securityAlert] Failed to record alert:", err);
  }
}
