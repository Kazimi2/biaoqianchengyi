/** 一枚标签最多四个字。超出的内容不进入衣面，也不会被当作有效标签。 */
export const TAG_MAX_CHARS = 4;

export function tagChars(text: string): string[] {
  return Array.from(text).slice(0, TAG_MAX_CHARS);
}
