// All typing material. Sentences are original; quotes are short lines from public-domain or historical authors.
// Words are listed once; duplicates and anything that is not plain a-z are dropped automatically.

const words = (s) => [...new Set(s.trim().split(/\s+/).map((w) => w.toLowerCase()).filter((w) => /^[a-z]+$/.test(w)))];

export const COMMON = words(`
the be to of and in that have it for not on with he as you do at this but his by from they we say her she or an
will my one all would there their what so up out if about who get which go me when make can like time no just him
know take people into year your good some could them see other than then now look only come its over think also
back after use two how our work first well way even new want because any these give day most us great small still
large place world right hand old long life where while last might found house point never under again home before
turn move live left night city light dark fast slow quick quiet sound field fire water river stone steel storm power
ready silent shadow street signal danger escape rescue horde ninja zombie target strike blade bullet survive grave
hollow crawl moan hunter alley rooftop bunker shelter radio engine

air all also area army art ask away baby bad bag ball band bank bar base bear beat bed bell belt best bird bit
black blood blow blue board boat body bone book born boss both box boy bread break bring brown build burn bus busy
buy call calm camp card care carry case cash cat catch cause cell chain chair change cheap check child chip choice
city claim class clean clear climb clock close cloth cloud club coal coast coat code cold color cook cool copy corn
cost count cover crew crop cross crowd cry cup cut dance date dead deal dear deep deer desk die dig dinner dirt dish
dog door down draw dream dress drink drive drop drum dry dust duty each ear early earn earth east easy eat edge egg
else end enemy enjoy enter equal even event ever every exact exit eye face fact fail fair fall farm fat father fear
feel feet fight fill film final find fine finger finish fish fit five flag flat floor flow fly fold food foot force
forest forget form fort four free fresh friend front fruit full fun game garden gas gate gather gift girl glad glass
goal gold gone grab grass gray green ground group grow guard guess guide gun hair half hall hard harm hat head hear
heart heat heavy hello help here hide high hill hold hole hope horse host hot hour huge human hurry hurt ice idea
inch iron island item job join joke jump keep key kick kill kind king kiss knee knife lake land lane late laugh law
lay lead leaf lean learn least leave leg less let level lie lift line lion list little load lock lone loose lord lose
lost loud love low luck lunch mad main major man many map mark mass master match matter meal mean meat meet melt
metal method middle mile milk mind mine minute miss mix model moment money month moon more morning mother motor
mount mouse mouth much music must name narrow nation near neck need nest net next nice nine noise none north nose
note nothing notice number object ocean odd off offer office often oil open order own page pain paint pair pale
paper park part party pass past path pay peace pen pick piece pile pilot pipe plan plane plant plate play please
plenty pocket poem pole pool poor port post pound pour press price print prize proof proud pull pump push put quiet
race rain raise range rare rate raw reach read real rest rich ride ring rise risk road rock role roll roof room root
rope rose round row rule run rush safe sail salt same sand save scale scene school sea seat second seed seem sell
send sense serve set seven shade shake shape share sharp sheet shell shift shine ship shirt shoe shoot shop shore
short shot show shut sick side sight sign silk silver simple since sing sink sister sit six size skill skin sky
sleep slide slip smell smile smoke snake snow soft soil soldier solid son song soon sort soul south space spare
speak speed spell spend spin spot spread spring square stage stair stand star start state stay steam step stick
stock stop store story straw strong study style such sugar suit summer sun supply sure swim table tail talk tall
taste teach team tear tell ten term test thick thin thing third three throw tie tiger tight tiny tire title today
together tone tool tooth top total touch tough tower town track trade train trap tree trip truck true trust truth
try tube type uncle unit until upon upper usual valley value very view visit voice vote wait wake walk wall war warm
wash watch wave weak wear week weight west wet wheel when whole wide wife wild win wind window wing winter wire wise
wish wolf wonder wood word worry worth write wrong yard yellow yes yet young zone

ability absence academy account action active actual address advance adventure advice against airport alarm
ancient animal another answer anxious anyone anything apart appear arrive article attack attempt autumn average
balance battery battle beautiful become bedroom behind believe belong beneath between beyond bicycle blanket
bottle bottom boundary brother brought business cabinet camera candle capital captain careful carpet castle ceiling
center century certain chamber chance chapter charge chicken children circle citizen climate clothes coffee collect
college comfort command common company compare complete computer concert connect consider contain control corner
correct cottage country courage cousin create creature crystal culture curtain custom damage daughter decide defeat
defend degree deliver depend describe desert design destroy detail develop diamond different dinner direct discover
distance divide doctor dollar double dragon drawer driver during eastern economy edition effect eight either
electric element elephant energy engine english enough entire escape evening example excited exercise expect
explain explore extra factory family famous farmer feather federal feeling fifteen figure finally flight flower
follow foreign forward fortune forty freedom further future gallery garage general gentle giant glance global
golden govern grandma gravity greatest guitar habit handle happen harbor harvest health healthy hearing heaven
helmet history holiday honest horizon hospital hotel hundred hungry husband imagine improve include increase
indoor inside instance instead interest invite jacket journey justice kitchen knowledge ladder language lantern
largest laughter leader leather lesson letter library license lightning limited liquid listen machine magazine
magnet manager market marriage meaning measure medicine memory message middle midnight million minute mirror
mission mistake mixture modern monster morning mountain movement musical mystery natural nature needle neighbor
nervous network nothing notebook nuclear number obvious officer opinion orange orchard outside package painting
palace parent partner passage patient pattern payment peaceful pencil penalty perfect perhaps person picture
planet plastic player pleasure pocket police popular position possible potato powerful practice prepare present
pretty primary printer prison private problem process produce product program promise protect provide public
purple pyramid quarter question quickly rabbit railway rainbow rapidly reality reason receive recent record
recover reflect region release remain remember remove repair repeat replace report request require rescue respect
result return reverse rhythm ribbon robber rocket routine running saddle sandwich satisfy scatter schedule science
scratch screen season secret section select senior separate serious service session settle several shadow shelter
shoulder signal silence similar simply sister skeleton soldier someone something sometimes special spider spirit
station statue stomach strange stranger stream strength stretch student subject success sudden suggest summer
support suppose surface surprise survive sweater symbol system teacher temple terrible thousand through thunder
ticket tonight tornado tourist towards traffic transport travel treasure triangle trouble tunnel twelve uniform
universe unknown unusual upstairs useful vacation vehicle version victory village violin visitor volcano wagon
waiting walking warning weather wedding weekend welcome western whatever whisper whistle without witness wonderful
wooden workshop worried writer yellow yesterday

absolute abstract accident accurate achieve acoustic activity actually addition adjacent admiral advanced
alphabet although ambition analysis announce anything apparent approach argument aircraft alliance ancestor
animated antidote anywhere aquarium architect arrangement assemble assistant athletic atmosphere attention
audience authentic available awkward backpack backward bacteria baseball beginning birthday blizzard boundary
brightly broadcast brilliant building calendar campaign carefully cardboard category ceremony champion character
chemical chocolate civilian classroom collapse colorful commander community complain complete computer condition
confident conflict constant continue contract creature criminal critical cucumber currency customer darkness
daylight decision december decorate defender delicate delivery democracy designer detective diagonal dinosaur
direction disaster discount discover distance distinct district dramatic dynamite earthquake education effective
elevator emergency employee encounter endurance engineer envelope equipment estimate everyone everything evidence
exchange exercise exhibit expedition expensive explosion external fantastic favorite february festival fireplace
flashlight fortress fragment frequency friendly frontier furniture generator gentleman geography gigantic graceful
graphics greenhouse guardian halloween handsome headline highway historic homework hospital household humanity
identity important incident increase incredible industry infinite innocent instrument interest internet interview
invisible jellyfish keyboard landscape language lavender lifetime lighthouse limestone listening literature location
magnetic mainland marathon material maximum mechanic medieval midnight military minimum ministry mosquito motivate
mountain multiply mushroom national navigate necklace negative neighbor nightmare notebook november obstacle occasion
operation opposite optimist ordinary organize original outbreak overcome pancake paradise parallel particle
passenger password peaceful peppermint permanent personal pineapple platform pleasant political portrait positive
potential precious pressure princess priority probably progress property protocol province purchase quantity
question railroad reaction recovery regional relative remember research resident resource response restaurant
retirement revision romantic sandstone satellite scientist scorpion sculpture security sentence sequence shoulder
skeleton snowflake software somebody southern spacecraft specific spectrum splendid sprinkle squirrel standard
stopwatch strategy strawberry strength structure sunflower sunshine supermarket surprise surrender survival
suspicion sweetheart swimming telephone telescope temperature terminal thankful thousand thrilling tomorrow
tradition triangle tropical umbrella underground universal vacation valuable vanilla variable vegetable velocity
victorious violence volunteer warehouse waterfall wavelength whatever wilderness wireless wonderland workplace
yourself
`);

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
  'the hospital lights blinked twice and went dark.',
  'someone left a lantern burning in the church tower.',
  'the old bus still runs if you push it downhill.',
  'we traded two cans of beans for a box of matches.',
  'the wind carried the smell of smoke across the field.',
  'stay low and move along the fence line.',
  'the gate creaked open, but nobody came through.',
  'her boots were muddy from the long walk south.',
  'the market square was empty except for the crows.',
  'he marked every safe street on the back of a receipt.',
  'the ferry will cross the river when the tide turns.',
  'nobody sleeps well on the night before a supply run.',
  'a broken window is an open invitation.',
  'the dog barked once and then went very still.',
  'we boarded up the lower floors and moved upstairs.',
  'the moon gave just enough light to read the signs.',
  'keep the engine running; we may need to leave fast.',
  'the library had books, blankets and a working stove.',
  'they heard the horde long before they saw it.',
  'a good plan is simple enough to remember in the dark.',
  'the farmhouse had a deep well and a strong cellar door.',
  'the snow muffled every sound in the valley.',
  'we counted the shots and saved the rest.',
  'the old map showed a tunnel under the railway.',
  'the pharmacy shelves had been cleared weeks ago.',
  'her radio crackled with a voice from far away.',
  'he tied the rope twice and tested it with his weight.',
  'the walls were thick enough to stop the noise.',
  'we split into two groups and met at the bridge.',
  'every morning we checked the fences and the traps.',
  'the stairwell smelled of dust and old paint.',
  'they painted a white cross on every safe door.',
  'the harbor was full of boats that would never sail again.',
  'stay together, stay quiet and stay alive.',
  'a cold wind pushed the clouds over the hills.',
  'the kitchen still had salt, sugar and a sack of rice.',
  'we heard a car horn somewhere across the city.',
  'the tower gave a clear view of the whole district.',
  'she wrote the names of the missing on the wall.',
  'nothing moved on the highway for a whole day.',
  'he cleaned the blade and set it beside the door.',
  'the garden grew tomatoes, beans and a few potatoes.',
  'it takes patience to wait out a passing horde.',
  'the sky turned orange as the fires spread east.',
  'they left a note under the stone by the mailbox.',
  'the climb was steep, but the view was worth it.',
  'a whisper carries farther than you think at night.',
  'the bell in the square rang at noon and at midnight.',
  'we crossed the frozen lake one step at a time.',
  'the truck had half a tank and one flat tire.',
  'each new day began with coffee and a careful plan.',
  'the factory floor was quiet except for dripping water.',
  'he kept a spare key taped behind the mirror.',
  'there is always one more zombie than you expect.',
  'the forest path was narrow and covered in leaves.',
  'she counted the steps from the door to the stairs.',
  'the shelter doors open only from the inside.',
  'they rationed the candles and slept by the fire.',
  'a light rain fell on the empty parking lot.',
  'the soldier waved them through the last checkpoint.',
  'we learned to move without making a sound.',
  'the stadium was the safest place for miles.',
  'old habits kept them alive when nothing else did.',
  'the walls of the school were covered in maps.',
  'we searched every room and found only dust.',
  'the river was high, so we waited for morning.',
  'a strong team is built one shared meal at a time.',
  'the night watch changed every three hours.',
  'he fixed the radio with tape and a paper clip.',
  'the roads out of town were blocked by abandoned cars.',
  'the crowd at the gate grew larger every hour.',
  'type the whole word before you look at the next one.',
  'slow is smooth, and smooth becomes fast.',
  'relax your shoulders and let your fingers do the work.',
  'rest your fingers on the home row between words.',
  'the best typists rarely look at the keyboard.',
  'a short break can fix a long run of mistakes.',
  'the brave are not fearless; they act anyway.',
  'the bakery still smelled faintly of fresh bread.',
  'we marked the trail with strips of red cloth.',
  'every bridge in the county was watched at night.',
  'the dust storm hid the road for an hour.',
  'she kept her notebook dry inside a plastic bag.',
  'the cellar door was heavy, but the lock held.',
  'the walls shook as the brute pushed against them.',
  'his watch had stopped, so he followed the sun.',
  'the lighthouse beam swept slowly over the water.',
  'quiet feet and patient hands make the best scouts.',
  'the hills were green again by the end of spring.',
  'nobody spoke as the horde passed beneath the bridge.',
  'the evening sky was clear and full of stars.',
  'the van rolled to a stop just short of the gate.',
  'they built a garden on the roof of the hotel.',
  'a careful scout always knows two ways out.',
  'the dead do not tire, so we must not either.',
  'he carried the injured stranger all the way home.',
  'the old radio tower still blinked a single red light.',
  'we found fresh tracks in the mud by the creek.',
  'the city council met in the basement of the museum.',
  'she taught the children to read by candlelight.',
  'the long road north was quiet and full of ghosts.',
  'they sharpened every tool they could find.',
  'the morning fog lifted just as the scouts returned.',
  'one clear voice on the radio gave them all hope.',
  'we heard them scratching at the gate all night.',
  'the bus station clock had stopped at a quarter past nine.',
  'he wrapped the map in oilcloth to keep it safe.',
  'the town was empty, but the lights were still on.',
  'they kept a fire burning so the others could find them.',
  'nobody goes out after dark without a partner.',
  'the train tracks led straight to the old mine.',
  'her compass pointed the way through the thick fog.',
  'the bunker had food, water and a hand crank radio.',
  'we sang quietly to keep our spirits up.',
  'a new day, a new list of chores and a little hope.',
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
  'the bridge is 340 meters long and 2 lanes wide.',
  'we have 64 cans of food and 11 bottles of water.',
  'meet at the station on track 9 at 21:00.',
  'the horde was 3 miles away and moving at 2 mph.',
  'room 214 has blankets, 6 cots and a radio.',
  'the generator burns 4 liters of fuel every 8 hours.',
  'team 2 found 17 batteries in the hardware store.',
  'the tower is 120 feet tall and has 9 floors.',
  'set the frequency to 146.52 and wait for a reply.',
  'it took 35 minutes to walk the last 2 kilometers.',
  'the fence has 3 weak spots between posts 40 and 55.',
  'we spotted 8 runners and 1 brute near exit 12.',
  'only 1 in 5 cars on the highway still had fuel.',
  'the map is dated 2019, so expect 2 or 3 changes.',
  'the clinic opens at 7:00 and closes at 16:30.',
  'we have 90 seconds to clear the street.',
];

