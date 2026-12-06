import { agents, getSnapshot, soloTrack, mountGame, setHold, type AgentId, type Game } from './index';

const canvas = document.querySelector('canvas')!;
const button = document.querySelector<HTMLButtonElement>('#start')!;
const result = document.querySelector<HTMLElement>('#result')!;
const picker = document.querySelector<HTMLFieldSetElement>('#agents')!;
const tokenMeter = document.querySelector<HTMLProgressElement>('#token-meter')!;
const stats = document.querySelector<HTMLElement>('#agent-stats')!;
const tokenRateFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const lowTokenThreshold = 20;
let selected: AgentId = 'gpt';
const labels = Object.fromEntries(
  ['time', 'tokens', 'score', 'combo', 'status', 'metrics', 'rate', 'boost', 'guard', 'magnet', 'power-event', 'item-buffs', 'chain']
    .map(id => [id, document.getElementById(id)!]),
);

function show(id: string, value: string): void {
  if (labels[id].textContent !== value) labels[id].textContent = value;
}

function setHidden(element: HTMLElement, hidden: boolean): void {
  if (element.hidden !== hidden) element.hidden = hidden;
}

function setData(element: HTMLElement, name: string, value: string): void {
  if (element.dataset[name] !== value) element.dataset[name] = value;
}

function showPower(id: string, text: string): void {
  show(id, text);
  setHidden(labels[id], !text);
}

function update(game: Game, paused: boolean): void {
  const snapshot = getSnapshot(game);
  show('time', Math.floor(snapshot.elapsedSeconds) + ' s');
  const tokens = Math.ceil(snapshot.tokens);
  show('tokens', String(tokens));
  if (tokenMeter.value !== tokens) tokenMeter.value = tokens;
  setData(tokenMeter, 'effect', snapshot.effect ?? '');
  setData(tokenMeter, 'connected', String(Boolean(snapshot.linkedNode)));
  setData(tokenMeter, 'low', String(tokens <= lowTokenThreshold));
  show('rate', `−${tokenRateFormat.format(snapshot.tokenRate)}/s`);
  setData(labels['status'], 'effect', snapshot.effect ?? '');
  show('score', String(snapshot.score));
  show('combo', '×' + snapshot.combo);
  const finished = snapshot.result;
  const seconds = (remaining: number) => `${(Math.ceil(remaining * 10) / 10).toFixed(1)} s`;
  showPower('boost', !finished && snapshot.turboSeconds > 0 ? `» Smart Boost · ${seconds(snapshot.turboSeconds)}` : '');
  showPower('guard', !finished && snapshot.shield ? '⬡ Shield · 1 hit' : '');
  showPower('magnet', !finished && snapshot.magnetSeconds > 0 ? `∩ Web Magnet · ${seconds(snapshot.magnetSeconds)}` : '');
  const showEvent = snapshot.effect === 'refill' || snapshot.effect === 'shield-hit' || snapshot.effect === 'item';
  setData(labels['power-event'], 'effect', snapshot.effect ?? '');
  showPower('power-event', !finished && showEvent ? snapshot.feedback : '');
  showPower('chain', !finished && snapshot.swingChain > 0 ? `Air chain ×${snapshot.swingChain}` : '');
  showPower('item-buffs', finished ? '' : [
    snapshot.contextPack ? '◎ +25% range' : '',
    snapshot.stashedCombo !== null ? `↶ ×${snapshot.stashedCombo}` : '',
    snapshot.breakpointSeconds > 0 ? `Ⅱ ${seconds(snapshot.breakpointSeconds)}` : '',
  ].filter(Boolean).join(' · '));
  setHidden(result, !finished);
  setHidden(picker, !finished && snapshot.elapsedSeconds > 0);
  setHidden(button, !finished && !paused);
  const action = finished ? 'Play again' : snapshot.elapsedSeconds > 0 ? 'Continue' : 'Play';
  if (button.textContent !== action) button.textContent = action;
  if (finished) {
    show('status', 'You ran out of tokens.');
    show('metrics', `${finished.score} points · Best combo ×${finished.bestCombo} · ${(finished.durationMs / 1000).toFixed(1)} s · Token savings with Air ${finished.savingsPct}%`);
    return;
  }
  if (paused && snapshot.elapsedSeconds > 0) {
    show('status', 'The round is paused.');
    return;
  }
  const effects = [
    snapshot.feedback,
    snapshot.linkedNode ? 'Air link · 85% lower token use' : '',
  ].filter(Boolean);
  show('status', effects.join(' · ') || 'Avoid obstacles and connect to IDE nodes.');
}

let mounted = mountGame(canvas, soloTrack, update, selected);
function showAgentStats(): void {
  const { speed, jump, cost } = agents[selected];
  const percent = (value: number) => `${Math.round(value * 100)}%`;
  stats.textContent = `Speed ${percent(speed)} · Jump power ${percent(jump)} · Token use ${percent(cost)}`;
}
picker.addEventListener('change', () => {
  const next = picker.querySelector<HTMLInputElement>('input:checked')?.value;
  if (!next || !Object.hasOwn(agents, next)) return;
  selected = next as AgentId;
  showAgentStats();
  if (mounted.game.elapsedSeconds === 0) {
    mounted.destroy();
    mounted = mountGame(canvas, soloTrack, update, selected);
  }
});
showAgentStats();
button.addEventListener('click', () => {
  if (mounted.game.result) {
    mounted.destroy();
    mounted = mountGame(canvas, soloTrack, update, selected);
  }
  button.blur();
  mounted.start();
  if (mounted.game.elapsedSeconds === 0 && mounted.game.grounded) {
    setHold(mounted.game, true);
    setHold(mounted.game, false);
  }
});
