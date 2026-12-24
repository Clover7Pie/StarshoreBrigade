import { describe, expect, test } from 'vitest';
import { voices, banned } from '../../src/game/story/voices';
import { type Beat, lines, lessons } from '../../src/game/tutorial/lessons';
import { lessonOf } from '../../src/game/tutorial/tutor';

const all = (Object.entries(lines) as [Beat, typeof lines[Beat]][]).flatMap(([beat, line]) => [[beat, line.who, line.say], [beat, line.who, line.spare]] as const);

describe('教學的每一句', () => {
  test('每一課都有話說，而且有不一樣的備選', () => {
    for (const lesson of lessons) expect(lines[lesson]).toBeDefined();
    for (const { say, spare } of Object.values(lines)) expect(spare).not.toBe(say);
    expect(new Set(all.map(([, , text]) => text)).size).toBe(all.length);
    for (const beat of Object.keys(lines) as Beat[]) expect(lessons).toContain(lessonOf(beat));
  });
  test.each(all)('%s（%s）「%s」不超過 12 個字，不提規則術語，不出現算式', (_, __, text) => {
    // 標點不算字，連標點也不能長到塞不下。
    expect(text.replace(/[，。！？、]/g, '').length).toBeLessThanOrEqual(12);
    expect(text.length).toBeLessThanOrEqual(12);
    expect(text).not.toMatch(/[0-9０-９＋+×=＝%％−-]|傷害|防禦|充能|連消|手牌|波次|階段|張數|機率|倍/);
  });
  test.each(all)('%s（%s）「%s」照這個人的口吻', (_, who, text) => {
    const { breath, never } = voices[who]!;
    for (const part of text.split(/[，。！？、]/)) expect(part.length).toBeLessThanOrEqual(breath);
    for (const word of [...never, ...banned]) expect(text).not.toContain(word);
    for (const [other, voice] of Object.entries(voices)) if (other !== who) for (const word of voice.only) expect(text).not.toContain(word);
  });
});
