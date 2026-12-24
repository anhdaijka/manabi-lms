import type { StaticImageData } from "next/image";
import pixelMascotSquadImg from "@/assets/images/pixel_mascot_squad_1798130958568.jpg";
import pixelArcadeSkyImg from "@/assets/images/pixel_arcade_sky_1798130959782.jpg";
import pixelArcadeDungeonImg from "@/assets/images/pixel_arcade_dungeon_1798130960975.jpg";
import pixelEmptyChatImg from "@/assets/images/pixel_empty_chat_1798130960473.jpg";
import pixelBadgeTrophyImg from "@/assets/images/pixel_badge_trophy_1798130960926.jpg";

export const PIXEL_ART_ASSETS: Record<
  "mascotSquad" | "arcadeSky" | "arcadeDungeon" | "emptyChat" | "badgeTrophy",
  StaticImageData
> = {
  mascotSquad: pixelMascotSquadImg,
  arcadeSky: pixelArcadeSkyImg,
  arcadeDungeon: pixelArcadeDungeonImg,
  emptyChat: pixelEmptyChatImg,
  badgeTrophy: pixelBadgeTrophyImg,
};

export type MascotId = "mochi" | "kitsune" | "koro" | "hoot" | "bao" | "sora";

export type XpSourceId =
  | "lesson_complete"
  | "submission"
  | "pomodoro"
  | "flashcards"
  | "discussion"
  | "daily_streak"
  | "daily_quest"
  | "minigame_defense"
  | "minigame_boss"
  | "minigame_link";

export type DailyQuestId =
  | "study_focus"
  | "memory_play"
  | "social_bond";

export interface MascotConfig {
  id: MascotId;
  name: string;
  species: string;
  tagline: string;
  personality: string;
  accentHex: string;
  eggTint: string;
  ultimateName: string;
  ultimateDesc: string;
  patLines: string[];
  studyTips: string[];
  routeGreetings: {
    home: string;
    learn: string;
    lesson: string;
    arcade: string;
    studio: string;
    admin: string;
  };
  celebrateLine: string;
}

