import { agents, getSnapshot, soloTrack, mountGame, type AgentId, type Game } from './index';

const canvas = document.querySelector('canvas')!;
const button = document.querySelector<HTMLButtonElement>('#start')!;
const result = document.querySelector<HTMLElement>('#result')!;
const picker = document.querySelector<HTMLFieldSetElement>('#agents')!;
const tokenMeter = document.querySelector<HTMLProgressElement>('#token-meter')!;
const stats = document.querySelector<HTMLElement>('#agent-stats')!;
let selected: AgentId = 'gpt';
const labels = Object.fromEntries(
  ['time', 'tokens', 'score', 'combo', 'status', 'metrics', 'rate'].map(id => [id, document.getElementById(id)!]),
);

function show(id: string, value: string): void {
  if (labels[id].textContent !== value) labels[id].textContent = value;
}

function update(game: Game, paused: boolean): void {
  const snapshot = getSnapshot(game);
  show('time', Math.ceil(snapshot.remainingSeconds) + ' s');
  show('tokens', String(Math.ceil(snapshot.tokens)));
  tokenMeter.value = snapshot.tokens;
  tokenMeter.dataset['effect'] = snapshot.effect ?? '';
  tokenMeter.dataset['connected'] = String(Boolean(snapshot.linkedNode));
  show('rate', `−${snapshot.tokenRate.toLocaleString('sr-Latn', { maximumFractionDigits: 2 })}/s`);
  labels['status'].dataset['effect'] = snapshot.effect ?? '';
  show('score', String(snapshot.score));
  show('combo', '×' + snapshot.combo);
  const finished = snapshot.result;
  result.hidden = !finished;
  picker.hidden = !finished && game.elapsedSeconds > 0;
  button.hidden = !finished && !paused;
  if (finished) {
    button.textContent = 'Igraj ponovo';
    show('status', finished.reason === 'time' ? 'Isteklo je 30 sekundi.' : 'Potrošeni su svi tokeni.');
    show('metrics', `${finished.score} poena · Najbolji combo ×${finished.bestCombo} · ${(finished.durationMs / 1000).toFixed(1)} s · Ušteda preko Air-a ${finished.savingsPct}%`);
    return;
  }
  button.textContent = game.elapsedSeconds > 0 ? 'Nastavi' : 'Igraj';
  if (paused && game.elapsedSeconds > 0) {
    show('status', 'Runda je pauzirana.');
    return;
  }
  const effects = [
    snapshot.feedback,
    snapshot.linkedNode ? 'Air veza · −85% potrošnje' : '',
    snapshot.shield ? 'Štit spreman' : '',
    snapshot.turboSeconds > 0 ? `Turbo ${snapshot.turboSeconds.toFixed(1)} s` : '',
  ].filter(Boolean);
  show('status', effects.join(' · ') || 'Preskoči prepreke i poveži se sa IDE čvorovima.');
}

let mounted = mountGame(canvas, soloTrack, update, selected);
function showAgentStats(): void {
  const { speed, jump, cost } = agents[selected];
  const percent = (value: number) => `${Math.round(value * 100)}%`;
  stats.textContent = `Brzina ${percent(speed)} · Snaga skoka ${percent(jump)} · Potrošnja ${percent(cost)}`;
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
});
