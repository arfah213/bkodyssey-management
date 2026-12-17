import { FilePlus, FolderPlus, Plus, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useIsLaptop } from '../../lib/useMediaQuery'
import { Button, DropdownMenu, FloatingButton } from '../ui'
import { ClientForm } from './client-form'

/** "New client / New project": a floating + on phone, a header button on laptop. */
export function NewMenu() {
  const laptop = useIsLaptop()
  const navigate = useNavigate()
  const [addingClient, setAddingClient] = useState(false)

  return (
    <>
      <DropdownMenu
        trigger={
          laptop ? (
            <Button variant="primary" size="sm" icon={Plus}>
              New
            </Button>
          ) : (
            <FloatingButton label="New" className="fixed bottom-[calc(72px+env(safe-area-inset-bottom))] right-[max(16px,env(safe-area-inset-right))] z-30" />
          )
        }
        items={[
          { label: 'New client', icon: UserPlus, onSelect: () => setAddingClient(true) },
          { label: 'New project', icon: FolderPlus, onSelect: () => navigate('/projects/new') },
          { label: 'New invoice', icon: FilePlus, onSelect: () => navigate('/invoices/new') },
        ]}
      />
      {addingClient && <ClientForm onClose={() => setAddingClient(false)} onSaved={(id) => navigate(`/clients/${id}`)} />}
    </>
  )
}