export const MASCOT_ROSTER: MascotConfig[] = [
  {
    id: "mochi",
    name: "Mèo Mochi",
    species: "Mèo Tam Thể",
    tagline: "Ấm áp & cổ vũ dịu dàng",
    personality: "Hiền lành, luôn nhắc bạn giữ nhịp học bền bỉ không áp lực.",
    accentHex: "#F59E0B",
    eggTint: "#FDE68A",
    ultimateName: "Bánh Mochi Hồi Phục",
    ultimateDesc: "Hồi +1 máu thành lũy & quét nhẹ thiên thạch gần nhất",
    patLines: [
      "Meow~ Cảm ơn bạn đã xoa đầu! Học thêm 10 phút nữa nhé!",
      "Hôm nay bạn đã cố gắng rất tốt rồi đó, cứ từ tốn từng bước thôi.",
      "Mochi thích nghe tiếng mưa cùng bạn khi ôn từ vựng lắm!",
    ],
    studyTips: [
      "Mẹo Mochi: Chia bài dài sang chế độ Đọc Từng Bước để nhẹ mắt hơn.",
      "Mẹo Mochi: Bấm trực tiếp vào từ vựng để nghe phát âm tự động (TTS).",
      "Mẹo Mochi: Chạy 1 phiên Pomodoro 25 phút sẽ nhận ngay +35 XP đó!",
    ],
    routeGreetings: {
      home: "Chào mừng đến ManabiLMS! Nhập mã lớp hoặc đăng nhập để học cùng Mochi nhé.",
      learn: "Chào ngày mới! Hôm nay chúng mình mở bài học nào trước nhỉ?",
      lesson: "Mochi ngồi ngay đây đọc bài cùng bạn. Thử bấm vào từ mới để nghe phát âm nha!",
      arcade: "Đến giờ vừa học vừa chơi rồi! Vượt thử thách kiến thức chưa học được x1.8 XP đó!",
      studio: "Chào thầy/cô! Mochi cổ vũ thầy/cô soạn bài giảng thật đẹp hôm nay.",
      admin: "Xin chào Quản trị viên! Hệ thống đã sẵn sàng để bạn điều hành.",
    },
    celebrateLine: "Tuyệt vời quá! Meow~ Mochi vừa lớn thêm một chút nhờ XP của bạn!",
  },
  {
    id: "kitsune",
    name: "Cáo Kitsune",
    species: "Cáo Thần Đền Cổ",
    tagline: "Thông thái & mẹo nhớ chữ",
    personality: "Sắc sảo, yêu thích các quy tắc mặt chữ Kanji, Hán tự và ngữ pháp.",
    accentHex: "#EA580C",
    eggTint: "#FED7AA",
    ultimateName: "Hồ Ly Ngưng Đọng",
    ultimateDesc: "Đóng băng toàn bộ thiên thạch & đồng hồ trong 5 giây",
    patLines: [
      "Kon kon~ Tinh thần học hỏi của bạn thật đáng nể!",
      "Đừng ngại những từ khó — giải mã kiến thức chưa học thưởng tới x1.8 XP đấy!",
      "Ôn lại bài cũ trong Game Phòng Thủ là bí kíp nhớ lâu gấp đôi.",
    ],
    studyTips: [
      "Mẹo Kitsune: Bật chế độ Chạm hiện phiên âm để tự kiểm tra trí nhớ chủ động.",
      "Mẹo Kitsune: Mở Bảng Luyện Viết (Alt + D) chép lại chữ khó 3 lần là thuộc ngay.",
      "Mẹo Kitsune: Nhìn vào cột Hán Việt để suy luận nghĩa của từ chưa từng gặp!",
    ],
    routeGreetings: {
      home: "Chào lữ khách tri thức! Cáo Kitsune sẽ dẫn lối bạn vào lớp học.",
      learn: "Kiến thức hôm qua đã được lưu vào kho game ôn tập rồi. Bắt đầu thôi!",
      lesson: "Hãy chú ý các bảng từ vựng trong bài — chúng sẽ hóa thành cổ ngữ trong game đấy.",
      arcade: "Sẵn sàng mở khóa cổ ngữ chưa? Những viên ngọc vàng ẩn chứa x1.8 XP!",
      studio: "Bài giảng rõ cấu trúc bảng và phiên âm sẽ giúp học sinh ôn cực hiệu quả!",
      admin: "Kitsune đã điểm danh toàn bộ lớp học và hồ sơ sẵn sàng cho Admin.",
    },
    celebrateLine: "Sắc bén lắm! Ngọn lửa hồ ly vừa bùng sáng với điểm XP mới!",
  },
  {
    id: "koro",
    name: "Shiba Koro",
    species: "Cún Shiba Inu",
    tagline: "Năng lượng & ăn mừng streak",
    personality: "Hoạt bát, cực kỳ hào hứng mỗi khi bạn phá kỷ lục hoặc hoàn thành bài!",
    accentHex: "#D97706",
    eggTint: "#FEF3C7",
    ultimateName: "Cú Húc Siêu Chí Mạng",
    ultimateDesc: "Gây x2 sát thương tức thì & nhân đôi thanh Combo",
    patLines: [
      "Gâu gâu! Đập tay cái nào — chuỗi ngày học của bạn cháy quá!",
      "Tiến lên! Chỉ thêm vài điểm XP nữa là Koro tiến hóa cấp mới rồi!",
      "Chơi 1 ván Đấu Boss Cổ Ngữ để khởi động não không bạn ơi?",
    ],
    studyTips: [
      "Mẹo Koro: Đánh dấu hoàn thành bài học để nhận ngay +50 XP nhé!",
      "Mẹo Koro: Làm đủ 3 Nhiệm vụ ngày giúp bạn bỏ túi thêm +50 XP thưởng.",
      "Mẹo Koro: Dùng phím tắt Alt + P để bật nhanh đồng hồ tập trung.",
    ],
    routeGreetings: {
      home: "Xin chào! Koro vẫy đuôi chờ bạn đăng nhập vào lớp học nè!",
      learn: "Bùng nổ năng lượng nào! Vào lớp hoàn thành 1 bài để giữ chuỗi streak nhé!",
      lesson: "Cố lên bạn ơi! Đọc xong bài này bấm Hoàn thành để ăn mừng nha!",
      arcade: "Vào đấu trường thôi! Koro đã sẵn sàng lao tới hạ gục Boss cùng bạn!",
      studio: "Hoan hô thầy/cô! Lớp học hôm nay chắc chắn sẽ rất sôi nổi!",
      admin: "Chào sếp Admin! Chúc một phiên điều hành mượt mà không lỗi!",
    },
    celebrateLine: "GÂU GÂU! Đỉnh của chóp! Koro nhảy cẫng lên vì bạn luôn nè!",
  },
  {
    id: "hoot",
    name: "Cú Mèo Hoot",
    species: "Cú Học Giả",
    tagline: "Điềm tĩnh & chuyên đọc sâu",
    personality: "Trầm ổn, yêu sự tĩnh lặng của chế độ Tối dịu và tiếng nhiễu nâu.",
    accentHex: "#6366F1",
    eggTint: "#E0E7FF",
    ultimateName: "Con Mắt Tri Thức",
    ultimateDesc: "Tự động soi sáng cặp đúng & làm chậm nhịp rơi",
    patLines: [
      "Hoo hoo... Tâm tĩnh thì chữ tự khắc in sâu vào trí nhớ.",
      "Nếu mỏi mắt, hãy thử đổi sang nền Giấy ấm hoặc chế độ Tối dịu nhé.",
      "Đặt câu hỏi trong mục Thảo luận lớp cũng giúp bạn hiểu sâu hơn gấp bội.",
    ],
    studyTips: [
      "Mẹo Hoot: Bấm Alt + Z để bật chế độ Tập trung Zen khi đọc bài dài.",
      "Mẹo Hoot: Kết hợp Nhiễu nâu 35% + Tiếng mưa 25% tạo không gian đọc siêu êm.",
      "Mẹo Hoot: Xem lại Sổ lỗi sai trước khi bước vào trận đấu Boss.",
    ],
    routeGreetings: {
      home: "Chào bạn. Hãy đăng nhập hoặc nhập mã lớp để vào thư viện học tập.",
      learn: "Mọi lớp học và tiến độ của bạn đều được sắp xếp ngăn nắp tại đây.",
      lesson: "Thư thái đọc từng đoạn nhỏ. Hoot sẽ giữ không gian thật yên tĩnh cho bạn.",
      arcade: "Quan sát thật kỹ trước khi nối mạch cổ ngữ — độ chính xác tạo nên bậc thầy.",
      studio: "Mọi giáo trình và bài chấm của thầy/cô đều sẵn sàng để tinh chỉnh.",
      admin: "Báo cáo tổng quan và nhật ký hệ thống đã được cập nhật đầy đủ.",
    },
    celebrateLine: "Xuất sắc. Thêm một cột mốc tri thức đáng tự hào cho bạn và Hoot.",
  },
  {
    id: "bao",
    name: "Gấu Trúc Bao",
    species: "Gấu Trúc Chill",
    tagline: "Thư giãn, lofi & nghỉ đúng giờ",
    personality: "Dễ thương, mê trà matcha, nhạc lofi và luôn nhắc bạn giữ sức khỏe.",
    accentHex: "#10B981",
    eggTint: "#D1FAE5",
    ultimateName: "Lá Chắn Rừng Trúc",
    ultimateDesc: "Chặn 1 đòn tấn công của Boss & giữ nguyên chuỗi Combo",
    patLines: [
      "Học chăm nhưng nhớ uống một ngụm nước mát nhé bạn ơi!",
      "Mở Không gian Học tập bật chút tiếng mưa hoặc lofi cho đỡ căng thẳng nào.",
      "Bao vừa nhai tre vừa cổ vũ bạn từ góc màn hình đây!",
    ],
    studyTips: [
      "Mẹo Bao: Chọn bảng màu Giấy Matcha giúp đọc bảng từ vựng lâu không chói mắt.",
      "Mẹo Bao: Nghỉ ngắn 5 phút sau mỗi phiên Pomodoro để não kịp ghi nhớ.",
      "Mẹo Bao: Bấm Alt + M để bật hoặc tắt âm thanh nền bất kỳ lúc nào.",
    ],
    routeGreetings: {
      home: "Chào bạn hiền! Ghé vào ManabiLMS học một chút thật chill nhé.",
      learn: "Hít thở sâu nào — chọn một bài vừa sức hoặc chơi một ván Nối Mạch nhẹ nhàng!",
      lesson: "Nếu bài hơi nhiều chữ, thu gọn các mục chưa đọc để cảm thấy thật thoải mái nhé.",
      arcade: "Chơi game ôn từ vựng thư giãn nào! Không áp lực, chỉ có niềm vui và XP!",
      studio: "Thầy/cô vất vả rồi! Nhớ nhâm nhi tách trà khi chấm bài nha.",
      admin: "Mọi thứ đang chạy êm ru. Admin kiểm tra nhanh các mục cần duyệt nhé!",
    },
    celebrateLine: "Quá chill luôn! Bao tặng bạn một cành trúc may mắn kèm thật nhiều XP!",
  },
  {
    id: "sora",
    name: "Rồng Con Sora",
    species: "Rồng Trời Pixel",
    tagline: "Bứt phá & chinh phục bài khó",
    personality: "Dũng cảm, luôn thôi thúc bạn chinh phục Boss Vượt Cấp và mục tiêu lớn.",
    accentHex: "#0EA5E9",
    eggTint: "#BAE6FD",
    ultimateName: "Hơi Thở Sao Băng",
    ultimateDesc: "Phun lửa ngọc lục bảo tiêu diệt ngay 3 mục tiêu trên màn hình!",
    patLines: [
      "Gào~ Sức mạnh của chúng ta tăng lên sau từng bài học bạn hoàn thành!",
      "Dám bật chế độ Thử thách Kiến thức Chưa Học (x1.8 XP) cùng Sora không?",
      "Đừng bỏ cuộc trước câu khó — mỗi lần sai là một bước gần hơn tới chiến thắng!",
    ],
    studyTips: [
      "Mẹo Sora: Nạp đầy thanh Tuyệt Chiêu trong Game Phòng Thủ để Sora phun lửa quét màn!",
      "Mẹo Sora: Căn đúng vùng xanh trên Thanh Tụ Lực khi đấu Boss để gây sát thương x2!",
      "Mẹo Sora: Thu thập đủ 1.200 XP để đánh thức Hào Quang Đại Sư cho linh vật.",
    ],
    routeGreetings: {
      home: "Chào chiến binh ngôn ngữ! Nhập mã lớp hoặc đăng nhập để cất cánh cùng Sora!",
      learn: "Hành trình chinh phục ngoại ngữ tiếp tục! Hôm nay ta phá đảo bài nào?",
      lesson: "Nắm chắc lý thuyết bài này rồi mang đi tiêu diệt Boss trong Góc Game nhé!",
      arcade: "Đấu trường mở cửa! Bật Thử thách Vượt Cấp để săn thưởng x1.8 XP nào!",
      studio: "Thầy/cô đang rèn nên những bài giảng đỉnh cao cho thế hệ học viên mới!",
      admin: "Trung tâm chỉ huy toàn cảnh đã sẵn sàng dưới quyền điều phối của Admin!",
    },
    celebrateLine: "BÙNG NỔ! Đôi cánh của Sora rực sáng cùng nguồn XP bạn vừa chinh phục!",
  },
];

