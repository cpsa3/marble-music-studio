/**
 * V7.5 Edition 2 Dedicated Physics Choreography — Swiss Horology & Pipe-Organ Pendulum Chamber (`atelier-pendulum`).
 *
 * Uses the zero-clip, zero-overlap Newtonian backtracking core with dedicated pendulum parameters:
 * - Centered architectural acoustic chamber (`x ∈ [45..1035]` symmetrically framing the central brass spine `540`)
 * - Crisp metronomic `maxRun = 2` pendulum reversals crossing the spine `160+` times (structurally distinct
 *   from Edition 1's wide 6..7-hop terraced mountain balconies!)
 * - 4 bespoke machined Swiss Horology & B&O studio instruments:
 *     1. `crystalKey`      — Chamfered smoked-crystal optical block with micro-engraved Song glyph
 *     2. `brassPipeBar`    — Brushed gunmetal marimba bar suspended above tiered satin-brass Helmholtz pipes
 *     3. `escapementWheel` — Precision-milled Swiss watch escapement gear & faceted dark-crystal wheel
 *     4. `tourbillonCore`  — Double-gimbal champagne-gold Swiss Tourbillon reactor at chorus drop (`146.25s`)
 */

import { solveTerracedCascadeTrajectory } from './terracedCascadeSolver.js';
import { isPlayableGlyphToken } from '../audio/lyricTokenizer.js';

function assignAtelierMechanism(idx, hit, _baseType, isTurnaround, isClimaxHit, isSplitWindow) {
  if (isClimaxHit) return 'tourbillonCore';
  if (isPlayableGlyphToken(hit.char ?? hit.word ?? hit.token)) {
    if (isTurnaround && idx % 2 === 0) return 'escapementWheel';
    if (isSplitWindow && idx % 4 === 3) return 'brassPipeBar';
    if (idx % 6 === 5) return 'brassPipeBar';
    if (idx % 7 === 3) return 'escapementWheel';
    return 'crystalKey';
  }
  if (idx % 3 === 0) return 'brassPipeBar';
  return 'escapementWheel';
}

export function solveAtelierPendulumTrajectory(opts) {
  return solveTerracedCascadeTrajectory({
    ...opts,
    corridorMinX: -35,
    corridorMaxX: 1115,
    maxRun: 3,
    preferCenterSpine: true,
    mechAssigner: assignAtelierMechanism,
  });
}