export const QUOTES = [
  ['Well done is better than well said.', 'Benjamin Franklin'],
  ['Energy and persistence conquer all things.', 'Benjamin Franklin'],
  ['Lost time is never found again.', 'Benjamin Franklin'],
  ['An investment in knowledge pays the best interest.', 'Benjamin Franklin'],
  ['Do what you can, with what you have, where you are.', 'Theodore Roosevelt'],
  ['Knowing is not enough; we must apply. Willing is not enough; we must do.', 'Goethe'],
  ['The journey of a thousand miles begins with one step.', 'Lao Tzu'],
  ['Nature does not hurry, yet everything is accomplished.', 'Lao Tzu'],
  ['Practice is the best of all instructors.', 'Publilius Syrus'],
  ['Nothing is particularly hard if you divide it into small jobs.', 'Henry Ford'],
  ['Great things are done by a series of small things brought together.', 'Vincent van Gogh'],
  ['To be prepared is half the victory.', 'Miguel de Cervantes'],
  ['Act as if what you do makes a difference. It does.', 'William James'],
  ['He who has a why to live can bear almost any how.', 'Friedrich Nietzsche'],
  ['Patience is bitter, but its fruit is sweet.', 'Jean-Jacques Rousseau'],
  ['The only way to have a friend is to be one.', 'Ralph Waldo Emerson'],
  ['What lies behind us and what lies before us are tiny matters compared to what lies within us.', 'Ralph Waldo Emerson'],
  ['It is not the mountain we conquer, but ourselves.', 'Edmund Hillary'],
  ['Fortune favors the bold.', 'Virgil'],
  ['They can conquer who believe they can.', 'Virgil'],
  ['Simplicity is the ultimate sophistication.', 'Leonardo da Vinci'],
  ['Learning never exhausts the mind.', 'Leonardo da Vinci'],
  ['In the middle of difficulty lies opportunity.', 'Albert Einstein'],
  ['Little by little, one travels far.', 'Spanish proverb'],
  ['Small deeds done are better than great deeds planned.', 'Peter Marshall'],
  ['Courage is resistance to fear, mastery of fear, not absence of fear.', 'Mark Twain'],
  ['The unexamined life is not worth living.', 'Socrates'],
  ['Know thyself.', 'Delphic maxim'],
  ['No man ever steps in the same river twice.', 'Heraclitus'],
  ['The only constant in life is change.', 'Heraclitus'],
  ['Well begun is half done.', 'Aristotle'],
  ['Quality is not an act, it is a habit.', 'Aristotle'],
  ['Waste no more time arguing what a good man should be. Be one.', 'Marcus Aurelius'],
  ['The happiness of your life depends upon the quality of your thoughts.', 'Marcus Aurelius'],
  ['Luck is what happens when preparation meets opportunity.', 'Seneca'],
  ['While we wait for life, life passes.', 'Seneca'],
  ['It does not matter how slowly you go as long as you do not stop.', 'Confucius'],
  ['Our greatest glory is not in never falling, but in rising every time we fall.', 'Confucius'],
  ['Brevity is the soul of wit.', 'William Shakespeare'],
  ['All the world is a stage.', 'William Shakespeare'],
  ['We know what we are, but know not what we may be.', 'William Shakespeare'],
  ['Hope is the thing with feathers that perches in the soul.', 'Emily Dickinson'],
  ['Be not afraid of growing slowly; be afraid only of standing still.', 'Chinese proverb'],
  ['Fall seven times, stand up eight.', 'Japanese proverb'],
  ['Vision without action is a daydream.', 'Japanese proverb'],
  ['Tell me and I forget. Teach me and I remember.', 'Chinese proverb'],
  ['A smooth sea never made a skilled sailor.', 'English proverb'],
  ['Where there is a will, there is a way.', 'English proverb'],
  ['The early bird catches the worm.', 'English proverb'],
  ['Actions speak louder than words.', 'English proverb'],
  ['Necessity is the mother of invention.', 'English proverb'],
  ['Rome was not built in a day.', 'English proverb'],
  ['Genius is one percent inspiration and ninety-nine percent perspiration.', 'Thomas Edison'],
  ['I have not failed. I have just found ten thousand ways that will not work.', 'Thomas Edison'],
  ['Imagination is more important than knowledge.', 'Albert Einstein'],
  ['Life is like riding a bicycle. To keep your balance you must keep moving.', 'Albert Einstein'],
  ['Nothing in life is to be feared, it is only to be understood.', 'Marie Curie'],
  ['Go confidently in the direction of your dreams.', 'Henry David Thoreau'],
  ['It is never too late to be what you might have been.', 'George Eliot'],
  ['I am not afraid of storms, for I am learning how to sail my ship.', 'Louisa May Alcott'],
  ['The best way out is always through.', 'Robert Frost'],
  ['In three words I can sum up everything I have learned about life: it goes on.', 'Robert Frost'],
  ['Turn your face to the sun and the shadows fall behind you.', 'Maori proverb'],
  ['He that can have patience can have what he will.', 'Benjamin Franklin'],
  ['The harder the conflict, the more glorious the triumph.', 'Thomas Paine'],
  ['Who dares wins.', 'British motto'],
  ['Slow and steady wins the race.', 'Aesop'],
  ['No act of kindness, no matter how small, is ever wasted.', 'Aesop'],
];

