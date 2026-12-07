import { useRoute } from './lib/router';
import { ConfigBanner, Header, useHealth } from './components/Header';
import { Home } from './pages/Home';
import { CaseReport } from './pages/CaseReport';
import { Compare } from './pages/Compare';
import { Premortem } from './pages/Premortem';
import { DnaLibrary } from './pages/DnaLibrary';
import { Method } from './pages/Method';

export default function App() {
  const route = useRoute();
  const health = useHealth();
  const canAnalyse = health !== 'error' && health !== null && health.configured;

  return (
    <div className="min-h-screen flex flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-crimson focus:px-3 focus:py-2">Skip to content</a>
      <Header route={route} health={health} />
      <ConfigBanner health={health} />
      <main id="main" className="flex-1">
        {route.name === 'home' && <Home canAnalyse={canAnalyse} />}
        {route.name === 'case' && <CaseReport key={route.id} id={route.id} />}
        {route.name === 'compare' && <Compare key={`${route.a}-${route.b}`} initialA={route.a} initialB={route.b} canAnalyse={canAnalyse} />}
        {route.name === 'premortem' && <Premortem key={route.id ?? 'new'} id={route.id} canAnalyse={canAnalyse} />}
        {route.name === 'dna' && <DnaLibrary pattern={route.pattern} />}
        {route.name === 'method' && <Method />}
      </main>
      <footer className="border-t border-line mt-16 no-print">
        <div className="mx-auto max-w-7xl px-4 md:px-8 py-8 flex flex-col md:flex-row gap-3 justify-between text-xs text-ash">
          <span><span className="font-bold tracking-[0.2em] text-bone">PRODUCT·AUTOPSY</span> — every failed product has a story.</span>
          <span>AI analysis can be wrong. Facts are machine-checked against cited sources; always verify before relying on them. <a href="#/method" className="text-bone underline">Methodology</a></span>
        </div>
      </footer>
    </div>
  );
}
