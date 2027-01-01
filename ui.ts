export type GamePhase = 'menu' | 'playing' | 'paused' | 'won' | 'lost';

const CONTROLS_HTML = `
  <div style="text-align:left; font-size:13px; line-height:1.6; background:rgba(0,0,0,0.55); padding:12px 16px; border:1px solid #4a5d3f; margin:12px 0;">
    <div><b>Movement:</b> WASD move | Shift sprint | Space jump | C crouch | Z prone</div>
    <div><b>Weapons:</b> Left-Click fire | Right-Click scope (Sniper) | R reload | 1/2/3 switch</div>
    <div><b>System:</b> Mouse look (Pointer Lock) | Esc pause menu</div>
  </div>
`;

export class GameUI {
  private root: HTMLElement;
  private overlay: HTMLElement;
  private hud: HTMLElement;
  private scopeOverlay: HTMLElement;
  private hudCompass!: HTMLElement;
  private hudStats!: HTMLElement;
  private hudMission!: HTMLElement;

  constructor(private onStart: () => void, private onResume: () => void, private onRestart: () => void) {
    this.root = document.getElementById('ui-root')!;
    this.root.style.cssText = 'position:fixed;inset:0;pointer-events:none;font-family:monospace;color:#d8f0c8;user-select:none;';

    this.scopeOverlay = document.createElement('div');
    this.scopeOverlay.style.cssText =
      'display:none;position:fixed;inset:0;border:120px solid rgba(0,0,0,0.94);box-sizing:border-box;background:radial-gradient(circle,transparent 35%,rgba(0,0,0,0.92) 70%);';
    this.scopeOverlay.innerHTML =
      '<div style="position:fixed;left:50%;top:0;bottom:0;width:1px;background:rgba(80,255,120,0.6);"></div>' +
      '<div style="position:fixed;top:50%;left:0;right:0;height:1px;background:rgba(80,255,120,0.6);"></div>';

    this.hud = document.createElement('div');
    this.hud.style.cssText = 'display:none;position:fixed;inset:0;pointer-events:none;';
    this.hud.innerHTML = `
      <div id="hud-compass" style="position:fixed;top:12px;left:50%;transform:translateX(-50%);background:rgba(12,18,10,0.65);border:1px solid #4a5d3f;padding:4px 16px;font-size:13px;"></div>
      <div id="hud-mission" style="position:fixed;top:12px;left:16px;background:rgba(12,18,10,0.65);border:1px solid #4a5d3f;padding:6px 12px;font-size:12px;"></div>
      <div style="position:fixed;top:50%;left:50%;width:12px;height:12px;transform:translate(-50%,-50%);border:1px solid rgba(180,255,160,0.85);border-radius:50%;"></div>
      <div id="hud-stats" style="position:fixed;bottom:14px;left:16px;right:16px;display:flex;justify-content:space-between;background:rgba(12,18,10,0.65);border:1px solid #4a5d3f;padding:8px 16px;font-size:14px;"></div>
    `;

    this.overlay = document.createElement('div');
    this.overlay.style.cssText =
      'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(10,16,8,0.82);pointer-events:auto;padding:24px;text-align:center;';

    this.root.append(this.scopeOverlay, this.hud, this.overlay);
    this.hudCompass = this.hud.querySelector('#hud-compass')!;
    this.hudMission = this.hud.querySelector('#hud-mission')!;
    this.hudStats = this.hud.querySelector('#hud-stats')!;
    this.setPhase('menu');
  }

  setPhase(phase: GamePhase): void {
    this.hud.style.display = phase === 'playing' ? 'block' : 'none';
    if (phase !== 'playing') this.scopeOverlay.style.display = 'none';

    if (phase === 'playing') {
      this.overlay.style.display = 'none';
      return;
    }

    this.overlay.style.display = 'flex';
    const btnStyle = 'padding:10px 28px;font-family:monospace;font-size:15px;cursor:pointer;background:#3a5f2a;color:#eefce5;border:1px solid #7fb363;margin-top:8px;';

    if (phase === 'menu') {
      this.overlay.innerHTML = `
        <h1 style="margin:0 0 6px;letter-spacing:2px;">DELTA FORCE (1998) — PROTOTYPE</h1>
        <div style="font-size:13px;opacity:0.85;margin-bottom:6px;">Mission: Clear 2 enemy compounds, then extract at the green flare (North).</div>
        ${CONTROLS_HTML}
        <button id="btn-start" style="${btnStyle}">START MISSION</button>
      `;
      this.overlay.querySelector('#btn-start')!.addEventListener('click', () => this.onStart());
    } else if (phase === 'paused') {
      this.overlay.innerHTML = `
        <h2 style="margin:0 0 6px;letter-spacing:2px;">PAUSED</h2>
        ${CONTROLS_HTML}
        <button id="btn-resume" style="${btnStyle}">RESUME</button>
        <button id="btn-restart" style="${btnStyle};background:#4a4a3a;">RESTART</button>
      `;
      this.overlay.querySelector('#btn-resume')!.addEventListener('click', () => this.onResume());
      this.overlay.querySelector('#btn-restart')!.addEventListener('click', () => this.onRestart());
    } else if (phase === 'won') {
      this.overlay.innerHTML = `
        <h1 style="color:#66ff88;">MISSION ACCOMPLISHED</h1>
        <div>Extracted safely from EZ Bravo.</div>
        <button id="btn-restart" style="${btnStyle}">PLAY AGAIN</button>
      `;
      this.overlay.querySelector('#btn-restart')!.addEventListener('click', () => this.onRestart());
    } else {
      this.overlay.innerHTML = `
        <h1 style="color:#ff5555;">MIA — MISSION FAILED</h1>
        <div>Operator neutralized.</div>
        <button id="btn-restart" style="${btnStyle}">RETRY</button>
      `;
      this.overlay.querySelector('#btn-restart')!.addEventListener('click', () => this.onRestart());
    }
  }

  updateHUD(data: {
    headingDeg: number;
    hp: number;
    stance: string;
    weaponName: string;
    ammo: number;
    reserve: number;
    reloading: boolean;
    scoped: boolean;
    objectivesCompleted: number;
    objectivesTotal: number;
    enemiesAlive: number;
    extractionReady: boolean;
  }): void {
    this.scopeOverlay.style.display = data.scoped ? 'block' : 'none';
    this.hudCompass.textContent = `HDG ${String(Math.round(data.headingDeg)).padStart(3, '0')}°`;
    this.hudMission.innerHTML = `OBJ: ${data.objectivesCompleted}/${data.objectivesTotal} | HOSTILES: ${data.enemiesAlive}${data.extractionReady ? ' | <b style="color:#55ff77;">EXTRACT NORTH</b>' : ''}`;
    this.hudStats.innerHTML = `
      <div>HP: <b>${Math.max(0, Math.round(data.hp))}</b> | STANCE: <b>${data.stance.toUpperCase()}</b></div>
      <div>${data.weaponName} — ${data.reloading ? 'RELOADING...' : `${data.ammo} / ${data.reserve}`}</div>
    `;
  }
}
