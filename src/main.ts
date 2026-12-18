import '@fontsource-variable/nunito';
import '@fontsource-variable/dm-sans';
import './style.css';
import {createSimulation, type Action, type Activity} from './simulation';
import {createStage} from './stage';
import {portrait} from './portraits';
import {icon} from './icons';
import {DEFAULT_LAYOUT, PERCHES, PIECES, isWalkable, type PieceId, type Placement, type Point} from './layout';
import {COATS, favorites, type Appearance, type Resident} from './residents';
import {DEFAULT_SETTINGS, loadSave, openStorage, writeSave, type Settings} from './save';
import {createAudio} from './audio';
import {openViewer} from './viewer';
import {WEATHERS} from './environment';

const params = new URLSearchParams(location.search);
// Developer stress population (?cats=100) neither loads nor saves.
const dev = params.has('cats');
const storage = dev ? null : openStorage();
const loaded = dev ? {status: 'fresh' as const, data: undefined} : loadSave(storage);
const seed = Number(params.get('seed')) || 7301;
const settings: Settings = {...DEFAULT_SETTINGS, ...loaded.data?.settings};
const sim = createSimulation(seed, loaded.data
  ? {residents: loaded.data.residents, active: loaded.data.active, torn: loaded.data.world.torn, layout: loaded.data.world.layout}
  : Number(params.get('cats')) || 5,
  {time: settings.time, hour: settings.hour, weather: settings.weather, lights: settings.lights});
sim.quiet = settings.quiet;
const audio = createAudio();
audio.setMuted(settings.muted);
const app = document.querySelector<HTMLDivElement>('#app')!;

const activityText: Record<Activity, string> = {
  walking: 'Strolling', running: 'Dashing', resting: 'Napping', grooming: 'Grooming', perching: 'Perched',
  jumping: 'Mid-jump', petting: 'Enjoying pets', eating: 'Snacking', playing: 'Playing',
  socializing: 'Grooming a friend', staring: 'Staring someone down', swatting: 'Swatting', chasing: 'Chasing',
  carrying: 'Carrying a toy', tugging: 'Tug of war',
  sunbathing: 'Sunbathing', watching: 'Watching the rain', hiding: 'Hiding from thunder', scratching: 'Scratching the post',
  boxed: 'In the box', litter: 'Using the litter tray', drinking: 'Drinking water', stretching: 'Stretching', kneading: 'Kneading',
};
const actions: [Action | 'follow', string, string][] = [
  ['pet', 'hand-heart', 'Pet'], ['treat', 'cookie', 'Treat'], ['ball', 'circle-dot', 'Ball'],
  ['toy', 'paw-print', 'Toy'], ['lure', 'feather', 'Lure'],
  ['call', 'megaphone', 'Call'], ['run', 'rabbit', 'Run'], ['perch', 'sofa', 'Perch'], ['jump', 'arrow-up-from-line', 'Hop down'],
  ['follow', 'focus', 'Follow'],
];
const toyNames: Record<string, string> = {ball: 'the ball', fish: 'the plush fish', mouse: 'the plush mouse', lure: 'the feather lure'};

