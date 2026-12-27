import { simularTorneo } from '../torneos/index.js';

self.onmessage = ({ data: { torneo, veces, semilla } }) => {
  try {
    self.postMessage(simularTorneo(torneo, { veces, semilla }));
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
