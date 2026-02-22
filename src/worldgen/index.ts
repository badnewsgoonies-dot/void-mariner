/**
 * Public API for the World Generation domain.
 * Re-exports all WorldGenAPI functions from the generator module.
 */

export {
  generateSystem,
  revealSector,
  scanAdjacentSectors,
  getSectorAt,
} from './generator';
