// STARLIGHT PROSPECTOR — configuration: the star system, the ship and the rules.
// Everything the world, the renderer and the screenshot autopilot share lives here,
// so tuning the game means editing this one file.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1800 };
export const STEP = 1 / 60;
export const BEST_KEY = 'starlight-prospector-best';

// The ship. Thrust is strong enough to cross the system in ~20 s at full burn,
// fuel is the real budget: a full tank covers roughly two planet hops.
export const SHIP = {
  radius: 14,
  thrust: 300,
  maxSpeed: 330,
  drag: 0.35, // per-second velocity damping, so the ship glides but stays controllable
  brake: 3.2, // braking multiplier on the damping
  fuelMax: 100,
  fuelBurn: 1.6, // per second of thrust
  hullMax: 100,
  cargoMax: 120,
  surveyRange: 86, // extra reach beyond a planet's radius for survey / mining
  homeRange: 120, // docking reach around Hearthgate Station
  invulnerable: 1.2,
};

// The mission: survey every world, haul 120 units home and bank 240 credits.
export const MISSION = { surveyTotal: 6, haulTotal: 120, creditsTotal: 240 };
export const CREDIT_PER_UNIT = 2;

// The sun sits at the middle of the system. Flying into it burns the hull.
export const SUN = { x: 1300, y: 900, radius: 96, heatRadius: 170, heatDamage: 9 };

// Hearthgate Station: refuel, sell cargo, deliver the mission. Parked above the sun.
export const STATION = { x: 1300, y: 520, radius: 34, name: 'HEARTHGATE', sub: 'Home Station — refuel & sell' };

// Six worlds worth reaching. Each has its own resource, colour, biome and story;
// their positions are fixed so the map is learnable, with a seeded wobble only.
export const PLANETS = [
  {
    id: 'emberfall', name: 'EMBERFALL', sub: 'Volcanic foundry world',
    x: 520, y: 430, radius: 52, resource: 'titanium', resourceLabel: 'Titanium',
    color: '#ff7a3c', dark: '#8a2f10', glow: '#ff9d5c', ring: false,
    blurb: 'Rivers of molten metal — hull plating for a hundred ships.',
  },
  {
    id: 'frostmere', name: 'FROSTMERE', sub: 'Frozen ocean world',
    x: 2080, y: 430, radius: 48, resource: 'ice', resourceLabel: 'Water Ice',
    color: '#a8d8ff', dark: '#3d6f9e', glow: '#cfeaff', ring: false,
    blurb: 'Glaciers a kilometre deep. Every drop is drinking water and fuel.',
  },
  {
    id: 'thalassa', name: 'THALASSA', sub: 'Living ocean world',
    x: 420, y: 1350, radius: 56, resource: 'biomass', resourceLabel: 'Biomass',
    color: '#3ddc97', dark: '#0f6b4a', glow: '#7cf2bd', ring: false,
    blurb: 'Algal seas that bloom in the dark. Food, medicine, oxygen.',
  },
  {
    id: 'zephyra', name: 'ZEPHYRA', sub: 'Ringed gas giant',
    x: 2150, y: 1380, radius: 70, resource: 'helium', resourceLabel: 'Helium-3',
    color: '#c9a7ff', dark: '#5b3d99', glow: '#dcc6ff', ring: true,
    blurb: 'Scoop the upper clouds: the rarest fusion fuel in the sector.',
  },
  {
    id: 'cindra', name: 'CINDRA', sub: 'Crystal shard world',
    x: 1300, y: 1520, radius: 44, resource: 'crystal', resourceLabel: 'Crystals',
    color: '#ff5fa2', dark: '#8f1d55', glow: '#ff8fbf', ring: false,
    blurb: 'Singing crystal reefs. Worth more per kilo than gold.',
  },
  {
    id: 'veskar', name: 'VESKAR', sub: 'Dust-storm desert world',
    x: 2320, y: 920, radius: 46, resource: 'metals', resourceLabel: 'Rare Metals',
    color: '#e8c15a', dark: '#8a6a1d', glow: '#f2d98a', ring: false,
    blurb: 'Buried wrecks and rare-earth dunes under endless storms.',
  },
];

export const RESOURCE_ORDER = ['titanium', 'ice', 'helium', 'biomass', 'crystal', 'metals'];
export const RESOURCE_LABELS = {
  titanium: 'Titanium', ice: 'Water Ice', helium: 'Helium-3',
  biomass: 'Biomass', crystal: 'Crystals', metals: 'Rare Metals',
};
export const RESOURCE_COLORS = {
  titanium: '#ff9d5c', ice: '#a8d8ff', helium: '#c9a7ff',
  biomass: '#3ddc97', crystal: '#ff5fa2', metals: '#e8c15a',
};

// Drifting hazards and the solar cycle.
export const ASTEROIDS = { count: 14, minRadius: 10, maxRadius: 22, minSpeed: 18, maxSpeed: 46, hitDamage: 7 };
export const FLARE = { firstAt: 42, every: 48, warnSeconds: 5, damage: 6, shelterRange: 210 };
export const MINE = { yieldMin: 12, yieldMax: 20, richness: 60, surveyBonus: 8 };
