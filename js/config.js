
export const SAMPLES = 320;
export const ROAD_HALF = 19;
export const TOTAL_LAPS = 3;

export const MAPS = {
  neon: {
    label: "🌃 Neon Tokyo Circuit",
    sky: ["#040615", "#0f172a", "#4c1d95", "#ec4899", "#0f172a"],
    fog: "#151236",
    sunColor: "#a5f3fc",
    sunPos: [180, 220, -180],
    groundColor: "#0f172a",
    runoffBase: [30, 41, 59],
    roadTint: "#111827",
    kerbA: [0.06, 0.85, 0.95],
    kerbB: [0.95, 0.25, 0.65],
    neonCity: true,
    points: [
      [0, 0, 165], [160, 0, 160], [260, 16, 75], [220, 26, -35], [270, 12, -145],
      [130, 2, -210], [20, 18, -110], [-85, 28, -205], [-235, 10, -140],
      [-265, 0, 15], [-210, 10, 145], [-100, 0, 175]
    ]
  },
  alpine: {
    label: "❄️ Alpine Glacier",
    sky: ["#0f172a", "#1d4ed8", "#7dd3fc", "#f0f9ff", "#cbd5e1"],
    fog: "#8ebce6",
    sunColor: "#ffffff",
    sunPos: [-180, 210, -150],
    groundColor: "#dbeafe",
    runoffBase: [188, 198, 212],
    roadTint: "#1e293b",
    kerbA: [0.14, 0.45, 0.92],
    kerbB: [0.97, 0.99, 1.0],
    neonCity: false,
    points: [
      [0, 0, 165], [150, 10, 175], [255, 24, 90], [185, 14, -20], [255, 28, -150],
      [90, 8, -205], [-35, 0, -105], [-175, 20, -190], [-255, 14, -60], [-205, 0, 130]
    ]
  },
  canyon: {
    label: "🏜️ Red Rock Canyon",
    sky: ["#2e1065", "#9d174d", "#ea580c", "#fdba74", "#7c2d12"],
    fog: "#7c3f34",
    sunColor: "#ffedd5",
    sunPos: [200, 130, 160],
    groundColor: "#7c2d12",
    runoffBase: [148, 68, 38],
    roadTint: "#272122",
    kerbA: [0.95, 0.55, 0.1],
    kerbB: [0.98, 0.92, 0.82],
    neonCity: false,
    points: [
      [0, 0, 155], [195, 6, 150], [265, 22, 20], [160, 12, -70], [235, 26, -180],
      [40, 4, -185], [-90, 18, -90], [-220, 24, -165], [-265, 8, 35], [-165, 0, 155]
    ]
  }
};

export const RACERS_CFG = [
  { name: "Rico", color: "#ef4444", accent: "#fef08a", isPlayer: true, tOffset: -0.008, lat: -4.2 },
  { name: "Luigi-Bot", color: "#22c55e", accent: "#f8fafc", isPlayer: false, tOffset: -0.013, lat: 4.2 },
  { name: "Toad-Bot", color: "#3b82f6", accent: "#fde047", isPlayer: false, tOffset: -0.018, lat: -4.2 },
  { name: "Bowser-Bot", color: "#f97316", accent: "#1e293b", isPlayer: false, tOffset: -0.023, lat: 4.2 }
];
