import PageHead from '../components/PageHead.jsx';

const STEPS = [
  <>Choose <b>what to type</b> on the setup screen: single words, full sentences, quotes or code.</>,
  <><b>Type the first letter</b> of any zombie's text to lock on. Every correct key fires a shot; finish the text to kill it.</>,
  <><b>A typo jams your weapon</b> for a moment and breaks your combo. Clean typing beats fast, sloppy typing.</>,
  <><b>Brutes</b> carry a whole sentence. Spaces count, so keep a steady rhythm and read one word ahead.</>,
  <>Each <b>level has a target speed</b>: 28 levels, 3 WPM apart, from 20 to 101 WPM. Code targets are 70% of that. Zombies arrive exactly as fast as someone typing at that speed can clear them.</>,
  <>Every mode has <b>its own level path</b>. Characters and weapons unlock with your best level in any mode.</>,
  <><b>Race a friend</b> from the menu: share the invite link, and up to 4 players race the same zombies live.</>,
  <><b>Clear a level</b> by reaching its target WPM with 95%+ accuracy, in a timed run that you survive, or 60+ seconds of Endless.</>,
  <><b>Hordes:</b> every level sends a group of zombies at once, first at 15 seconds and then every 25 seconds. 3 zombies at level 1, up to 6 from level 22. Choose your order wisely.</>,
  <>Want more pressure? Pick <b>Normal, Fast or Insane</b> zombie speed, or switch on <b>Speed up every 20s</b> on the setup screen.</>,
  <>The game <b>learns your weak keys</b> and uses them more often, until they improve.</>,
  <>Keys: <kbd>Tab</kbd> drops your target, <kbd>Esc</kbd> pauses.</>,
];

export default function HowToPlayPage() {
  return (
    <div className="page">
      <PageHead title="How to play" />
      <ol className="howto" style={{ marginTop: 40, marginLeft: 120 }}>
        {STEPS.map((s, i) => (
          <li key={i}><span className="n">{String(i + 1).padStart(2, '0')}</span><span>{s}</span></li>
        ))}
      </ol>
      <div className="howto-foot"><a href="/privacy" className="link">Privacy policy</a></div>
    </div>
  );
}