export const CODE_TOKENS = [
  '{}', '();', '=>', '[0]', 'i++', '&&', '||', '<div>', 'x = y;', 'if (ok)', '$var', 'a != b', '#id', '@media',
  'const', 'let x', 'return', 'async', 'await', 'for (;;)', '[]', '!==', '===', '</p>', 'a + b', 'n * 2', "'hi'",
  '{ a: 1 }', 'x ? y : z', '10 % 3', 'arr[i]', 'fn()', '!ok', '~/dir', 'x ** 2', 'a | b', '_id', '?q=1', '<=', '>=',
  'null', 'true', 'false', 'map()', '.then()', 'try {', '} catch', 'npm i', 'git push', 'import', 'export',
  'class', 'new Map()', 'this.x', 'super()', 'typeof x', 'void 0', 'i--', 'x += 1', 'y -= 2', 'n /= 4', 'a & b',
  'a ^ b', '~x', 'x << 1', 'x >> 2', '...args', 'obj?.key', 'a ?? b', '`${x}`', 'json', 'push(x)', 'pop()',
  'slice(1)', 'join(",")', 'split(" ")', 'len(s)', 'def f():', 'print(x)', 'self.x', 'elif x:', 'None', 'lambda',
  'SELECT *', 'FROM t', 'WHERE id', 'int main()', 'printf()', '#include', 'std::cout', 'nullptr', 'fn main()',
  'let mut', 'Vec<u8>', 'impl', 'match x', 'pub fn', '&str', 'usize', 'go func', 'chan int', ':=', 'err != nil',
  'ls -la', 'cd ..', 'rm -rf', 'mkdir', 'git add .', 'git log', 'echo $PATH', 'sudo', 'chmod +x', '#!/bin/sh',
  '<h1>', '</h1>', '<a href>', '<img />', 'div.box', 'color: red;', 'margin: 0;', 'display: flex;', 'z-index',
  'switch (x)', 'case 1:', 'break;', 'default:', 'while (true)', 'do {', 'yield', 'static', 'public', 'private',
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
  'const names = users.map((u) => u.name);',
  'if (!token) throw new Error("not signed in");',
  'const sum = (a, b) => a + b;',
  'let count = 0; while (count < 5) count++;',
  'const { x, y } = player.position;',
  'document.querySelector("#start").focus();',
  'window.addEventListener("keydown", onKey);',
  'setTimeout(() => setVisible(false), 900);',
  'const max = Math.max(...scores);',
  'localStorage.setItem("level", String(level));',
  'return res.status(404).json({ error: "not found" });',
  'const id = crypto.randomUUID();',
  'useEffect(() => { load(); }, []);',
  'items.sort((a, b) => b.score - a.score);',
  'const isEven = (n) => n % 2 === 0;',
  'console.log(`wpm: ${wpm.toFixed(1)}`);',
  'export const API = "/api/v1";',
  'import express from "express";',
  'const app = express(); app.use(express.json());',
  'try { save(run); } catch (err) { retry(); }',
  'if (key === "Escape") pause();',
  'const words = text.trim().split(/\\s+/);',
  'def greet(name): return f"hello {name}"',
  'for item in items: print(item)',
  'if score > best: best = score',
  'numbers = [n * 2 for n in range(10)]',
  'with open("data.txt") as f: lines = f.readlines()',
  'class Zombie: def __init__(self, hp): self.hp = hp',
  'import random; x = random.randint(1, 6)',
  'SELECT name, score FROM runs ORDER BY score DESC;',
  'INSERT INTO players (id, name) VALUES (?, ?);',
  'UPDATE players SET name = ? WHERE id = ?;',
  'DELETE FROM runs WHERE player_id = ?;',
  'CREATE INDEX idx_runs ON runs(mode, score);',
  'int main() { printf("hello\\n"); return 0; }',
  'for (int i = 0; i < n; i++) sum += a[i];',
  'std::vector<int> v = {1, 2, 3};',
  'fn main() { println!("hello"); }',
  'let mut total: u32 = 0;',
  'if err != nil { return err }',
  'func add(a int, b int) int { return a + b }',
  'git commit -m "fix repeating words"',
  'git checkout -b feature/levels',
  'npm install && npm run dev',
  'docker compose up --build',
  'curl -s http://localhost:4000/api/health',
  'body { margin: 0; font-family: sans-serif; }',
  '.btn:hover { background: #222; color: #fff; }',
  '<button type="submit" disabled>Save</button>',
  '<input id="name" maxlength="20" />',
  'const el = <h1 className="title">{title}</h1>;',
  'grid-template-columns: repeat(3, 1fr);',
];
