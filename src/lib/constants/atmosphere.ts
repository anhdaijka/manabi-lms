import type { StaticImageData } from "next/image";
import springSakuraImg from "@/assets/images/scene_spring_sakura_1798128461156.jpg";
import summerRainImg from "@/assets/images/scene_summer_rain_1798128463365.jpg";
import autumnMapleImg from "@/assets/images/scene_autumn_maple_1798128463636.jpg";
import winterChristmasImg from "@/assets/images/scene_winter_christmas_1798128463373.jpg";
import tetLanternsImg from "@/assets/images/scene_tet_lanterns_1798128463760.jpg";
import halloweenMoonImg from "@/assets/images/scene_halloween_moon_1798128464552.jpg";

export type ColorMoodId = "emerald" | "sakura" | "lofi" | "matcha";

export type PixelSceneId =
  | "none"
  | "spring_sakura"
  | "summer_rain"
  | "autumn_maple"
  | "winter_christmas"
  | "tet_lanterns"
  | "halloween_moon";

export type ParticleEffectId =
  | "none"
  | "sakura"
  | "rain"
  | "maple"
  | "snow"
  | "tet_blossom"
  | "lanterns"
  | "halloween";

export type SeasonalVibeId =
  | "auto"
  | "spring"
  | "summer"
  | "autumn"
  | "winter"
  | "tet"
  | "mid_autumn"
  | "halloween"
  | "christmas";

export type ResolvedSeasonalVibeId = Exclude<SeasonalVibeId, "auto">;

export type AmbientChannelId =
  | "rain"
  | "brown"
  | "white"
  | "wind"
  | "fireplace";

export type PetAccessoryId =
  | "none"
  | "sakura"
  | "shades"
  | "scarf"
  | "santa"
  | "tet"
  | "lantern"
  | "witch";

export interface ColorMoodConfig {
  id: ColorMoodId;
  label: string;
  description: string;
  swatchLight: string;
  swatchDark: string;
  accentDot: string;
}

export const COLOR_MOODS: ColorMoodConfig[] = [
  {
    id: "emerald",
    label: "Ngọc Lục Bảo",
    description: "Tươi sáng, tập trung học thuật",
    swatchLight: "#f8fafc",
    swatchDark: "#0b1120",
    accentDot: "#059669",
  },
  {
    id: "sakura",
    label: "Hoa Anh Đào",
    description: "Ấm áp, nhẹ nhàng sắc hồng phấn",
    swatchLight: "#fdf6f7",
    swatchDark: "#170f15",
    accentDot: "#be185d",
  },
  {
    id: "lofi",
    label: "Đêm Lo-fi",
    description: "Chàm sâu dịu mắt cho giờ học khuya",
    swatchLight: "#f4f5fc",
    swatchDark: "#0c0e22",
    accentDot: "#4f46e5",
  },
  {
    id: "matcha",
    label: "Giấy Matcha",
    description: "Nền giấy ngà xanh trà chống mỏi mắt",
    swatchLight: "#f6f4ea",
    swatchDark: "#101611",
    accentDot: "#4d7c0f",
  },
];

export interface PixelSceneConfig {
  id: PixelSceneId;
  label: string;
  shortLabel: string;
  image: StaticImageData | null;
  tintOverlayLight: string;
  tintOverlayDark: string;
}

