import type { ReactNode } from 'react';
import { Box, Film, Layers, Palette, Sparkles } from 'lucide-react';
import type { LeftTab } from '../types';
import { useStudio } from '../store/studioStore';
import { ObjectsPanel } from './panels/ObjectsPanel';
import { LayersPanel } from './panels/LayersPanel';
import { MaterialsPanel } from './panels/MaterialsPanel';
import { AnimationsPanel } from './panels/AnimationsPanel';
import { PresetsPanel } from './panels/PresetsPanel';

const TABS: { id: LeftTab; label: string; icon: ReactNode; title: string }[] = [
  { id: 'objects', label: 'Objetos', icon: <Box size={13} />, title: 'Logotipo, formas y dos caras' },
  { id: 'layers', label: 'Capas', icon: <Layers size={13} />, title: 'Árbol de capas y visibilidad' },
  { id: 'materials', label: 'Material', icon: <Palette size={13} />, title: 'Materiales y acabados' },
  { id: 'animations', label: 'Animación', icon: <Film size={13} />, title: 'Animaciones predefinidas y pistas' },
  { id: 'presets', label: 'Estilos', icon: <Sparkles size={13} />, title: 'Estilos, iluminación, fondo y cámara' },
];

export function LeftPanel() {
  const leftTab = useStudio((state) => state.leftTab);
  const setLeftTab = useStudio((state) => state.setLeftTab);

  return (
    <aside className="flex w-[268px] shrink-0 flex-col border-r border-line bg-panel">
      <div className="flex h-[34px] shrink-0 items-stretch border-b border-line px-1.5" role="tablist">
        {TABS.map((tab) => {
          const active = leftTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              title={tab.title}
              onClick={() => setLeftTab(tab.id)}
              className={`tab-btn flex-1 justify-center !px-1 ${active ? 'tab-btn-active' : ''}`}
            >
              <span className="shrink-0">{tab.icon}</span>
              <span className="truncate text-[9.5px]">{tab.label}</span>
            </button>
          );
        })}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin">
        {leftTab === 'objects' && <ObjectsPanel />}
        {leftTab === 'layers' && <LayersPanel />}
        {leftTab === 'materials' && <MaterialsPanel />}
        {leftTab === 'animations' && <AnimationsPanel />}
        {leftTab === 'presets' && <PresetsPanel />}
      </div>
    </aside>
  );
}
