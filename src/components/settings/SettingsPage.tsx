import { AppearanceSettingsSection } from './EditorSettingsSection';
import { useState } from 'react';
import { invoke } from '../../lib/desktop';
import { Button, IconButton } from '../ui';
import { ArrowLeftIcon } from '../icons';
interface SettingsPageProps { onBack: () => void; plainText: boolean }
export function SettingsPage({ onBack, plainText }: SettingsPageProps) {
  const [openingAssociations, setOpeningAssociations] = useState(false);
  const [associationError, setAssociationError] = useState('');
  async function openFileAssociations() {
    setOpeningAssociations(true);
    setAssociationError('');
    try { await invoke('manage_file_associations'); }
    catch (error) { setAssociationError(error instanceof Error ? error.message : String(error)); }
    finally { setOpeningAssociations(false); }
  }
  return <div className="h-full flex flex-col bg-bg w-full">
    <header className="h-11 shrink-0 flex items-center gap-2 px-3 border-b border-border select-none">
      <IconButton onClick={onBack} title="Back to document (Ctrl+,)" aria-label="Back to document"><ArrowLeftIcon className="w-4.5 h-4.5 stroke-[1.5]" /></IconButton>
      <span className="font-medium text-sm">Settings</span>
      {window.desktop?.platform === 'win32' &&
        <Button variant="outline" size="sm" className="ml-auto" disabled={openingAssociations} onClick={openFileAssociations}>File associations…</Button>}
    </header>
    {associationError && <p role="alert" className="px-3 py-2 text-sm">{associationError}</p>}
    <div className="flex-1 overflow-auto scrollbar-gutter-stable"><div className="w-full max-w-3xl mx-auto px-6 pb-8">
      <AppearanceSettingsSection plainText={plainText} />
    </div></div>
  </div>;
}