app.innerHTML = `
<header class="bar">
  <h1>${icon('coffee')} Neko Café</h1>
  <p id="clock" aria-live="off"></p>
  <div class="time">
    <button id="residents-open">${icon('users')}<span>Residents</span></button>
    <button id="room-open">${icon('sun')}<span>Room</span></button>
    <button id="rearrange">${icon('sofa')}<span>Rearrange</span></button>
    <button id="mute">${icon('volume-2')}<span>Mute</span></button>
    <button id="viewer-open">${icon('clapperboard')}<span>Motion viewer</span></button>
    <button id="tidy">${icon('sparkles')}<span>Tidy</span></button>
    <button id="pause" aria-pressed="false">${icon('pause')}<span>Pause</span></button>
    <button id="speed" aria-label="Speed 1×">${icon('footprints')}<span>1×</span></button>
    <button id="overview">${icon('rotate-ccw')}<span>Reset view</span></button>
    <label class="toggle"><input id="reduced" type="checkbox"> Calm camera</label>
  </div>
</header>
<p id="notice" class="notice" role="alert" hidden></p>
<main class="stage" aria-describedby="help">
  <div class="cat-marker" aria-hidden="true"></div>
  <p id="paused-badge" class="badge" hidden>${icon('pause')} Paused</p>
  <div class="edit-bar" role="toolbar" aria-label="Rearrange" hidden>
    <p class="edit-note" aria-live="polite"></p>
    <div class="edit-actions">
      <button data-edit="rotate">${icon('rotate-cw')}<span>Rotate</span></button>
      <button data-edit="undo">${icon('undo-2')}<span>Undo</span></button>
      <button data-edit="reset">${icon('rotate-ccw')}<span>Reset layout</span></button>
      <button data-edit="cancel">${icon('x')}<span>Cancel</span></button>
      <button data-edit="done" class="primary">${icon('check')}<span>Done</span></button>
    </div>
  </div>
</main>
<aside class="panel">
  <h2 class="sr-only">Residents in the café</h2>
  <ul class="roster" role="listbox" aria-label="Residents in the café"></ul>
  <section class="selected">
    <div class="who"><img alt=""><div><h2 id="name"></h2><p id="doing"></p></div></div>
    <div class="actions">${actions.map(([a, i, l]) =>
      `<button data-action="${a}"${a === 'follow' ? ' aria-pressed="false"' : ''}>${icon(i)}<span>${l}</span></button>`).join('')}</div>
    <p id="feedback" role="status" aria-live="polite"></p>
  </section>
  <p id="help" class="help">Tap a cat to select it · tap the floor to send it there · tap furniture to send it up · drag to orbit, pinch or scroll to zoom · drag the ball to throw it · arrow keys/WASD steer, Shift runs · J hops down · V follows · Space pauses.</p>
  <p class="download"><a href="neko-cafe.html" download>${icon('download')}<span>Download offline copy</span></a></p>
</aside>
<dialog id="residents" aria-label="Residents">
  <header><h2>Residents</h2><button id="residents-close">${icon('x')}<span>Close</span></button></header>
  <ul class="rows"></ul>
  <button id="admit">${icon('plus')}<span>Admit a new cat</span></button>
  <section class="detail"></section>
</dialog>
<dialog id="room" aria-label="Room">
  <header><h2>Room</h2><button id="room-close">${icon('x')}<span>Close</span></button></header>
  <fieldset><legend>Time of day</legend>
    <label><input type="radio" name="time" value="local"> Local time</label>
    <label><input type="radio" name="time" value="manual"> Manual</label>
    <label><input type="radio" name="time" value="accelerated"> Accelerated day</label>
  </fieldset>
  <label class="field">Hour <input id="hour" type="range" min="0" max="24" step=".25"></label>
  <label class="field">Weather <select id="weather">${WEATHERS.map(w => `<option value="${w}">${w[0].toUpperCase() + w.slice(1)}</option>`).join('')}</select></label>
  <label class="toggle"><input id="lights" type="checkbox"> Lights</label>
  <label class="toggle"><input id="quiet" type="checkbox"> Quiet cats</label>
</dialog>`;

const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!;
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const roster = $('.roster'), feedback = $('#feedback'), marker = $('.cat-marker');
const dialog = $<HTMLDialogElement>('#residents'), rows = $('.rows'), detail = $('.detail');
let selected = sim.cats[0].id, paused = false, following = false;
let speed = settings.speed;
const current = () => sim.cats.find(c => c.id === selected) ?? sim.cats[0];
const say = (text: string) => { feedback.textContent = text; };
const active = (r: Resident) => sim.cats.some(c => c.resident === r);

// --- Saving ---------------------------------------------------------------
const notice = $('#notice');
function warn(text: string, dismissible: boolean) {
  notice.innerHTML = esc(text) + (dismissible ? ` <button id="notice-close">Dismiss</button>` : '');
  notice.hidden = false;
  notice.querySelector('#notice-close')?.addEventListener('click', () => { notice.hidden = true; });
}
const unavailable = 'Saving is unavailable — progress lasts until you close this tab.';
if (!dev && loaded.status === 'unavailable') warn(unavailable, false);
if (loaded.status === 'recovered') warn(loaded.data
  ? "Some saved data couldn't be read and was repaired. The original was kept as a backup."
  : "Your saved café couldn't be read, so a fresh one was started. The old save was kept as a backup.", true);
