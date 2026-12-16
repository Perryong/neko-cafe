import '@fontsource-variable/nunito';
import '@fontsource-variable/dm-sans';
import './style.css';
import {createSimulation, type Action} from './simulation';
import {createStage} from './stage';
import {portrait} from './portraits';
import {icon} from './icons';
import {PERCHES, isWalkable, type Point} from './layout';

const params = new URLSearchParams(location.search);
// Developer stress population: ?cats=100
const sim = createSimulation(Number(params.get('seed')) || 7301, Number(params.get('cats')) || 5);
const app = document.querySelector<HTMLDivElement>('#app')!;

const activityText: Record<string, string> = {
  walking: 'Strolling', running: 'Dashing', resting: 'Napping', grooming: 'Grooming', perching: 'Perched',
  jumping: 'Mid-jump', petting: 'Enjoying pets', eating: 'Snacking', playing: 'Batting the ball',
};
const actions: [Action | 'follow', string, string][] = [
  ['pet', 'hand-heart', 'Pet'], ['treat', 'cookie', 'Treat'], ['ball', 'circle-dot', 'Ball'],
  ['call', 'megaphone', 'Call'], ['run', 'rabbit', 'Run'], ['perch', 'sofa', 'Perch'], ['jump', 'arrow-up-from-line', 'Hop down'],
  ['follow', 'focus', 'Follow'],
];

app.innerHTML = `
<header class="bar">
  <h1>${icon('coffee')} Neko Café</h1>
  <div class="time">
    <button id="pause" aria-pressed="false">${icon('pause')}<span>Pause</span></button>
    <button id="speed" aria-label="Speed 1×">${icon('footprints')}<span>1×</span></button>
    <button id="overview">${icon('rotate-ccw')}<span>Reset view</span></button>
    <label class="toggle"><input id="reduced" type="checkbox"> Calm camera</label>
  </div>
</header>
<main class="stage" aria-describedby="help">
  <div class="cat-marker" aria-hidden="true"></div>
  <p id="paused-badge" class="badge" hidden>${icon('pause')} Paused</p>
</main>
<aside class="panel">
  <h2 class="sr-only">Residents</h2>
  <ul class="roster" role="listbox" aria-label="Residents"></ul>
  <section class="selected">
    <div class="who"><img alt=""><div><h2 id="name"></h2><p id="doing"></p></div></div>
    <div class="actions">${actions.map(([a, i, l]) =>
      `<button data-action="${a}"${a === 'follow' ? ' aria-pressed="false"' : ''}>${icon(i)}<span>${l}</span></button>`).join('')}</div>
    <p id="feedback" role="status" aria-live="polite"></p>
  </section>
  <p id="help" class="help">Tap a cat to select it · tap the floor to send it there · tap furniture to send it up · drag to orbit, pinch or scroll to zoom · drag the ball to throw it · arrow keys/WASD steer, Shift runs · J hops down · V follows · Space pauses.</p>
</aside>`;

const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!;
const roster = $('.roster'), feedback = $('#feedback'), marker = $('.cat-marker');
let selected = sim.cats[0].id, paused = false, following = false, speed = 1;
const current = () => sim.cats.find(c => c.id === selected)!;
const say = (text: string) => { feedback.textContent = text; };

roster.innerHTML = sim.cats.map(c => `<li><button role="option" data-id="${c.id}">
  <img alt="" src="${portrait(c.resident.appearance.coat)}"><span>${c.name}</span></button></li>`).join('');
roster.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-id]');
  if (b) select(b.dataset.id!);
});

function select(id: string) {
  selected = id;
  stage.select(id);
  if (following) stage.follow(true);
  const c = current();
  marker.textContent = c.name;
  $('.who img').setAttribute('src', portrait(c.resident.appearance.coat));
  $('#name').textContent = c.name;
  $('#doing').textContent = activityText[c.activity];
  for (const b of roster.querySelectorAll<HTMLButtonElement>('[data-id]'))
    b.setAttribute('aria-selected', String(b.dataset.id === id));
  say('');
}

