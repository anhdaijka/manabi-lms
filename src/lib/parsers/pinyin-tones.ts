export type PinyinTone = 1 | 2 | 3 | 4 | 5;

const TONE_1 = /[āēīōūǖĀĒĪŌŪǕ]/;
const TONE_2 = /[áéíóúǘÁÉÍÓÚǗ]/;
const TONE_3 = /[ǎěǐǒǔǚǍĚǏǑǓǙ]/;
const TONE_4 = /[àèìòùǜÀÈÌÒÙǛ]/;

export function detectPinyinTone(syllable: string): PinyinTone {
  if (TONE_1.test(syllable) || /1$/.test(syllable)) return 1;
  if (TONE_2.test(syllable) || /2$/.test(syllable)) return 2;
  if (TONE_3.test(syllable) || /3$/.test(syllable)) return 3;
  if (TONE_4.test(syllable) || /4$/.test(syllable)) return 4;
  return 5;
}

export function getPinyinToneClass(tone: PinyinTone): string {
  switch (tone) {
    case 1:
      return "text-sky-600 dark:text-sky-400";
    case 2:
      return "text-emerald-600 dark:text-emerald-400";
    case 3:
      return "text-violet-600 dark:text-violet-400";
    case 4:
      return "text-rose-600 dark:text-rose-400";
    default:
      return "text-slate-500 dark:text-slate-400";
  }
}