let savedVersion = -1, lastSave = 0;
function persist() {
  if (dev || !storage) return;
  savedVersion = sim.version; lastSave = performance.now();
  const ok = writeSave(storage, {
    version: 1, active: sim.cats.map(c => c.id), residents: sim.residents,
    // An accelerated day saves where its clock has got to, so a reload carries on from there.
    settings: {...settings, hour: settings.time === 'accelerated' ? sim.env.hour : settings.hour, speed, reduced: reduced.checked}, world: {torn: [...sim.torn], layout: sim.layout()},
  });
  if (!ok) warn(unavailable, false);
}
window.addEventListener('pagehide', persist);

// --- Roster strip and selected cat -----------------------------------------
function renderRoster() {
  roster.innerHTML = sim.cats.map(c => `<li><button role="option" data-id="${c.id}" aria-selected="${c.id === selected}">
    <img alt="" src="${portrait(c.resident.appearance)}"><span>${esc(c.name)}</span></button></li>`).join('');
}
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
  $('.who img').setAttribute('src', portrait(c.resident.appearance));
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
    toy: `${c.name} goes after a toy.`, lure: `The lure dances — ${c.name} crouches.`,
  };
  const failed: Partial<Record<Action, string>> = {perch: `That spot is taken — ${c.name} waits.`, toy: 'No free toy right now.'};
  if (action !== 'steer') say(ok ? lines[action] ?? '' : failed[action] ?? `${c.name} can't get there.`);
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

let frame = 0;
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
    if (sim.version !== savedVersion && performance.now() - lastSave > 2000) persist();
    if (paused) return;
    sim.step(dt * speed);
    stage.advanceClock(dt * speed);
    audio.update(sim.env);
    $('#doing').textContent = activityText[current().activity];
    showClock();
    if (++frame % 10 === 0) {
      const available = sim.available(selected);
      for (const b of app.querySelectorAll<HTMLButtonElement>('.actions [data-action]'))
        b.disabled = available[b.dataset.action as Action] === false;
    }
  },
});

// --- Residents dialog -------------------------------------------------------
function renderRows() {
  rows.innerHTML = sim.residents.map((r, i) => {
    const inside = active(r);
    return `<li data-row="${r.id}">
      <img alt="" src="${portrait(r.appearance)}">
      <div class="who-row"><strong>${esc(r.name)}</strong><span class="state">${inside ? 'In café' : 'Out'}</span></div>
      <div class="row-actions">
        <button data-do="up"${i === 0 ? ' disabled' : ''}>${icon('arrow-up')}<span>Move up</span></button>
        <button data-do="down"${i === sim.residents.length - 1 ? ' disabled' : ''}>${icon('arrow-down')}<span>Move down</span></button>
        ${inside
          ? `<button data-do="out"${sim.cats.length <= 1 ? ' disabled' : ''}>${icon('log-out')}<span>Send out</span></button>`
          : `<button data-do="in"${sim.cats.length >= 100 ? ' disabled' : ''}>${icon('log-in')}<span>Readmit</span></button>`}
        <button data-do="edit">${icon('pencil')}<span>Edit</span></button>
        <button data-do="journal">${icon('book-open')}<span>Journal</span></button>
      </div></li>`;
  }).join('');
  $<HTMLButtonElement>('#admit').disabled = sim.cats.length >= 100;
}
function rosterChanged() {
  renderRows(); renderRoster();
  if (!sim.cats.some(c => c.id === selected)) select(sim.cats[0].id);
  else select(selected);
  persist();
}
function sendOut(id: string) {
  const order = sim.residents.map(r => r.id), wasSelected = id === selected;
  if (!sim.leave(id)) return;
  if (wasSelected) {
    // Next active roster entry after the one that left, wrapping around.
    const after = [...order.slice(order.indexOf(id) + 1), ...order].find(o => sim.cats.some(c => c.id === o))!;
    selected = after;
    toggleFollow(false);
  }
  rosterChanged();
  say(`${sim.residents.find(r => r.id === id)!.name} slips out through the flap.`);
}
rows.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-do]');
  if (!b) return;
  const id = b.closest<HTMLElement>('[data-row]')!.dataset.row!;
  const ids = sim.residents.map(r => r.id), i = ids.indexOf(id);
  const action = b.dataset.do;
  if (action === 'up' || action === 'down') {
    const j = action === 'up' ? i - 1 : i + 1;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    sim.reorder(ids); rosterChanged();
    rows.querySelector<HTMLButtonElement>(`[data-row="${id}"] [data-do="${action}"]`)?.focus();
  }
  if (action === 'out') sendOut(id);
  if (action === 'in' && sim.admit(id)) { rosterChanged(); say(`${sim.residents[i].name} pads back in.`); }
  if (action === 'edit') showEditor(sim.residents[i]);
  if (action === 'journal') showJournal(sim.residents[i]);
});
$('#admit').addEventListener('click', () => {
  const cat = sim.admit();
  if (!cat) return;
  rosterChanged();
  say(`${cat.name} wanders in through the flap.`);
  showEditor(cat.resident);
});