function command(action: Action, point?: Point & {run?: boolean}) {
  const c = current();
  if (paused) return action === 'steer' ? undefined : say('Resume time to give commands.');
  if (action === 'perch' && !point) {
    // Nearest perch nobody else is using; the sim enforces the reservation.
    point = [...PERCHES].sort((a, b) => Math.hypot(a.landing.x - c.x, a.landing.z - c.z) - Math.hypot(b.landing.x - c.x, b.landing.z - c.z))
      .find(p => sim.command(c.id, 'perch', p.landing))?.landing;
    return say(point ? `${c.name} heads for a perch.` : `Every perch is taken — ${c.name} stays put.`);
  }
  const ok = sim.command(c.id, action, point);
  const lines: Partial<Record<Action, string>> = {
    pet: `${c.name} leans into your hand.`, treat: `A dish of biscuits for ${c.name}.`,
    ball: `${c.name} eyes the ball.`, call: `${c.name} trots over.`, run: `${c.name} dashes off.`, jump: `${c.name} hops down.`,
    move: `${c.name} wanders over.`, perch: `${c.name} sizes up the jump.`,
  };
  if (action !== 'steer') say(ok ? lines[action] ?? '' : action === 'perch'
    ? `That spot is taken — ${c.name} waits.` : `${c.name} can't get there.`);
}

app.querySelector('.actions')!.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-action]');
  if (!b) return;
  const a = b.dataset.action as Action | 'follow';
  a === 'follow' ? toggleFollow() : command(a);
});

function toggleFollow(on = !following) {
  following = on;
  $('[data-action="follow"]').setAttribute('aria-pressed', String(on));
  stage.follow(on);
}

const stage = createStage($('.stage'), sim, {
  select: id => id === selected ? toggleFollow(true) : select(id),
  move: (point, perch) => command(perch ? 'perch' : 'move', point),
  ball: p => {
    if (paused) return;
    const target = isWalkable(p) ? p : {x: sim.ball.x, z: sim.ball.z};
    // Throw: the ball rolls from where it is toward the release point.
    const dx = target.x - sim.ball.x, dz = target.z - sim.ball.z, d = Math.hypot(dx, dz) || 1;
    Object.assign(sim.ball, {vx: dx / d * Math.min(6, d * 2), vz: dz / d * Math.min(6, d * 2)});
    say('The ball skitters across the floor.');
  },
  steer: (dx, dz, run) => command('steer', {x: dx, z: dz, run}),
  tick: dt => {
    if (paused) return;
    sim.step(dt * speed);
    stage.advanceClock(dt * speed);
    $('#doing').textContent = activityText[current().activity];
  },
});

const pauseButton = $<HTMLButtonElement>('#pause');
function setPaused(value: boolean) {
  paused = value;
  pauseButton.setAttribute('aria-pressed', String(paused));
  pauseButton.innerHTML = paused ? `${icon('play')}<span>Resume</span>` : `${icon('pause')}<span>Pause</span>`;
  $('#paused-badge').hidden = !paused;
}
pauseButton.addEventListener('click', () => setPaused(!paused));
window.addEventListener('keydown', e => {
  if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement)) {
    e.preventDefault(); setPaused(!paused);
  }
  if (e.target instanceof HTMLInputElement || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyJ') command('jump');
  if (e.code === 'KeyV') toggleFollow();
});
$('#overview').addEventListener('click', () => {
  toggleFollow(false);
});
const reduced = $<HTMLInputElement>('#reduced');
const speedButton = $<HTMLButtonElement>('#speed');
speedButton.addEventListener('click', () => {
  speed = speed === 1 ? .5 : speed === .5 ? .25 : 1;
  const label = speed === 1 ? '1×' : speed === .5 ? '½×' : '¼×';
  speedButton.setAttribute('aria-label', `Speed ${label}`);
  speedButton.querySelector('span')!.textContent = label;
});
reduced.checked = matchMedia('(prefers-reduced-motion: reduce)').matches;
reduced.addEventListener('change', () => stage.setReduced(reduced.checked));

select(selected);
// Test/benchmark hook.
Object.assign(window, {neko: {sim, stage, state: () => ({paused, following, selected, speed})}});
