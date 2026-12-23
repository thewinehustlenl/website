// The sommelier: three questions, then up to three wines that can be bought now. No data leaves the browser.
import { wines } from '/sommelier-wines.js';

export const QUESTIONS = [
  { key: 'meal', ask: 'What are you eating?', answers: [['meat', 'Red meat or a stew'], ['poultry', 'Chicken or pork'], ['fish', 'Fish or seafood'], ['veg', 'Salad, rice or vegetables'], ['tapas', 'Ham, cheese or tapas'], ['dessert', 'Dessert'], ['glass', 'Nothing, just a glass']] },
  { key: 'style', ask: 'What do you feel like?', answers: [['fresh', 'Fresh and light'], ['bold', 'Full and bold'], ['nutty', 'Dry and nutty, like sherry'], ['sweet', 'Something sweet'], ['', 'You choose']] },
  { key: 'extra', ask: 'What catches your eye?', answers: [['easy', 'A good bottle under €18'], ['special', 'A bottle for a special night'], ['rare', 'A grape or style few people know'], ['aged', 'Years in the cellar'], ['', 'Surprise me']] },
];
const EASY = 1800; // cents
const fits = {
  meal: (w, v) => w.meals.includes(v),
  style: (w, v) => w.styles.includes(v),
  extra: (w, v) => v === 'easy' ? w.price < EASY : w.extras.includes(v),
};
const WEIGHT = { meal: 4, style: 3, extra: 2 };

// Best matches first, preferring a different winery when two wines fit equally well.
// Equal wines take turns: answers.luck is picked once per conversation, so the same answers do not always give the same three.
const turn = (i, luck) => { const x = Math.sin((i + 1) * 12.9898 + luck * 78.233) * 43758.5453; return x - Math.floor(x); };
export function suggest(answers, list = wines, n = 3) {
  const asked = Object.keys(WEIGHT).filter(k => answers[k]);
  const left = list.map((w, i) => ({ ...w, luck: turn(i, answers.luck || 0) * .4, score: asked.reduce((s, k) => s + (fits[k](w, answers[k]) ? WEIGHT[k] : 0), 0) }));
  const full = asked.reduce((s, k) => s + WEIGHT[k], 0), chosen = [];
  while (chosen.length < n && left.length) {
    const value = w => w.score + w.luck - (chosen.some(c => c.maker === w.maker) ? .5 : 0);
    const best = left.reduce((a, b) => value(b) > value(a) ? b : a);
    chosen.push(best); left.splice(left.indexOf(best), 1);
  }
  // a wine that misses the food or the taste is only shown when nothing does better
  const top = chosen[0]?.score ?? 0;
  return { exact: top === full, wines: chosen.filter(w => w.score >= top - WEIGHT.extra) };
}

export function start(box, { sync, saved, keep, canBuy }) {
  let answers = saved || {}, step = saved ? QUESTIONS.length : 0;
  const button = (cls, words, run) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = words; b.onclick = run; return b; };
  const go = (next, focus = true) => { step = next; show(focus); };
  function show(focus) {
    const part = document.createElement('div'), title = document.createElement('h3'), foot = document.createElement('div');
    part.className = 'part'; title.tabIndex = -1; foot.className = 'foot2';
    if (step < QUESTIONS.length) {
      const { key, ask, answers: list } = QUESTIONS[step], count = document.createElement('p'), choices = document.createElement('div');
      count.className = 'count'; count.textContent = `Question ${step + 1} of ${QUESTIONS.length}`; title.textContent = ask; choices.className = 'choices';
      choices.append(...list.map(([value, words]) => button('pick', words, () => { answers = { luck: Math.random(), ...answers, [key]: value }; if (step === QUESTIONS.length - 1) keep(answers); go(step + 1); })));
      part.append(count, title, choices);
      if (step) foot.append(button('plain', 'Back', () => go(step - 1)));
    } else {
      const { exact, wines: found } = suggest(answers, wines.filter(w => canBuy(w.id))), ul = document.createElement('ul');
      title.textContent = exact ? (found.length > 1 ? 'I would open one of these' : 'I would open this one') : 'Nothing fits all of that, but these come close';
      ul.className = 'advice'; ul.innerHTML = found.map(w => w.html).join(''); // made by build.mjs from our own data
      part.append(title, ul);
      foot.append(button('plain', 'Start again', () => { answers = {}; keep(null); go(0); }), button('plain', 'Back', () => go(step - 1)));
    }
    part.append(foot); box.replaceChildren(part); box.scrollTop = 0; sync();
    if (focus) title.focus({ preventScroll: true });
  }
  show(true);
}
