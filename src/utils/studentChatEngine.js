import { detectPlayerZone } from './worldSimulation.js';

export const QUICK_CHAT_PROMPTS = [
  'Where is Room 112 & 114?',
  'Where is the washroom?',
  'Which floor has rooms?',
  'How do I sit or sleep?',
];

export function formatFloorName(floorIdx) {
  if (!floorIdx || floorIdx <= 0) return 'Ground Floor';
  const suffix = floorIdx === 1 ? 'st' : floorIdx === 2 ? 'nd' : floorIdx === 3 ? 'rd' : 'th';
  return `${floorIdx}${suffix} Floor`;
}

/**
 * Generates a relevant, context-aware hostel response based on what the player types
 * and where both characters currently are inside AZAD (A, B) Hostel.
 */
export function generateStudentReply(npcMeta, userMessage) {
  const raw = String(userMessage || '').trim();
  const q = raw.toLowerCase();
  const name = npcMeta?.name || 'Buddy';
  const floorIdx = npcMeta?.floorIdx ?? 0;
  const floorName = formatFloorName(floorIdx);
  const zone = detectPlayerZone(
    npcMeta?.playerX ?? 0,
    npcMeta?.playerY ?? (floorIdx * 3.4 + 0.8),
    npcMeta?.playerZ ?? -6.0
  );
  const whereNow =
    zone.mode === 'room'
      ? `Room ${zone.roomLabel} (${floorName})`
      : `${zone.label || 'Hostel Corridor'} on the ${floorName}`;

  if (!raw) {
    return `Say whatever you want bro—I'm hanging out around the ${floorName} right now.`;
  }

  // 1. Greetings
  if (/^(hi+|hey+|hello+|yo+|sup+|namaste|good morning|good evening|how are you|kya haal|kaise ho)\b/.test(q)) {
    return `Hey! All good here on the ${floorName}. Are you heading to the rooms upstairs, the washroom, or out to the AZAD campus lawn?`;
  }

  // 2. Who are you / Identity
  if (/(who are you|your name|what.*name|about you|introduce)/.test(q)) {
    return `I'm ${name}, staying here in Azad Bhawan (Wing A/B). You caught me near ${whereNow}. Need directions around any floor?`;
  }

  // 3. Room 112 / 114 (check specific room numbers before general floor-layout questions)
  if (/(112|114|master|our room|my room)/.test(q)) {
    return `Suite D-112 & 114 is right in the middle of Wing A (South side) on the 1st Floor! Just head to Floor 1 and look near the fire-hose cabinet along Wing A.`;
  }

  // 4. Floor layout / Ground floor / 1st to 7th rooms
  if (/(ground floor|which floor|how many floor|where.*room|rooms|1st floor|7th floor|building layout)/.test(q)) {
    if (floorIdx === 0) {
      return `Right now we're on the Ground Floor—there are zero dorm rooms here, just open pillared corridors, West lobbies/washrooms, and the East exit onto the lawn. All hostel rooms run from 1st Floor up to 7th Floor!`;
    }
    return `We're currently on the ${floorName}. Remember: the Ground Floor has no rooms at all—rooms only start from 1st Floor and go all the way up to 7th Floor!`;
  }

  // 5. Washroom / Toilet / Bath
  if (/(washroom|bathroom|toilet|urinal|sink|mirror|restroom|loo|bath|water)/.test(q)) {
    return `Walk straight West toward the end lobby on either Wing A or Wing B—every floor has two full washrooms with 4 sinks, a real mirror, urinals, and facing toilet/bath chambers.`;
  }

  // 6. Staircase / Up / Down
  if (/(stair|stairs|climb|go up|go down|upstairs|downstairs|terrace|floor \d)/.test(q)) {
    return `You can take the U-shaped concrete staircases at the West lobby of Wing A/B, the central East balcony stairwell, or the East end-wall stairs—they connect Ground Floor through 7th Floor cleanly.`;
  }

  // 7. AZAD exterior / Lawn / Outside
  if (/(azad|outside|campus|lawn|grass|road|garden|c and d|c&d|neighbor|neighbour|balcony|exit)/.test(q)) {
    return `To step out onto the grass lawn facing AZAD C & D, go down to the Ground Floor East corridor portico exit! From floors 1–7 you can also look right over the balcony railing.`;
  }

  // 8. Controls / Sleep / Sit / Lights / Cupboards / Doors
  if (/(sleep|bed|sit|chair|light|fan|switch|cupboard|door|control|key|how to|help)/.test(q)) {
    return `Easy: press [X] near a bed to sit cleanly on the edge and lie down in one step (press [X] or WASD to wake), [E] near a chair to pull back & sit, [F] on doors/switches, [C] for cupboards, and [L] to toggle room lights!`;
  }

  // 9. Food / Mess / Canteen
  if (/(mess|food|dinner|lunch|breakfast|eat|hungry|canteen|tea|chai|coffee)/.test(q)) {
    return `Mess is packed right around meal hours—head down the stairs to the Ground Floor and take the East portico exit toward the main path!`;
  }

  // 10. Study / Exam / Classes / Notes
  if (/(study|exam|quiz|class|lecture|lab|notes|assignment|laptop|code|project)/.test(q)) {
    return `Bro, mid-sems are sneaking up fast! Most guys are either sitting at the study desks in Wing A rooms on Floor 1–7 or heading toward the academic block.`;
  }

  // 11. Goodbye
  if (/(bye|see you|later|cya|ok thanks|thank you|thanks)/.test(q)) {
    return `Catch you around Azad Bhawan! Catch up anytime near ${whereNow}.`;
  }

  // Contextual fallback referencing what the player actually asked
  const snippet = raw.length > 48 ? `${raw.slice(0, 45)}...` : raw;
  return `About "${snippet}"—honestly things have been pretty chill on the ${floorName} (${zone.wing === 'B' ? 'Wing B' : zone.wing === 'C' ? 'East Passage' : 'Wing A'}). You can ask me about Room 112, washrooms, stairs, controls, or stepping outside to the AZAD lawn!`;
}
