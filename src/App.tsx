import SolarScene from './components/SolarScene';
import SideMenu from './components/SideMenu';
import InfoPanel from './components/InfoPanel';

export default function App() {
  return (
    <div className="app">
      <SolarScene />
      <SideMenu />
      <InfoPanel />
    </div>
  );
}
