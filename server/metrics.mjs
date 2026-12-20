// The same metric list the desktop camera asks for (app/renderer/camera.js): every signal the game uses.
import { MetricType } from "@smartspectra/node-sdk";

export const LIVE_METRICS = [
  MetricType.CHEST_BREATHING, MetricType.BREATHING_RATE,
  MetricType.PULSE_RATE, MetricType.ARTERIAL_PRESSURE_TRACE, MetricType.HRV,
  MetricType.EDA_TRACE,
  MetricType.FACE_LANDMARKS, MetricType.BLINKING, MetricType.TALKING, MetricType.EXPRESSIONS,
];