export const MASCOT_MAP: Record<MascotId, MascotConfig> = MASCOT_ROSTER.reduce(
  (acc, m) => {
    acc[m.id] = m;
    return acc;
  },
  {} as Record<MascotId, MascotConfig>
);

export const DAILY_GAME_XP_CAP = 180;

export interface XpRuleMeta {
  source: XpSourceId;
  label: string;
  xpText: string;
  description: string;
}

export const XP_EARNING_RULES: XpRuleMeta[] = [
  {
    source: "lesson_complete",
    label: "Hoàn thành bài học",
    xpText: "+50 XP",
    description: "Đánh dấu hoàn thành bài giảng lần đầu tiên",
  },
  {
    source: "submission",
    label: "Nộp bài tập thực hành",
    xpText: "+40 XP",
    description: "Hoàn thành Quiz hoặc bài Nói/Viết trong lớp",
  },
  {
    source: "pomodoro",
    label: "Hoàn thành 1 phiên Pomodoro",
    xpText: "+35 XP",
    description: "Tập trung trọn vẹn phiên đồng hồ học tập",
  },
  {
    source: "daily_streak",
    label: "Điểm danh chuỗi ngày học",
    xpText: "+25 XP",
    description: "Mỗi ngày quay lại học bài cùng linh vật",
  },
  {
    source: "minigame_defense",
    label: "Chơi 3 Game 2D Pixel",
    xpText: "+15 – 55 XP",
    description: "Thưởng x1.3 bài đang học, x1.8 thử thách chưa học (tối đa 180 XP/ngày)",
  },
  {
    source: "flashcards",
    label: "Ôn trọn bộ Flashcard",
    xpText: "+20 XP",
    description: "Lật ôn hết bộ thẻ từ vựng trong bài",
  },
  {
    source: "discussion",
    label: "Thảo luận cùng lớp học",
    xpText: "+15 XP",
    description: "Đặt câu hỏi hoặc giúp bạn học (tối đa 3 lần/ngày)",
  },
];

