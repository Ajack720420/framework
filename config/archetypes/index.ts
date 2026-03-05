import { CharacterArchetype } from "../../src/types/framework";
import { npcMeleeArchetype } from "./npc_melee";
import { npcRangedArchetype } from "./npc_ranged";
import { playerHumanoidArchetype } from "./player_humanoid";

export const archetypesById: Record<string, CharacterArchetype> = {
  [playerHumanoidArchetype.id]: playerHumanoidArchetype,
  [npcMeleeArchetype.id]: npcMeleeArchetype,
  [npcRangedArchetype.id]: npcRangedArchetype,
};
