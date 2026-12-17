import PageHead from '../components/PageHead.jsx';

const UPDATED = '17 December 2026';
const CONTACT = 'https://github.com/Krishna-para/dead-keys/issues';

/** The privacy policy (linked from Google's sign-in screen, the sign-in page and Settings). */
export default function PrivacyPage() {
  return (
    <div className="page">
      <PageHead title="Privacy" right={`UPDATED ${UPDATED.toUpperCase()}`} />
      <div className="privacy">
        <p className="lead">
          Dead Keys is a free typing game made by one developer as a portfolio project. It has no ads and doesn't sell or share your data.
          This page explains what the game stores and why.
        </p>

        <h2>If you play as a guest</h2>
        <p>
          Your browser makes a random ID for you. The game stores that ID with your runs (speed, accuracy, level, score) and typing stats per key,
          so it can save your progress and find your weak keys. Settings are kept in your browser only.
        </p>

        <h2>If you sign in with Google</h2>
        <p>Google tells the game who you are. The game keeps:</p>
        <ul>
          <li>your Google account ID, so it knows it's you next time;</li>
          <li>your email address, which <b>only you</b> can see (in Settings). It is never shown to other players;</li>
          <li>the address of your Google profile photo, which is shown to others <b>only if you choose it</b> as your picture;</li>
          <li>the callsign, ninja colour and picture you pick, and any photo you upload;</li>
          <li>your runs, race results and badges.</li>
        </ul>
        <p>The game asks Google only for your basic profile (name, email, photo). It can't see your Gmail, Drive or anything else in your Google account.</p>

        <h2>What other players see</h2>
        <p>
          Your callsign, your picture, your game stats and badges (on your profile page and the leaderboard), and, while you're online,
          what you're doing in the game. You can hide from the online list in Settings.
        </p>

        <h2>Cookies</h2>
        <p>
          Signing in sets one cookie that keeps you signed in. It can't be read by page scripts and isn't used for tracking or ads.
          There are no analytics or advertising cookies.
        </p>

        <h2>Where it's stored</h2>
        <p>
          The game runs on Railway and stores its data in a Postgres database hosted by Neon. Your data is used only to run the game.
        </p>

        <h2>Deleting your data</h2>
        <p>
          Signed in, go to <b>Settings → Edit profile → Delete my account</b>. This deletes your account, runs, pictures, badges and race results
          straight away. You can also remove the game's access in your Google account under <i>Security → Third-party connections</i>.
          As a guest, <b>Stats → Reset data</b> deletes your runs.
        </p>

        <h2>Questions</h2>
        <p>
          Open an issue at <a href={CONTACT} target="_blank" rel="noreferrer" className="link">github.com/Krishna-para/dead-keys</a>.
        </p>
      </div>
    </div>
  );
}
