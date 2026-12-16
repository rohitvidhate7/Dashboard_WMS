import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { WaterRecord } from '../models/WaterRecord.js';
import { Reading } from '../models/Reading.js';
import { Device } from '../models/Device.js';
import { PumpLog } from '../models/PumpLog.js';
import { toIstDateParts } from '../utils/time.js';
import { evaluateDeviceConnectivity, getFreshnessSettings } from '../services/deviceStatusService.js';

const router = express.Router();

async function sumWindow(sinceDate) {
  const rows = await WaterRecord.aggregate([
    { $match: { recordedAt: { $gte: sinceDate } } },
    {
      $group: {
        _id: '$industryCode',
        suppliedLitres: { $sum: '$suppliedLitres' },
        consumedLitres: { $sum: { $ifNull: ['$consumedLitres', 0] } },
        avgFlowRateLpm: { $avg: '$flowRateLpm' },
        maxFlowRateLpm: { $max: '$flowRateLpm' },
        recordsCount: { $sum: 1 }
      }
    }
  ]);

  const byIndustry = { 'IND-1': null, 'IND-2': null };
  for (const r of rows) {
    byIndustry[r._id] = {
      suppliedLitres: Number(r.suppliedLitres.toFixed(3)),
      consumedLitres: Number(r.consumedLitres.toFixed(3)),
      avgFlowRateLpm: Number((r.avgFlowRateLpm || 0).toFixed(3)),
      maxFlowRateLpm: Number((r.maxFlowRateLpm || 0).toFixed(3)),
      recordsCount: r.recordsCount
    };
  }
  return byIndustry;
}

router.get(
  '/live',
  requireAuth,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const ist = toIstDateParts(now);

    const [device, latestReading, freshness, todayRows, w1, w5, w10, w30, w60] = await Promise.all([
      Device.findOne({ deviceId: 'MCU-01' }).lean(),
      Reading.findOne({ deviceId: 'MCU-01' }).sort({ receivedAt: -1 }).lean(),
      getFreshnessSettings(),
      WaterRecord.aggregate([
        { $match: { istDate: ist.istDate } },
        {
          $group: {
            _id: '$industryCode',
            suppliedLitres: { $sum: '$suppliedLitres' },
            consumedLitres: { $sum: { $ifNull: ['$consumedLitres', 0] } },
            avgFlowRateLpm: { $avg: '$flowRateLpm' },
            maxFlowRateLpm: { $max: '$flowRateLpm' },
            recordsCount: { $sum: 1 }
          }
        }
      ]),
      sumWindow(new Date(now.getTime() - 1 * 60 * 1000)),
      sumWindow(new Date(now.getTime() - 5 * 60 * 1000)),
      sumWindow(new Date(now.getTime() - 10 * 60 * 1000)),
      sumWindow(new Date(now.getTime() - 30 * 60 * 1000)),
      sumWindow(new Date(now.getTime() - 60 * 60 * 1000))
    ]);

    const connectivity = evaluateDeviceConnectivity(device, freshness.heartbeatOfflineSec, now);
    const todayByIndustry = { 'IND-1': null, 'IND-2': null };
    for (const row of todayRows) {
      todayByIndustry[row._id] = {
        suppliedLitres: Number(row.suppliedLitres.toFixed(3)),
        consumedLitres: Number(row.consumedLitres.toFixed(3)),
        avgFlowRateLpm: Number((row.avgFlowRateLpm || 0).toFixed(3)),
        maxFlowRateLpm: Number((row.maxFlowRateLpm || 0).toFixed(3)),
        recordsCount: row.recordsCount
      };
    }

    return res.json({
      istDate: ist.istDate,
      deviceOnline: connectivity.online,
      latestFlows: latestReading?.flows || null,
      today: todayByIndustry,
      windows: {
        min1: w1,
        min5: w5,
        min10: w10,
        min30: w30,
        min60: w60
      }
    });
  })
);