export const PIXEL_SCENES: PixelSceneConfig[] = [
  {
    id: "none",
    label: "Nền trơn tối giản",
    shortLabel: "Tắt nền",
    image: null,
    tintOverlayLight: "",
    tintOverlayDark: "",
  },
  {
    id: "spring_sakura",
    label: "Xuân — Đền Sakura & Phú Sĩ",
    shortLabel: "Sakura Phú Sĩ",
    image: springSakuraImg,
    tintOverlayLight: "rgba(255, 248, 250, 0.72)",
    tintOverlayDark: "rgba(15, 18, 30, 0.74)",
  },
  {
    id: "summer_rain",
    label: "Hạ — Quán Cà Phê Ngày Mưa",
    shortLabel: "Tokyo Mưa",
    image: summerRainImg,
    tintOverlayLight: "rgba(244, 248, 252, 0.76)",
    tintOverlayDark: "rgba(10, 16, 28, 0.72)",
  },
  {
    id: "autumn_maple",
    label: "Thu — Góc Học Lá Phong Đỏ",
    shortLabel: "Lá Phong Thu",
    image: autumnMapleImg,
    tintOverlayLight: "rgba(253, 248, 242, 0.74)",
    tintOverlayDark: "rgba(20, 14, 12, 0.74)",
  },
  {
    id: "winter_christmas",
    label: "Đông & Noel — Tuyết Rơi Bên Cửa Sổ",
    shortLabel: "Đêm Giáng Sinh",
    image: winterChristmasImg,
    tintOverlayLight: "rgba(245, 248, 255, 0.76)",
    tintOverlayDark: "rgba(10, 15, 30, 0.72)",
  },
  {
    id: "tet_lanterns",
    label: "Tết — Phố Đèn Lồng & Hoa Mai Đào",
    shortLabel: "Đêm Tết",
    image: tetLanternsImg,
    tintOverlayLight: "rgba(255, 247, 240, 0.76)",
    tintOverlayDark: "rgba(20, 12, 16, 0.72)",
  },
  {
    id: "halloween_moon",
    label: "Halloween — Trăng Tròn & Đèn Bí Ngô",
    shortLabel: "Đêm Halloween",
    image: halloweenMoonImg,
    tintOverlayLight: "rgba(246, 244, 255, 0.78)",
    tintOverlayDark: "rgba(12, 11, 28, 0.72)",
  },
];

export const PIXEL_SCENE_MAP: Record<PixelSceneId, PixelSceneConfig> =
  PIXEL_SCENES.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<PixelSceneId, PixelSceneConfig>
  );

export interface ParticleOption {
  id: ParticleEffectId;
  label: string;
}

export const PARTICLE_OPTIONS: ParticleOption[] = [
  { id: "none", label: "Tắt hiệu ứng" },
  { id: "sakura", label: "Hoa anh đào" },
  { id: "rain", label: "Mưa nhẹ" },
  { id: "maple", label: "Lá phong thu" },
  { id: "snow", label: "Tuyết rơi" },
  { id: "tet_blossom", label: "Hoa mai & pháo giấy" },
  { id: "lanterns", label: "Đèn lồng Trung Thu" },
  { id: "halloween", label: "Dơi nhỏ & sao đêm" },
];

export interface SeasonalVibePack {
  id: ResolvedSeasonalVibeId;
  category: "season" | "holiday";
  label: string;
  shortLabel: string;
  tagline: string;
  scene: PixelSceneId;
  particle: ParticleEffectId;
  petAccessory: PetAccessoryId;
  recommendedMood: ColorMoodId;
  recommendedAmbient: AmbientChannelId;
  recommendedAudioTag: string;
}

export const SEASONAL_VIBE_PACKS: Record<
  ResolvedSeasonalVibeId,
  SeasonalVibePack
