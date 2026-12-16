import { ActivityLog } from '../models/ActivityLog.js';

export async function recordActivity({
  user = null,
  action,
  resourceType,
  resourceId = '',
  details = {},
  ipAddress = ''
}) {
  try {
    await ActivityLog.create({
      actorId: user?._id || null,
      actorEmail: user?.email || 'SYSTEM',
      actorRole: user?.role || 'SYSTEM',
      action,
      resourceType,
      resourceId: String(resourceId || ''),
      details,
      ipAddress
    });
  } catch (err) {
    console.error('[ActivityLog] Failed to record activity:', err.message);
  }
}
