import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { TABS } from '@/features/tabs/types/dashboard';
import type { TabKey } from '@/features/dashboard/types/dashboard';

export function Tabs() {
  const { state, dispatch } = useDashboard();

  return (
    <nav id="tabs" role="tablist">
      {TABS.map(([key, label]: [TabKey, string]) => (
        <button
          key={key}
          role="tab"
          aria-selected={state.tabActivo === key}
          data-tab={key}
          onClick={() => dispatch({ type: 'SET_TAB', tab: key })}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}
