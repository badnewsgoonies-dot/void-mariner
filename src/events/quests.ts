// ============================================================
// VOID MARINER — Quest Chain System
// ============================================================

import { QuestStage, Position } from '../shared/types.js';

import { createRng } from './events.js';

// ---- Quest Templates ----

interface QuestTemplate {
  questId: string;
  totalStages: number;
  stages: { targetSector: Position; description: string }[];
}

function generateQuestTemplates(rng: () => number): QuestTemplate[] {
  // Generate positions using the RNG
  const pos = (): Position => ({
    x: Math.floor(rng() * 8),
    y: Math.floor(rng() * 8),
  });

  return [
    {
      questId: 'quest-lost-expedition',
      totalStages: 3,
      stages: [
        { targetSector: pos(), description: 'Visit the last known coordinates of the lost expedition.' },
        { targetSector: pos(), description: 'Follow the clue to the second location.' },
        { targetSector: pos(), description: 'Reach the final destination to uncover the expedition\'s fate.' },
      ],
    },
    {
      questId: 'quest-smugglers-run',
      totalStages: 2,
      stages: [
        { targetSector: pos(), description: 'Pick up the smuggled cargo at the designated drop point.' },
        { targetSector: pos(), description: 'Deliver the cargo to the buyer at the rendezvous point.' },
      ],
    },
    {
      questId: 'quest-void-research',
      totalStages: 3,
      stages: [
        { targetSector: pos(), description: 'Scan the anomaly at the first research site.' },
        { targetSector: pos(), description: 'Scan the anomaly at the second research site.' },
        { targetSector: pos(), description: 'Return to the station with your findings.' },
      ],
    },
    {
      questId: 'quest-bounty-hunt',
      totalStages: 2,
      stages: [
        { targetSector: pos(), description: 'Track the bounty target to their last known location.' },
        { targetSector: pos(), description: 'Confront and capture the target.' },
      ],
    },
    {
      questId: 'quest-ancient-artifact',
      totalStages: 3,
      stages: [
        { targetSector: pos(), description: 'Investigate reports of an ancient artifact at this location.' },
        { targetSector: pos(), description: 'Retrieve the missing artifact fragment.' },
        { targetSector: pos(), description: 'Assemble the artifact at the ancient temple.' },
      ],
    },
  ];
}

// ---- Public Functions ----

export function getAvailableQuests(seed: number): QuestStage[] {
  const rng = createRng(seed);

  const templates = generateQuestTemplates(rng);

  // Pick 2-3 quests
  const questCount = 2 + Math.floor(rng() * 2); // 2 or 3

  // Shuffle templates
  const shuffled = [...templates];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const selected = shuffled.slice(0, questCount);

  // Return the first stage of each quest
  return selected.map((template) => ({
    questId: template.questId,
    stage: 1,
    totalStages: template.totalStages,
    targetSector: { ...template.stages[0].targetSector },
    description: template.stages[0].description,
    completed: false,
  }));
}

export function advanceQuest(quest: QuestStage): QuestStage {
  const nextStage = quest.stage + 1;
  const completed = nextStage > quest.totalStages;

  return {
    questId: quest.questId,
    stage: nextStage,
    totalStages: quest.totalStages,
    targetSector: { ...quest.targetSector },
    description: quest.description,
    completed,
  };
}
