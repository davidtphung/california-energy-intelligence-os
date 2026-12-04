import type React from 'react'
import { AppProvider, useApp } from './context/AppContext'
import { ViewCounterProvider } from './context/ViewCounterContext'
import { AppShell } from './components/layout/AppShell'
import { GridMapApp } from './components/grid/GridMapApp'
import { EiaHistoryPanel } from './components/live/EiaHistoryPanel'
import { StatesLivePanel } from './components/live/StatesLivePanel'
import { StateDetailPanel } from './components/panels/StateDetailPanel'
import { EmptiedCatalog } from './components/panels/EmptiedCatalog'
import { AboutPanel } from './components/panels/AboutPanel'
import { ThesisLibraryPanel } from './components/panels/ThesisLibraryPanel'

function ViewRouter() {
  const { view } = useApp()

  // key forces clean enter animation on route change
  let panel: React.ReactNode
  switch (view) {
    case 'map':
    case 'overview':
      panel = <GridMapApp />
      break
    case 'demand':
      panel = <EiaHistoryPanel kind="demand" />
      break
    case 'balance':
      panel = <EiaHistoryPanel kind="balance" />
      break
    case 'portfolios':
      panel = <EmptiedCatalog view="portfolios" />
      break
    case 'states':
      panel = <StatesLivePanel />
      break
    case 'state-detail':
      panel = <StateDetailPanel />
      break
    case 'fossil':
    case 'gas':
      panel = <EmptiedCatalog view="fossil" />
      break
    case 'policy':
      panel = <EmptiedCatalog view="policy" />
      break
    case 'consistency':
      panel = <EmptiedCatalog view="consistency" />
      break
    case 'scenarios':
      panel = <EmptiedCatalog view="scenarios" />
      break
    case 'research':
    case 'thesis':
      panel = <ThesisLibraryPanel />
      break
    case 'data-engineering':
      panel = <EmptiedCatalog view="data-engineering" />
      break
    case 'developer':
      panel = <EmptiedCatalog view="developer" />
      break
    case 'about':
      panel = <AboutPanel />
      break
    default:
      panel = <GridMapApp />
  }
  return (
    <div key={view} className="view-enter fadein">
      {panel}
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <ViewCounterProvider>
        <AppShell>
          <ViewRouter />
        </AppShell>
      </ViewCounterProvider>
    </AppProvider>
  )
}
