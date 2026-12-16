// Factual corrections, checked against indexed OSRS Wiki excerpts and 3 November 2026 update reporting.
// These are partial, not complete per-quest Wiki audits.
export const NOVEMBER_UPDATES={
  "Demon Slayer": [
    "2 × 1,000 XP combat lamps (claim from Aris)"
  ],
  "Romeo & Juliet": [
    "500 XP choice lamp (claim from Romeo)"
  ],
  "Shield of Arrav": [
    "500 XP choice lamp (claim from King Roald)"
  ],
  "Ernest the Chicken": [
    "500 XP choice lamp (claim from Veronica)"
  ],
  "Prince Ali Rescue": [
    "500 Smithing XP",
    "500 Crafting XP"
  ],
  "Black Knights' Fortress": [
    "2 × 1,000 XP combat lamps"
  ],
  "Pirate's Treasure": [
    "800 Cooking XP"
  ],
  "Rune Mysteries": [
    "500 Runecraft XP"
  ],
  "The Corsair Curse": [
    "1,200 Firemaking XP"
  ],
  "Below Ice Mountain": [
    "1,200 Mining XP"
  ],
  "Clock Tower": [
    "1,000 Firemaking XP"
  ],
  "Family Crest": [
    "2,000 Mining XP",
    "2,000 Smithing XP",
    "2,000 Crafting XP"
  ],
  "Lost City": [
    "1,500 Woodcutting XP",
    "1,500 Crafting XP"
  ],
  "Merlin's Crystal": [
    "1,000 Firemaking XP"
  ],
  "Sheep Herder": [
    "1,000 Hunter XP"
  ],
  "Tale of the Righteous": [
    "1,500 Mining XP"
  ],
  "Throne of Miscellania": [
    "1,000 Woodcutting XP",
    "1,000 Mining XP",
    "1,000 Fishing XP",
    "1,000 Farming XP"
  ],
  "Troll Stronghold": [
    "2,000 Agility XP"
  ]
};
export const REVIEWED={
  "Cook's Assistant": {
    "qp": 1,
    "rewards": [
      "300 Cooking XP",
      "Use of the Cook-o-matic 100 range"
    ]
  },
  "Demon Slayer": {
    "qp": 3,
    "rewards": [
      "Silverlight",
      "5 Varrock Museum kudos (members)"
    ]
  },
  "Dragon Slayer I": {
    "qp": 2,
    "rewards": [
      "18,650 Strength XP",
      "18,650 Defence XP",
      "Equip green d'hide body, rune platebody and dragon platebody",
      "Access to Crandor and Corsair Cove Resource Area",
      "Dragon Slayer tasks (after starting)",
      "Dragonfire protection (partial completion)",
      "Cabin Boy Jenkins crew recruitment (60 Sailing)",
      "Elvarg in Nightmare Zone"
    ]
  },
  "The Knight's Sword": {
    "rewards": [
      "12,725 Smithing XP"
    ]
  },
  "Vampyre Slayer": {
    "rewards": [
      "4,825 Attack XP"
    ]
  },
  "Imp Catcher": {
    "rewards": [
      "875 Magic XP"
    ]
  },
  "Witch's Potion": {
    "rewards": [
      "325 Magic XP"
    ]
  },
  "The Restless Ghost": {
    "rewards": [
      "1,125 Prayer XP"
    ]
  },
  "Doric's Quest": {
    "rewards": [
      "1,300 Mining XP",
      "Use of Doric's anvils"
    ]
  },
  "Goblin Diplomacy": {
    "rewards": [
      "200 Crafting XP"
    ]
  },
  "Misthalin Mystery": {
    "rewards": [
      "600 Crafting XP"
    ]
  },
  "Black Knights' Fortress": {
    "rewards": [
      "2,500 coins"
    ]
  },
  "Below Ice Mountain": {
    "qp": 1,
    "rewards": [
      "Access to the dungeon beneath Ice Mountain"
    ]
  },
  "Ernest the Chicken": {
    "rewards": [
      "300 coins",
      "Access to Killerwatt Plane (members)"
    ]
  },
  "Prince Ali Rescue": {
    "rewards": [
      "700 coins",
      "Free passage at Lumbridge–Al Kharid gate"
    ]
  }
};
export const UPDATE_SOURCE='https://osrsdb.com/news/quest-month-kick-off';
export const UPDATE_SOURCE_2='https://www.osrstools.net/blog/early-quest-xp-rewards-nov-2026';
export function applyRewardReview(rows){
 return rows.map(q=>{
  const reviewed=REVIEWED[q.name],additions=NOVEMBER_UPDATES[q.name]||[];
  const known=[...new Set([...(reviewed?.rewards||[]),...additions])];
  // Do not mix the old package's unchecked values into the confirmed rewards.
  return {...q,qp:reviewed?.qp??q.qp,rewards:known.length?known:null,legacyRewards:Array.isArray(q.rewards)?q.rewards:[],reviewed:known.length>0,updateAdded:additions.length>0,partial:true};
 });
}