export interface PetXpEvolutionStage {
  stage: 1 | 2 | 3 | 4 | 5;
  title: string;
  minXp: number;
  badgeLabel: string;
  description: string;
}

export const PET_XP_EVOLUTION_STAGES: PetXpEvolutionStage[] = [
  {
    stage: 1,
    title: "Mầm Học Tập",
    minXp: 0,
    badgeLabel: "Cấp 1 · Khởi đầu",
    description: "Trứng pixel đang chờ những điểm XP đầu tiên để nở ra!",
  },
  {
    stage: 2,
    title: "Tân Binh Chăm Chỉ",
    minXp: 100,
    badgeLabel: "Cấp 2 · Đã nở",
    description: "Linh vật đã nở trọn vẹn và sẵn sàng đồng hành mọi lúc.",
  },
  {
    stage: 3,
    title: "Học Giả Đeo Kính",
    minXp: 300,
    badgeLabel: "Cấp 3 · Học giả",
    description: "Khoác thêm cặp kính tri thức pixel siêu bảnh!",
  },
  {
    stage: 4,
    title: "Tinh Anh Ngôn Ngữ",
    minXp: 650,
    badgeLabel: "Cấp 4 · Tinh anh",
    description: "Đeo huy hiệu danh dự chứng nhận sự bền bỉ đáng nể.",
  },
  {
    stage: 5,
    title: "Bậc Thầy Hào Quang",
    minXp: 1200,
    badgeLabel: "Cấp 5 · Đại sư",
    description: "Hào quang sao vàng lấp lánh — đỉnh cao thói quen học tập!",
  },
];

