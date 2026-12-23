import { Router } from 'express';
import authRoutes from './authRoutes';
import dashboardRoutes from './dashboardRoutes';
import tankRoutes from './tankRoutes';
import flowRoutes from './flowRoutes';
import leakageRoutes from './leakageRoutes';
import motorRoutes from './motorRoutes';
import alertRoutes from './alertRoutes';
import analyticsRoutes from './analyticsRoutes';
import simulationRoutes from './simulationRoutes';
import settingsRoutes from './settingsRoutes';
import hardwareRoutes from './hardwareRoutes';
import { getSystemSettings } from '../services/settingsService';
import { simulationEngine } from '../simulation/simulationEngine';

const router = Router();

router.get('/health', async (_req, res) => {
  const settings = await getSystemSettings().catch(() => null);
  res.status(200).json({
    status: 'ok',
    service: 'AquaSentinel API',
    version: '1.0.0',
    mode: settings?.dataSourceMode || 'DEMO',
    simulationRunning: simulationEngine.getStatus().running,
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/tank', tankRoutes);
router.use('/flow', flowRoutes);
router.use('/leakage', leakageRoutes);
router.use('/motor', motorRoutes);
router.use('/alerts', alertRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/simulation', simulationRoutes);
router.use('/settings', settingsRoutes);
router.use('/hardware', hardwareRoutes);

export default router;