router.get(
  '/daily',
  requireAuth,
  asyncHandler(async (req, res) => {
    const match = {};
    if (req.query.month) match.istMonth = req.query.month.toString();
    if (req.query.industryCode) match.industryCode = req.query.industryCode.toString();

    const rows = await WaterRecord.aggregate([
      { $match: match },
      {
        $group: {
          _id: { istDate: '$istDate', industryCode: '$industryCode' },
          suppliedLitres: { $sum: '$suppliedLitres' },
          consumedLitres: { $sum: { $ifNull: ['$consumedLitres', 0] } },
          avgFlowRateLpm: { $avg: '$flowRateLpm' },
          maxFlowRateLpm: { $max: '$flowRateLpm' },
          pulses: { $sum: '$pulseCountDelta' },
          recordsCount: { $sum: 1 }
        }
      },
      { $sort: { '_id.istDate': -1, '_id.industryCode': 1 } }
    ]);

    return res.json({
      records: rows.map((r) => ({
        period: r._id.istDate,
        industryCode: r._id.industryCode,
        suppliedLitres: Number(r.suppliedLitres.toFixed(3)),
        consumedLitres: Number(r.consumedLitres.toFixed(3)),
        avgFlowRateLpm: Number((r.avgFlowRateLpm || 0).toFixed(3)),
        maxFlowRateLpm: Number((r.maxFlowRateLpm || 0).toFixed(3)),
        pulses: r.pulses,
        recordsCount: r.recordsCount
      }))
    });
  })
);

router.get(
  '/monthly',
  requireAuth,
  asyncHandler(async (req, res) => {
    const match = {};
    if (req.query.year) match.istYear = req.query.year.toString();
    if (req.query.industryCode) match.industryCode = req.query.industryCode.toString();

    const rows = await WaterRecord.aggregate([
      { $match: match },
      {
        $group: {
          _id: { istMonth: '$istMonth', industryCode: '$industryCode' },
          suppliedLitres: { $sum: '$suppliedLitres' },
          consumedLitres: { $sum: { $ifNull: ['$consumedLitres', 0] } },
          avgFlowRateLpm: { $avg: '$flowRateLpm' },
          maxFlowRateLpm: { $max: '$flowRateLpm' },
          recordsCount: { $sum: 1 }
        }
      },
      { $sort: { '_id.istMonth': -1, '_id.industryCode': 1 } }
    ]);

    return res.json({
      records: rows.map((r) => ({
        period: r._id.istMonth,
        industryCode: r._id.industryCode,
        suppliedLitres: Number(r.suppliedLitres.toFixed(3)),
        consumedLitres: Number(r.consumedLitres.toFixed(3)),
        avgFlowRateLpm: Number((r.avgFlowRateLpm || 0).toFixed(3)),
        maxFlowRateLpm: Number((r.maxFlowRateLpm || 0).toFixed(3)),
        recordsCount: r.recordsCount
      }))
    });
  })
);

router.get(
  '/yearly',
  requireAuth,
  asyncHandler(async (req, res) => {
    const match = {};
    if (req.query.industryCode) match.industryCode = req.query.industryCode.toString();

    const rows = await WaterRecord.aggregate([
      { $match: match },
      {
        $group: {
          _id: { istYear: '$istYear', industryCode: '$industryCode' },
          suppliedLitres: { $sum: '$suppliedLitres' },
          consumedLitres: { $sum: { $ifNull: ['$consumedLitres', 0] } },
          avgFlowRateLpm: { $avg: '$flowRateLpm' },
          maxFlowRateLpm: { $max: '$flowRateLpm' },
          recordsCount: { $sum: 1 }
        }
      },
      { $sort: { '_id.istYear': -1, '_id.industryCode': 1 } }
    ]);

    return res.json({
      records: rows.map((r) => ({
        period: r._id.istYear,
        industryCode: r._id.industryCode,
        suppliedLitres: Number(r.suppliedLitres.toFixed(3)),
        consumedLitres: Number(r.consumedLitres.toFixed(3)),
        avgFlowRateLpm: Number((r.avgFlowRateLpm || 0).toFixed(3)),
        maxFlowRateLpm: Number((r.maxFlowRateLpm || 0).toFixed(3)),
        recordsCount: r.recordsCount
      }))
    });
  })
);

