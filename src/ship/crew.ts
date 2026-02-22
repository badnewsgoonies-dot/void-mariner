import { CrewMember, CrewRole } from '../shared/types.js';

/**
 * Deterministic skill values for non-primary roles.
 * Maps each role to the skill values assigned to the other roles (in enum order).
 * This avoids Math.random() while providing variety.
 */
const SECONDARY_SKILLS: Record<CrewRole, Record<CrewRole, number>> = {
  [CrewRole.PILOT]: {
    [CrewRole.PILOT]: 7,
    [CrewRole.ENGINEER]: 4,
    [CrewRole.MEDIC]: 3,
    [CrewRole.GUNNER]: 5,
    [CrewRole.SCIENTIST]: 3,
  },
  [CrewRole.ENGINEER]: {
    [CrewRole.PILOT]: 4,
    [CrewRole.ENGINEER]: 7,
    [CrewRole.MEDIC]: 3,
    [CrewRole.GUNNER]: 3,
    [CrewRole.SCIENTIST]: 5,
  },
  [CrewRole.MEDIC]: {
    [CrewRole.PILOT]: 3,
    [CrewRole.ENGINEER]: 5,
    [CrewRole.MEDIC]: 7,
    [CrewRole.GUNNER]: 3,
    [CrewRole.SCIENTIST]: 4,
  },
  [CrewRole.GUNNER]: {
    [CrewRole.PILOT]: 5,
    [CrewRole.ENGINEER]: 3,
    [CrewRole.MEDIC]: 3,
    [CrewRole.GUNNER]: 7,
    [CrewRole.SCIENTIST]: 4,
  },
  [CrewRole.SCIENTIST]: {
    [CrewRole.PILOT]: 3,
    [CrewRole.ENGINEER]: 4,
    [CrewRole.MEDIC]: 5,
    [CrewRole.GUNNER]: 3,
    [CrewRole.SCIENTIST]: 7,
  },
};

let crewIdCounter = 0;

/**
 * Creates a new crew member with deterministic skill values.
 * Primary role skill is always 7, other skills are 3-5.
 */
export function createCrewMember(name: string, role: CrewRole): CrewMember {
  const id = `crew-${name.toLowerCase()}-${crewIdCounter++}`;

  const skills = { ...SECONDARY_SKILLS[role] };

  return {
    id,
    name,
    role,
    skills,
    health: 100,
    maxHealth: 100,
    morale: 80,
    alive: true,
  };
}
