import { Navigate, Route, Routes } from 'react-router-dom';
import Stage from './components/Stage.jsx';
import MenuPage from './pages/MenuPage.jsx';
import SetupPage from './pages/SetupPage.jsx';
import GamePage from './pages/GamePage.jsx';
import LoadoutPage from './pages/LoadoutPage.jsx';
import StatsPage from './pages/StatsPage.jsx';
import LeaderboardPage from './pages/LeaderboardPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import HowToPlayPage from './pages/HowToPlayPage.jsx';
import RacePage from './pages/RacePage.jsx';
import OnlinePage from './pages/OnlinePage.jsx';
import SignInPage from './pages/SignInPage.jsx';
import WelcomePage from './pages/WelcomePage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import PrivacyPage from './pages/PrivacyPage.jsx';
import { ChallengePopup } from './components/Live.jsx';
import PhoneNotice from './components/PhoneNotice.jsx';

export default function App() {
  return (
    <>
    <PhoneNotice />
    <Stage>
      <Routes>
        <Route path="/" element={<MenuPage />} />
        <Route path="/setup" element={<SetupPage />} />
        <Route path="/play" element={<GamePage />} />
        <Route path="/race" element={<RacePage />} />
        <Route path="/race/:code" element={<RacePage />} />
        <Route path="/online" element={<OnlinePage />} />
        <Route path="/loadout" element={<LoadoutPage />} />
        <Route path="/stats" element={<StatsPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/how-to-play" element={<HowToPlayPage />} />
        <Route path="/signin" element={<SignInPage />} />
        <Route path="/welcome" element={<WelcomePage />} />
        <Route path="/account" element={<WelcomePage edit />} />
        <Route path="/p/:name" element={<ProfilePage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ChallengePopup />
    </Stage>
    </>
  );
}
