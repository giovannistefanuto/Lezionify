import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { UsbRecorderModal } from '../../src/components/UsbRecorderModal'
import { ExternalStudy } from '../../src/components/ExternalStudy'

describe('UsbRecorderModal UX e feedback', () => {
  it('mostra un solo pulsante di rilevamento (nessun duplicato nell header) e guida chiara quando disconnesso', () => {
    const html = renderToStaticMarkup(
      createElement(UsbRecorderModal, {
        isOpen: true,
        onClose: () => {},
        onRefreshLibrary: async () => {},
        onNotice: () => {}
      })
    )
    expect(html).toContain('Registratore non trovato')
    expect(html).toContain('Rileva registratore adesso')
    expect(html).toContain('Collega il registratore')
    expect(html).not.toContain('Riscansiona')
    expect(html).not.toContain('Aggiorna elenco')
  })
})

describe('ExternalStudy (Modalità Offline) — riquadro aggiungi minuti', () => {
  it('renderizza il riquadro aggiungi minuti con gli stessi campi di Statistiche', () => {
    const html = renderToStaticMarkup(
      createElement(ExternalStudy, {
        open: true,
        onClose: () => {},
        onOpen: () => {},
        courses: [
          { code: 'RL', name: 'Reinforcement Learning', color: '#0f766e' },
          { code: 'IR', name: 'Information Retrieval', color: '#2563eb' }
        ]
      })
    )
    expect(html).toContain('Aggiungi minuti di studio offline')
    expect(html).toContain('Materia / Corso:')
    expect(html).toContain('Durata (in minuti):')
    expect(html).toContain('Data dello studio:')
    expect(html).toContain('Orario di inizio (facoltativo):')
    expect(html).toContain('Studio Generale / Altro')
    expect(html).toContain('Salva Sessione')
  })
})