> = {
  spring: {
    id: "spring",
    category: "season",
    label: "Mùa Xuân Sakura",
    shortLabel: "Xuân",
    tagline: "Hoa anh đào rơi bên núi Phú Sĩ",
    scene: "spring_sakura",
    particle: "sakura",
    petAccessory: "sakura",
    recommendedMood: "sakura",
    recommendedAmbient: "wind",
    recommendedAudioTag: "Mùa Xuân",
  },
  summer: {
    id: "summer",
    category: "season",
    label: "Mùa Hạ Mưa Rào",
    shortLabel: "Hạ",
    tagline: "Quán cà phê Tokyo dịu mát trong cơn mưa",
    scene: "summer_rain",
    particle: "rain",
    petAccessory: "shades",
    recommendedMood: "emerald",
    recommendedAmbient: "rain",
    recommendedAudioTag: "Mưa đêm",
  },
  autumn: {
    id: "autumn",
    category: "season",
    label: "Mùa Thu Lá Phong",
    shortLabel: "Thu",
    tagline: "Nắng chiều ấm áp bên khung cửa lá đỏ",
    scene: "autumn_maple",
    particle: "maple",
    petAccessory: "scarf",
    recommendedMood: "matcha",
    recommendedAmbient: "wind",
    recommendedAudioTag: "Mùa Thu",
  },
  winter: {
    id: "winter",
    category: "season",
    label: "Mùa Đông Ấm Áp",
    shortLabel: "Đông",
    tagline: "Tuyết đầu mùa và tiếng lò sưởi êm dịu",
    scene: "winter_christmas",
    particle: "snow",
    petAccessory: "scarf",
    recommendedMood: "lofi",
    recommendedAmbient: "fireplace",
    recommendedAudioTag: "Chill Lo-fi",
  },
  tet: {
    id: "tet",
    category: "holiday",
    label: "Tết Nguyên Đán",
    shortLabel: "Tết",
    tagline: "Đèn lồng đỏ, hoa mai vàng & khai bút đầu xuân",
    scene: "tet_lanterns",
    particle: "tet_blossom",
    petAccessory: "tet",
    recommendedMood: "sakura",
    recommendedAmbient: "wind",
    recommendedAudioTag: "Tết",
  },
  mid_autumn: {
    id: "mid_autumn",
    category: "holiday",
    label: "Tết Trung Thu",
    shortLabel: "Trung Thu",
    tagline: "Đèn lồng thả trời đêm rằm tháng Tám",
    scene: "tet_lanterns",
    particle: "lanterns",
    petAccessory: "lantern",
    recommendedMood: "matcha",
    recommendedAmbient: "wind",
    recommendedAudioTag: "Trung Thu",
  },
  halloween: {
    id: "halloween",
    category: "holiday",
    label: "Đêm Halloween",
    shortLabel: "Halloween",
    tagline: "Trăng tròn, bí ngô ấm áp & không khí lo-fi huyền bí",
    scene: "halloween_moon",
    particle: "halloween",
    petAccessory: "witch",
    recommendedMood: "lofi",
    recommendedAmbient: "wind",
    recommendedAudioTag: "Halloween",
  },
  christmas: {
    id: "christmas",
    category: "holiday",
    label: "Giáng Sinh An Lành",
    shortLabel: "Giáng Sinh",
    tagline: "Cây thông nhỏ, tuyết rơi & lò sưởi đêm Noel",
    scene: "winter_christmas",
    particle: "snow",
    petAccessory: "santa",
    recommendedMood: "lofi",
    recommendedAmbient: "fireplace",
    recommendedAudioTag: "Giáng Sinh",
  },
};

export const SEASON_PACK_LIST: SeasonalVibePack[] = [
  SEASONAL_VIBE_PACKS.spring,
  SEASONAL_VIBE_PACKS.summer,
  SEASONAL_VIBE_PACKS.autumn,
  SEASONAL_VIBE_PACKS.winter,
];

export const HOLIDAY_PACK_LIST: SeasonalVibePack[] = [
  SEASONAL_VIBE_PACKS.tet,
  SEASONAL_VIBE_PACKS.mid_autumn,
  SEASONAL_VIBE_PACKS.halloween,
  SEASONAL_VIBE_PACKS.christmas,
];

// Bảng ngày Mùng 1 Tết & Rằm Trung Thu (Dương lịch) cho 2025–2030
const TET_DATES: Record<number, [number, number]> = {
  2025: [1, 29],
  2026: [2, 17],
  2027: [2, 6],
  2028: [1, 26],
  2029: [2, 13],
  2030: [2, 3],
};

const MID_AUTUMN_DATES: Record<number, [number, number]> = {
  2025: [10, 6],
  2026: [9, 25],
  2027: [9, 15],
  2028: [10, 3],
  2029: [9, 22],
  2030: [9, 12],
};

