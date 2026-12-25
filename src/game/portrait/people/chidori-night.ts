import type { Person } from '../types';
import chidori from './chidori';

/** 夜間信使服：同一個姿勢換衣服，呼吸、圍巾和辮子的動法都一樣。 */
export default { ...chidori, id: 'chidori-night' } satisfies Person;
