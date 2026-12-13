// All typing material. Sentences are original; quotes are short lines from public-domain or historical authors.

export const COMMON = (
  'the be to of and in that have it for not on with he as you do at this but his by from they we say her she or ' +
  'an will my one all would there their what so up out if about who get which go me when make can like time no just ' +
  'him know take people into year your good some could them see other than then now look only come its over think ' +
  'also back after use two how our work first well way even new want because any these give day most us great ' +
  'small still large place world right hand old long life where while last might found house point never under ' +
  'again home before turn move live left night city light dark fast slow quick quiet sound field fire water river ' +
  'stone steel storm power ready silent shadow street signal danger escape rescue horde ninja zombie target strike ' +
  'blade bullet survive grave hollow crawl moan hunter alley rooftop bunker shelter radio engine'
).split(' ');

export const SENTENCES = [
  'the quiet streets hide what the night forgot.',
  'keep your eyes on the word, not on the keys.',
  'every clean shot buys you one more second.',
  'the radio went silent just after midnight.',
  'they move slowly, but they never stop walking.',
  'a calm mind types faster than a racing heart.',
  'the bridge is down, so we hold the rooftop.',
  'check the corners before you cross the street.',
  'speed comes later; accuracy keeps you alive.',
  'the generator coughed, flickered and died.',
  'fog rolled in from the river at dusk.',
  'we packed water, bandages and a spare battery.',
  'do not run when you can walk in silence.',
  'the last train left the station hours ago.',
  'hold the line until the sun comes up.',
  'steady hands and a steady rhythm win the night.',
  'a single typo can jam the whole weapon.',
  'the city lights went out one block at a time.',
  'nothing that died here stays buried for long.',
  'listen for the footsteps behind the wall.',
  'the safe house is three streets to the north.',
  'trust your fingers and keep breathing slowly.',
  'they found the map inside an old leather bag.',
  'rain hammered the roof of the empty garage.',
  'the brute is slow, but every hit counts double.',
  'practice a little every day and the speed will follow.',
  'the signal flare painted the clouds bright red.',
  'look ahead to the next word while you type this one.',
  'the door was locked from the inside.',
  'we will rebuild when the long night is over.',
];

export const NUMBER_SENTENCES = [
  'the convoy leaves at 6:45, so be ready by 6:30.',
  'we counted 12 walkers near gate 3.',
  'the battery is at 18% and falling fast.',
  'radio channel 7 has been quiet for 48 hours.',
  'the shelter holds 250 people and 3 trucks.',
  'only 2 of the 9 streetlights still work.',
  'reach checkpoint 4 within 15 minutes.',
  'the water lasts 5 more days for 20 people.',
];

export const QUOTES = [
  ['Well done is better than well said.', 'Benjamin Franklin'],
  ['Energy and persistence conquer all things.', 'Benjamin Franklin'],
  ['Do what you can, with what you have, where you are.', 'Theodore Roosevelt'],
  ['Knowing is not enough; we must apply. Willing is not enough; we must do.', 'Goethe'],
  ['The journey of a thousand miles begins with one step.', 'Lao Tzu'],
  ['Practice is the best of all instructors.', 'Publilius Syrus'],
  ['Nothing is particularly hard if you divide it into small jobs.', 'Henry Ford'],
  ['Great things are done by a series of small things brought together.', 'Vincent van Gogh'],
  ['To be prepared is half the victory.', 'Miguel de Cervantes'],
  ['Act as if what you do makes a difference. It does.', 'William James'],
  ['He who has a why to live can bear almost any how.', 'Friedrich Nietzsche'],
  ['Patience is bitter, but its fruit is sweet.', 'Jean-Jacques Rousseau'],
  ['The only way to have a friend is to be one.', 'Ralph Waldo Emerson'],
  ['It is not the mountain we conquer, but ourselves.', 'Edmund Hillary'],
  ['Fortune favors the bold.', 'Virgil'],
  ['Simplicity is the ultimate sophistication.', 'Leonardo da Vinci'],
  ['In the middle of difficulty lies opportunity.', 'Albert Einstein'],
  ['Little by little, one travels far.', 'Spanish proverb'],
  ['Small deeds done are better than great deeds planned.', 'Peter Marshall'],
  ['Courage is resistance to fear, mastery of fear, not absence of fear.', 'Mark Twain'],
];

export const CODE_TOKENS = [
  '{}', '();', '=>', '[0]', 'i++', '&&', '||', '<div>', 'x = y;', 'if (ok)', '$var', 'a != b', '#id', '@media',
  'const', 'let x', 'return', 'async', 'await', 'for (;;)', '[]', '!==', '===', '</p>', 'a + b', 'n * 2', "'hi'",
  '{ a: 1 }', 'x ? y : z', '10 % 3', 'arr[i]', 'fn()', '!ok', '~/dir', 'x ** 2', 'a | b', '_id', '?q=1', '<=', '>=',
  'null', 'true', 'false', 'map()', '.then()', 'try {', '} catch', 'npm i', 'git push', 'import', 'export',
];

export const CODE_LINES = [
  'const total = items.reduce((a, b) => a + b, 0);',
  'if (lives <= 0) return gameOver();',
  'for (let i = 0; i < 10; i++) shoot(i);',
  'app.get("/api/health", (req, res) => res.json({ ok: true }));',
  'const [score, setScore] = useState(0);',
  'zombies = zombies.filter((z) => !z.dead);',
  'export default function App() { return <Game />; }',
  'await fetch(`/api/runs?limit=${n}`);',
];