export function getPetEvolutionForXp(xp: number): {
  current: PetXpEvolutionStage;
  next: PetXpEvolutionStage | null;
  progressPct: number;
} {
  let current = PET_XP_EVOLUTION_STAGES[0];
  for (const st of PET_XP_EVOLUTION_STAGES) {
    if (xp >= st.minXp) {
      current = st;
    }
  }
  const idx = PET_XP_EVOLUTION_STAGES.findIndex((s) => s.stage === current.stage);
  const next =
    idx >= 0 && idx < PET_XP_EVOLUTION_STAGES.length - 1
      ? PET_XP_EVOLUTION_STAGES[idx + 1]
      : null;

  const progressPct = next
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(((xp - current.minXp) / Math.max(1, next.minXp - current.minXp)) * 100)
        )
      )
    : 100;

  return { current, next, progressPct };
}

export function getStudentLevelForXp(xp: number): {
  level: number;
  xpInLevel: number;
  xpPerLevel: number;
} {
  const xpPerLevel = 200;
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(safeXp / xpPerLevel) + 1;
  const xpInLevel = safeXp % xpPerLevel;
  return { level, xpInLevel, xpPerLevel };
}

export interface DailyQuestConfig {
  id: DailyQuestId;
  title: string;
  rewardXp: number;
  hint: string;
}

export const DAILY_QUESTS: DailyQuestConfig[] = [
  {
    id: "study_focus",
    title: "Học 1 bài hoặc hoàn thành 1 phiên Pomodoro",
    rewardXp: 20,
    hint: "Tự động hoàn thành khi bạn đánh dấu học xong bài hoặc hết 1 phiên đồng hồ",
  },
  {
    id: "memory_play",
    title: "Chơi 1 ván Game 2D hoặc ôn bộ Flashcard",
    rewardXp: 20,
    hint: "Mở Góc Game để luyện lại từ vựng đã học và nhận thưởng XP",
  },
  {
    id: "social_bond",
    title: "Xoa đầu Linh vật hoặc Thảo luận cùng lớp",
    rewardXp: 10,
    hint: "Bấm vào Linh vật góc dưới phải hoặc gửi 1 tin nhắn hỏi đáp trong bài học",
  },
];