router.get(
  '/records',
  requireAuth,
  asyncHandler(async (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit || 200), 1), 1000);
    const query = {};
    if (req.query.industryCode) query.industryCode = req.query.industryCode.toString();
    if (req.query.pipelineId) query.pipelineId = req.query.pipelineId.toString();
    if (req.query.istDate) query.istDate = req.query.istDate.toString();

    const records = await WaterRecord.find(query).sort({ recordedAt: -1 }).limit(limit).lean();
    return res.json({ records });
  })
);

router.get(
  '/analytics',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [dailySeries, pumpEvents] = await Promise.all([
      WaterRecord.aggregate([
        {
          $group: {
            _id: { istDate: '$istDate', industryCode: '$industryCode' },
            suppliedLitres: { $sum: '$suppliedLitres' },
            consumedLitres: { $sum: { $ifNull: ['$consumedLitres', 0] } }
          }
        },
        { $sort: { '_id.istDate': 1 } }
      ]),
      PumpLog.find().sort({ occurredAt: 1 }).lean()
    ]);

    // Compute actual pump runtime from START -> STOP transitions
    let totalPumpRuntimeSec = 0;
    let activeStart = null;
    for (const ev of pumpEvents) {
      if (ev.eventType === 'START' && !activeStart) {
        activeStart = new Date(ev.occurredAt);
      } else if ((ev.eventType === 'STOP' || ev.eventType === 'EMERGENCY_STOP') && activeStart) {
        totalPumpRuntimeSec += Math.max(0, Math.round((new Date(ev.occurredAt) - activeStart) / 1000));
        activeStart = null;
      }
    }

    const byDate = {};
    for (const row of dailySeries) {
      const d = row._id.istDate;
      if (!byDate[d]) {
        byDate[d] = { istDate: d, ind1Supplied: 0, ind2Supplied: 0, ind1Consumed: 0, ind2Consumed: 0 };
      }
      if (row._id.industryCode === 'IND-1') {
        byDate[d].ind1Supplied = Number(row.suppliedLitres.toFixed(3));
        byDate[d].ind1Consumed = Number(row.consumedLitres.toFixed(3));
      } else {
        byDate[d].ind2Supplied = Number(row.suppliedLitres.toFixed(3));
        byDate[d].ind2Consumed = Number(row.consumedLitres.toFixed(3));
      }
    }

    const historicalDays = Object.values(byDate);
    const minDaysForPrediction = 7;

    let prediction = {
      available: false,
      label: 'PREDICTED – NOT A REAL SENSOR MEASUREMENT',
      reason: `Insufficient valid historical data (${historicalDays.length}/${minDaysForPrediction} days recorded).`,
      forecastDays: []
    };

    if (historicalDays.length >= minDaysForPrediction) {
      const recent = historicalDays.slice(-7);
      const avgInd1 = recent.reduce((acc, r) => acc + r.ind1Supplied, 0) / recent.length;
      const avgInd2 = recent.reduce((acc, r) => acc + r.ind2Supplied, 0) / recent.length;

      const lastDate = new Date(`${recent[recent.length - 1].istDate}T00:00:00Z`);
      const forecastDays = [1, 2, 3].map((offset) => {
        const d = new Date(lastDate.getTime() + offset * 86400000);
        return {
          istDate: d.toISOString().slice(0, 10),
          predictedInd1Litres: Number(avgInd1.toFixed(2)),
          predictedInd2Litres: Number(avgInd2.toFixed(2)),
          isPredicted: true
        };
      });

      prediction = {
        available: true,
        label: 'PREDICTED – NOT A REAL SENSOR MEASUREMENT',
        method: '7-day trailing moving average over verified WaterRecords',
        forecastDays
      };
    }

    return res.json({
      historicalDays,
      totalPumpRuntimeSec,
      prediction
    });
  })
);

export default router;