function showEditor(r: Resident) {
  const draft: Appearance = {...r.appearance};
  detail.innerHTML = `<form class="editor"><h3>Edit ${esc(r.name)}</h3>
    <img class="preview" alt="Preview">
    <label>Name <input name="name" maxlength="20" value="${esc(r.name)}"></label>
    <label>Coat <select name="coat">${COATS.map(c => `<option${c === draft.coat ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
    <label>Collar <input name="collar" type="color" value="${draft.collar}"></label>
    <label>Size <input name="size" type="range" min="0.85" max="1.15" step="0.01" value="${draft.size}"></label>
    <p class="error" role="alert"></p>
    <div class="form-actions"><button type="submit">Save</button><button type="button" data-cancel>Cancel</button></div></form>`;
  const form = detail.querySelector('form')!, preview = form.querySelector('img')!;
  const field = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const refresh = () => {
    Object.assign(draft, {coat: field('coat').value, collar: field('collar').value, size: Number(field('size').value)});
    preview.src = portrait(draft);
  };
  refresh();
  form.addEventListener('input', refresh);
  form.querySelector('[data-cancel]')!.addEventListener('click', () => { detail.innerHTML = ''; });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = field('name').value.trim();
    if (!name) { form.querySelector('.error')!.textContent = "Name can't be empty."; return; }
    if (!sim.rename(r.id, name)) {
      const other = sim.residents.find(o => o !== r && o.name.toLowerCase() === name.toLowerCase());
      form.querySelector('.error')!.textContent = `Another cat is already called ${other?.name ?? name}.`;
      return;
    }
    Object.assign(r.appearance, draft);
    detail.innerHTML = '';
    rosterChanged();
  });
  detail.scrollIntoView({block: 'nearest'});
  field('name').focus();
}

function showJournal(r: Resident) {
  const fav = favorites(r), nameOf = (id: string) => sim.residents.find(o => o.id === id)?.name ?? id;
  const placeOf = (id: string) => PERCHES.find(p => p.id === id)?.label ?? id;
  const list = (items: string[]) => items.length ? items.map(esc).join(', ') : 'Nothing yet.';
  detail.innerHTML = `<div class="journal"><h3>${esc(r.name)}'s journal</h3>
    <dl><dt>Favorite spots</dt><dd class="places">${list(fav.places.map(placeOf))}</dd>
    <dt>Favorite companions</dt><dd class="companions">${list(fav.companions.map(nameOf))}</dd>
    <dt>Favorite toy</dt><dd class="toy">${fav.toy ? esc(toyNames[fav.toy] ?? fav.toy) : 'Nothing yet.'}</dd></dl>
    <h4>Recent moments</h4>
    ${r.journal.length ? `<ol>${[...r.journal].reverse().map(m => `<li>${esc(m.text)}</li>`).join('')}</ol>` : '<p>Nothing yet.</p>'}</div>`;  detail.scrollIntoView({block: 'nearest'});
}

$('#residents-open').addEventListener('click', () => { renderRows(); detail.innerHTML = ''; dialog.showModal(); });
$('#residents-close').addEventListener('click', () => dialog.close());

// --- Header controls ---------------------------------------------------------
$('#tidy').addEventListener('click', () => { sim.tidy(); say('Toys tidied away.'); });
const pauseButton = $<HTMLButtonElement>('#pause');
function setPaused(value: boolean) {
  paused = value;
  pauseButton.setAttribute('aria-pressed', String(paused));
  pauseButton.innerHTML = paused ? `${icon('play')}<span>Resume</span>` : `${icon('pause')}<span>Pause</span>`;
  $('#paused-badge').hidden = !paused;
  audio.setActive(!paused);
}
pauseButton.addEventListener('click', () => setPaused(!paused));
window.addEventListener('keydown', e => {
  // Café shortcuts stay out of every open dialog (Residents, Room, Motion viewer).
  if (document.querySelector('dialog[open]')) return;
  if (editing) return editKey(e);
  if (e.code === 'KeyE' && !(e.target instanceof HTMLInputElement) && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) return openEditor();
  if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement)) {
    e.preventDefault(); setPaused(!paused);
  }
  if (e.target instanceof HTMLInputElement || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyJ') command('jump');
  if (e.code === 'KeyV') toggleFollow();
});
$('#overview').addEventListener('click', () => toggleFollow(false));

// --- Rearrange: move the furniture while time stands still ---------------------
const editBar = $<HTMLDivElement>('.edit-bar'), editNote = $<HTMLParagraphElement>('.edit-note');
let editing: {original: Placement[]; history: Placement[][]; wasPaused: boolean; chosen?: PieceId} | undefined;
const pieceName = (id: PieceId) => PIECES.find(p => p.id === id)!.label;
const capitalise = (s: string) => s[0].toUpperCase() + s.slice(1);
function openEditor() {
  if (editing) return;
  editing = {original: sim.layout(), history: [], wasPaused: paused};
  setPaused(true);
  editBar.hidden = false;
  for (const el of document.querySelectorAll<HTMLElement>('.bar .time, .panel')) el.inert = true;
  stage.edit(true, {
    pick: id => { editing!.chosen = id; stage.choose(id); editNote.textContent = `${capitalise(pieceName(id))} selected. Drag it, or press Rotate.`; },
    drop: (id, x, z) => change(id, p => ({...p, x, z})),
  });
  editNote.textContent = 'Drag a piece of furniture to move it. Select one and press Rotate to turn it.';
}
/** Try a change to one piece; a refused change leaves the room as it was and says why. */
function change(id: PieceId, update: (p: Placement) => Placement) {
  if (!editing) return;
  const now = sim.layout(), next = now.map(p => p.id === id ? update(p) : p);
  editing.chosen = id; stage.choose(id);
  apply(next, id, `Moved ${pieceName(id)}.`, now);
}
function apply(next: Placement[], id: PieceId | undefined, done: string, now = sim.layout()) {
  const problem = sim.arrange(next, id);
  if (problem) { editNote.textContent = problem; return false; }
  editing!.history.push(now); editNote.textContent = done; return true;
}
function editAction(action: string) {
  if (!editing) return;
  const chosen = editing.chosen;
  if (action === 'rotate') {
    if (!chosen) { editNote.textContent = 'Select a piece of furniture first.'; return; }
    change(chosen, p => ({...p, turn: ((p.turn + 1) % 4) as Placement['turn']}));
    if (editNote.textContent?.startsWith('Moved')) editNote.textContent = `Turned ${pieceName(chosen)}.`;
  }
  if (action === 'undo') {
    const previous = editing.history.pop();
    if (!previous) { editNote.textContent = 'Nothing to undo.'; return; }
    const problem = sim.arrange(previous);
    if (problem) { editing.history.push(previous); editNote.textContent = problem; } else editNote.textContent = 'Undone.';
  }
  if (action === 'reset') apply(DEFAULT_LAYOUT, undefined, 'The furniture is back where it started.');
  if (action === 'cancel') { sim.arrange(editing.original); closeEditor(); say('The room is as it was.'); }
  if (action === 'done') { closeEditor(); say('The cats look around the new room.'); }
}
function closeEditor() {
  if (!editing) return;
  const wasPaused = editing.wasPaused;
  editing = undefined;
  sim.replan();
  stage.edit(false);
  editBar.hidden = true;
  for (const el of document.querySelectorAll<HTMLElement>('.bar .time, .panel')) el.inert = false;
  setPaused(wasPaused);
  persist();
}
function editKey(e: KeyboardEvent) {
  if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return;
  const step = .25, chosen = editing?.chosen;
  const nudge: Record<string, [number, number]> = {ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step]};
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') editAction('undo');
  else if (e.ctrlKey || e.metaKey || e.altKey) return;
  else if (e.code === 'KeyR') editAction('rotate');
  else if (e.code === 'Escape') editAction('cancel');
  else if (e.code === 'Enter') editAction('done');
  else if (nudge[e.code] && chosen) { const [dx, dz] = nudge[e.code]; change(chosen, p => ({...p, x: p.x + dx, z: p.z + dz})); }
  else if (e.code !== 'Space') return;
  e.preventDefault();
}
editBar.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-edit]');
  if (b) editAction(b.dataset.edit!);
});
$('#rearrange').addEventListener('click', openEditor);
const reduced = $<HTMLInputElement>('#reduced');
const speedButton = $<HTMLButtonElement>('#speed');
function showSpeed() {
  const label = speed === 1 ? '1×' : speed === .5 ? '½×' : '¼×';
  speedButton.setAttribute('aria-label', `Speed ${label}`);
  speedButton.querySelector('span:not(.icon)')!.textContent = label;
}
speedButton.addEventListener('click', () => {
  speed = speed === 1 ? .5 : speed === .5 ? .25 : 1;
  showSpeed(); persist();
});
reduced.checked = loaded.data?.settings.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
stage.setReduced(reduced.checked);
reduced.addEventListener('change', () => { stage.setReduced(reduced.checked); persist(); });
showSpeed();

// --- Room: time, weather, lights, quiet cats, sound ----------------------------
const roomDialog = $<HTMLDialogElement>('#room'), hour = $<HTMLInputElement>('#hour');
const weather = $<HTMLSelectElement>('#weather'), lights = $<HTMLInputElement>('#lights'), quiet = $<HTMLInputElement>('#quiet');
const clock = $('#clock');
function showClock() {
  const h = sim.env.hour, mins = Math.floor(h * 60) % 1440;
  const text = `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')} · ${sim.env.weather[0].toUpperCase() + sim.env.weather.slice(1)}`;
  if (clock.textContent !== text) clock.textContent = text;
}
function syncRoom() {
  const e = sim.env;
  for (const r of roomDialog.querySelectorAll<HTMLInputElement>('[name=time]')) r.checked = r.value === e.time;
  hour.value = String(e.hour); hour.disabled = e.time !== 'manual';
  weather.value = e.weather; lights.checked = e.lights; quiet.checked = sim.quiet;
  showClock();
}
function applyRoom() {
  const time = roomDialog.querySelector<HTMLInputElement>('[name=time]:checked')!.value as Settings['time'];
  Object.assign(sim.env, {time, weather: weather.value, lights: lights.checked});
  if (time === 'manual') sim.env.hour = Number(hour.value);
  sim.quiet = quiet.checked;
  Object.assign(settings, {time, hour: sim.env.hour, weather: sim.env.weather, lights: lights.checked, quiet: quiet.checked});
  syncRoom();
}
// Input applies live (the Hour slider while dragging); change marks the end of an edit and saves.
roomDialog.addEventListener('input', applyRoom);
roomDialog.addEventListener('change', () => { applyRoom(); persist(); });
$('#room-open').addEventListener('click', () => { syncRoom(); roomDialog.showModal(); });
$('#room-close').addEventListener('click', () => roomDialog.close());
const mute = $<HTMLButtonElement>('#mute');
function showMute() {
  mute.innerHTML = settings.muted ? `${icon('volume-x')}<span>Unmute</span>` : `${icon('volume-2')}<span>Mute</span>`;
  mute.setAttribute('aria-pressed', String(settings.muted));
}
mute.addEventListener('click', () => { settings.muted = !settings.muted; audio.setMuted(settings.muted); showMute(); persist(); });
showMute(); syncRoom();

// --- Motion viewer: the café holds still underneath ---
let viewer: ReturnType<typeof openViewer> | undefined;
$('#viewer-open').addEventListener('click', () => {
  // The modal viewer leaves selection, follow and camera untouched; only pause needs restoring.
  const wasPaused = paused;
  setPaused(true); stage.setActive(false);
  viewer = openViewer(app, () => {
    viewer = undefined;
    setPaused(wasPaused); stage.setActive(true);
  });
});

renderRoster();
select(selected);
// Test/benchmark hook.
Object.assign(window, {neko: {sim, stage, audio, get viewer() { return viewer; }, save: persist, state: () => ({paused, following, selected, speed, editing: !!editing}), defaultLayout: DEFAULT_LAYOUT}});
