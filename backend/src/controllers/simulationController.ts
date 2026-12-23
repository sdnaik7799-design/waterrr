import { Request, Response } from 'express';
import { simulationEngine } from '../simulation/simulationEngine';
import { SimulationScenario } from '../types/domain';
import { asyncHandler } from '../utils/asyncHandler';

export const getStatus = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json({ success: true, data: simulationEngine.getStatus() });
});

export const start = asyncHandler(async (req: Request, res: Response) => {
  const { scenario } = req.body as { scenario?: SimulationScenario };
  const data = await simulationEngine.start(req.user!.userId, scenario);
  res.status(200).json({ success: true, data });
});

export const stop = asyncHandler(async (_req: Request, res: Response) => {
  const data = await simulationEngine.stop();
  res.status(200).json({ success: true, data });
});

export const setScenario = asyncHandler(async (req: Request, res: Response) => {
  const { scenario } = req.body as { scenario: SimulationScenario };
  const data = await simulationEngine.setScenario(scenario, req.user!.userId);
  res.status(200).json({ success: true, data });
});