function dayDiffFrom(target: Date, year: number, month: number, day: number): number {
  const ref = new Date(year, month - 1, day);
  const current = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((current.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
}

export function detectCurrentSeasonalVibe(now: Date = new Date()): ResolvedSeasonalVibeId {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();

  // 1. Giáng Sinh (10/12 – 28/12)
  if (month === 12 && day >= 10 && day <= 28) {
    return "christmas";
  }

  // 2. Halloween (20/10 – 02/11)
  if ((month === 10 && day >= 20) || (month === 11 && day <= 2)) {
    return "halloween";
  }

  // 3. Tết Nguyên Đán (từ 10 ngày trước Mùng 1 đến Mùng 10)
  const tet = TET_DATES[year];
  if (tet) {
    const diff = dayDiffFrom(now, year, tet[0], tet[1]);
    if (diff >= -10 && diff <= 10) {
      return "tet";
    }
  }

  // 4. Trung Thu (từ 7 ngày trước đến 3 ngày sau Rằm tháng 8)
  const midAutumn = MID_AUTUMN_DATES[year];
  if (midAutumn) {
    const diff = dayDiffFrom(now, year, midAutumn[0], midAutumn[1]);
    if (diff >= -7 && diff <= 3) {
      return "mid_autumn";
    }
  }

  // 5. Theo 4 mùa trong năm
  if (month >= 2 && month <= 4) return "spring";
  if (month >= 5 && month <= 7) return "summer";
  if (month >= 8 && month <= 10) return "autumn";
  return "winter";
}

export interface AmbientChannelMeta {
  id: AmbientChannelId;
  label: string;
  description: string;
}

export const AMBIENT_CHANNELS: AmbientChannelMeta[] = [
  { id: "rain", label: "Mưa rơi", description: "Tiếng mưa dịu ngoài cửa sổ" },
  { id: "brown", label: "Nhiễu nâu", description: "Âm trầm ấm giúp tập trung sâu" },
  { id: "white", label: "Nhiễu trắng", description: "Che tạp âm nhẹ nhàng" },
  { id: "wind", label: "Gió nhẹ", description: "Tiếng gió thoảng qua tán cây" },
  { id: "fireplace", label: "Lò sưởi", description: "Tiếng củi ấm áp mùa đông" },
];

export interface PetEvolutionStage {
  stage: 1 | 2 | 3 | 4 | 5;
  title: string;
  minPoints: number;
  message: string;
}

export const PET_EVOLUTION_STAGES: PetEvolutionStage[] = [
  {
    stage: 1,
    title: "Trứng Mochi",
    minPoints: 0,
    message: "Hoàn thành 1 phiên Pomodoro đầu tiên để nở bạn mèo đồng hành nhé!",
  },
  {
    stage: 2,
    title: "Mèo Con Tò Mò",
    minPoints: 1,
    message: "Mèo Mochi vừa mở mắt và đang hào hứng học bài cùng bạn.",
  },
  {
    stage: 3,
    title: "Mèo Đeo Kính",
    minPoints: 4,
    message: "Bạn đã giữ nhịp học thật tốt! Mochi đã có kính đọc sách riêng.",
  },
  {
    stage: 4,
    title: "Mèo Học Giả",
    minPoints: 10,
    message: "Sự bền bỉ đáng nể! Mochi đã đeo huy hiệu học giả chăm chỉ.",
  },
  {
    stage: 5,
    title: "Mèo Đại Sư",
    minPoints: 20,
    message: "Cấp bậc cao nhất! Mochi tự hào đồng hành cùng thói quen vàng của bạn.",
  },
];

export function getPetStageForPoints(points: number): {
  current: PetEvolutionStage;
  next: PetEvolutionStage | null;
} {
  let current = PET_EVOLUTION_STAGES[0];
  for (const stage of PET_EVOLUTION_STAGES) {
    if (points >= stage.minPoints) {
      current = stage;
    }
  }
  const idx = PET_EVOLUTION_STAGES.findIndex((s) => s.stage === current.stage);
  const next =
    idx >= 0 && idx < PET_EVOLUTION_STAGES.length - 1
      ? PET_EVOLUTION_STAGES[idx + 1]
      : null;
  return { current, next };
}
