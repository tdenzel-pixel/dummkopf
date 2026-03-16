export const SUBJECTS = [
  { id: 'mathe', name: 'Mathe', icon: '🔢', color: '#f59e0b' },
  { id: 'statistik', name: 'Statistik', icon: '📊', color: '#6366f1' },
  { id: 'organisation', name: 'Organisation', icon: '🏢', color: '#22c55e' },
  { id: 'englisch', name: 'Englisch', icon: '🇬🇧', color: '#3b82f6' },
  { id: 'personalmanagement', name: 'Personalmanagement', icon: '👥', color: '#ec4899' },
  { id: 'datenbanken', name: 'Datenbanken', icon: '🗄️', color: '#a855f7' },
  { id: 'it', name: 'IT', icon: '💻', color: '#14b8a6' },
  { id: 'buergerrecht', name: 'Bürgerrecht', icon: '⚖️', color: '#ef4444' },
  { id: 'handelsrecht', name: 'Handelsrecht', icon: '📜', color: '#f97316' },
];

export function getSubject(id) {
  return SUBJECTS.find((s) => s.id === id);
}
