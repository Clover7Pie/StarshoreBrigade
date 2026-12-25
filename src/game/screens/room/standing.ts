// 甲板上站著的玩家：真的角色、造型和劍。大廳只有自己，房間裡每個人一格。
import type { Group } from 'three';
import { type Body, loadBody } from '../../battle/show/flat';
import { defaultCostume } from '../../campaign/save';
import { swordIds } from '../../puppet/load';
import { Puppet } from '../../puppet/puppet';
import type { Loadout } from '../../../online/room';
import type { ResourceScope } from '../../stage/resources';
import type { Stage } from '../../stage/stage';
import type { Standee } from '../../stage/standee';
import { across, dials, front, span } from '../formation/deck';

/** 站在哪一格、穿什麼。at 是畫面左右的比例（0～1）。 */
export interface Stand { readonly key: number; readonly at: number; readonly loadout: Loadout; readonly ready: boolean }
interface Actor { look: string; wanted: string; body: Body | null; standee: Standee | null; loading: boolean; x: number; toX: number; hop: number; cheer: number }

const lookOf = ({ hero, weapon, costume }: Loadout) => [hero, weapon, costume ?? defaultCostume].join('/');

export class Standing {
  private readonly actors = new Map<number, Actor>();
  private readonly forged = swordIds();
  private stands: readonly Stand[] = [];
  private tall = 0;
  private footed = -1;
  private alive = true;
  private request = 0;
  private last = performance.now();

  constructor(private readonly stage: Stage, private readonly scope: ResourceScope, _layer: Group) {
    this.request = requestAnimationFrame(this.frame);
  }

  /** foot 是腳底在畫面多高（0～1），step 是一格多寬、room 是頭頂到腳底最多多高（都是畫面高度的比例）。empty 是還沒有人的格子。 */
  place(stands: readonly Stand[], empty: readonly number[], { foot, step, room }: { readonly foot: number; readonly step: number; readonly room: number }) {
    const { clientWidth: wide, clientHeight: high } = this.stage.canvas;
    if (!wide || !high) return;
    const aspect = wide / high, tall = Math.max(1, Math.min(step * 1.95, room) * span);
    if (this.footed >= 0) this.stage.unfoot(this.footed);
    this.footed = this.stage.footing(foot);
    const resized = Math.abs(tall - this.tall) > .02;
    this.tall = tall;
    this.stands = stands;
    const spots = [...stands.map(({ at, ready }) => ({ at, open: 1, chosen: ready ? 1 : 0 })), ...empty.map(at => ({ at, open: 0, chosen: 0 }))];
    dials.forEach((dial, i) => {
      const spot = spots[i];
      dial.x = spot ? across(spot.at, aspect, front) : 99; dial.z = front + .02; dial.open = spot?.open ?? 0; dial.chosen = spot?.chosen ?? 0; dial.aimed = 0;
    });
    for (const [key, actor] of this.actors) if (!stands.some(stand => stand.key === key)) { if (actor.standee) this.stage.dismiss(actor.standee); this.actors.delete(key); }
    for (const { key, at, loadout, ready } of stands) {
      const x = across(at, aspect, front);
      let actor = this.actors.get(key);
      if (!actor) this.actors.set(key, actor = { look: '', wanted: '', body: null, standee: null, loading: false, x, toX: x, hop: 0, cheer: 0 });
      if (Math.abs(actor.toX - x) > .05) actor.hop = 1;
      actor.toX = x;
      if (this.stage.calm) { actor.x = x; actor.hop = 0; }
      if (resized && actor.body) { if (actor.standee) this.stage.dismiss(actor.standee); actor.standee = this.stage.stand(actor.body.standing(tall)); }
      actor.wanted = lookOf(loadout);
      void this.dress(actor, loadout);
      this.greet(actor, ready);
    }
  }
  private readonly ready = new WeakSet<Actor>();
  /** 按下準備就舉一下劍。 */
  private greet(actor: Actor, ready: boolean) {
    if (ready === this.ready.has(actor)) return;
    if (!ready) { this.ready.delete(actor); return; }
    this.ready.add(actor);
    actor.body?.play('win'); actor.cheer = 1500;
  }

  /** 換成要的角色、造型和劍。連換好幾次時只有最後那次算數。 */
  private async dress(actor: Actor, loadout: Loadout) {
    if (actor.loading || actor.look === actor.wanted) return;
    actor.loading = true;
    const look = actor.wanted, [hero, weapon, costume] = look.split('/') as [string, string, string];
    try {
      const body = await loadBody(this.scope, hero, this.forged.includes(weapon) ? weapon : 'basic', costume);
      if (!this.alive || ![...this.actors.values()].includes(actor)) return;
      if (actor.standee) this.stage.dismiss(actor.standee);
      const first = !actor.look;
      actor.body = body; actor.standee = this.stage.stand(body.standing(this.tall)); actor.look = look;
      body.play(first ? 'greet' : 'win'); actor.cheer = first ? 0 : 1500;
    } catch (cause) {
      if (this.alive) console.warn('房間的人沒載到', look, cause);
      actor.look = look;
    } finally { actor.loading = false; }
    if (this.alive && actor.look !== actor.wanted) void this.dress(actor, loadout);
  }

  /** 一格的人在畫面上從哪到哪（畫面高度的比例），給名牌和點擊範圍用。 */
  headline() { return this.stage.screen(0, this.tall, front)[1]; }

  private readonly frame = (now: number) => {
    this.request = requestAnimationFrame(this.frame);
    const ms = Math.min(100, now - this.last);
    this.last = now;
    if (this.stage.paused) return;
    const near = 1 - Math.exp(-ms / 85);
    for (const { key } of this.stands) {
      const actor = this.actors.get(key);
      if (!actor?.body || !actor.standee) continue;
      const { body, standee } = actor;
      actor.x += (actor.toX - actor.x) * near;
      actor.hop = Math.max(0, actor.hop - ms / 340);
      if (actor.cheer > 0 && (actor.cheer -= ms) <= 0 && body.player.action === 'win') body.play('idle');
      if (body instanceof Puppet) body.follow(this.stage);
      body.player.advance(ms); body.draw();
      standee.place(actor.x + (body instanceof Puppet ? body.travel : 0), front, this.stage.calm ? 0 : Math.sin(actor.hop * Math.PI) * .3);
    }
  };
  dispose() { this.alive = false; cancelAnimationFrame(this.request); if (this.footed >= 0) this.stage.unfoot(this.footed); }
}
