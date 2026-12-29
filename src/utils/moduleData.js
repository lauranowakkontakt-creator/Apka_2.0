// Które dane należą do którego modułu — do „Wyczyść dane modułu".
// Kolekcje pod users/{uid}/… oraz pojedyncze dokumenty [kolekcja, id].
// Pilnuje tego test: każda kolekcja używana w kodzie musi być tu przypisana.
export const MODULE_DATA = {
  budget: {
    label: 'Finanse',
    what: 'konta, transakcje, regularne płatności, dłużników, cele, listę zakupów, kategorie, limity wydatków oraz ustawienia dziesięciny i waluty',
    collections: ['accounts', 'transactions', 'regularPayments', 'debtors', 'savingsGoals', 'shoppingItems'],
    docs: [['settings', 'categories'], ['settings', 'shopCategories'], ['settings', 'tithe'], ['settings', 'currency'], ['settings', 'budgetLimits']],
  },
  habits: {
    label: 'Nawyki',
    what: 'nawyki, rutyny, kategorie nawyków, przerwy i własne powody przerw',
    collections: ['habits', 'habitRoutines', 'habitCategories', 'habitPauses'],
    docs: [['settings', 'habitPauses']],
  },
  todo: { label: 'To-do', what: 'zadania i listy', collections: ['todos', 'todoLists'], docs: [] },
  calendar: {
    label: 'Kalendarz', what: 'wydarzenia, kategorie i ustawienia kalendarza',
    collections: ['calendarEvents', 'calendarCategories'], docs: [['settings', 'calendar']],
  },
  prayer: { label: 'Modlitwa', what: 'intencje modlitewne', collections: ['prayerIntentions'], docs: [] },
  bible: { label: 'Biblia', what: 'notatki i postęp czytania', collections: ['bibleNotes'], docs: [['bible', 'progress']] },
  people: { label: 'Osoby', what: 'osoby (znikną też z kalendarza, modlitwy i snów)', collections: ['calendarPeople'], docs: [] },
  dream: { label: 'Sen', what: 'sny, kategorie, symbole i ćwiczenia pamięci', collections: ['dreams', 'dreamCategories', 'dreamEmotions', 'dreamSymbols', 'dreamMemory'], docs: [] },
  gratitude: { label: 'Wdzięcznik', what: 'wpisy wdzięczności', collections: ['gratitude'], docs: [] },
  wspomnik: { label: 'Wspomnik', what: 'zapisane wspomnienia o tym, co Bóg zrobił', collections: ['remembrances'], docs: [] },
  auto: {
    label: 'Auto', what: 'tankowania, naprawy oraz wszystkie auta z terminami OC i przeglądu',
    collections: ['carFuel', 'carRepairs'], docs: [['settings', 'car']],
  },
  ipl: { label: 'IPL', what: 'zabiegi depilatorem IPL (daty, owłosienie, szybkość odrastania) i wybór śledzonych stref', collections: ['iplZabiegi'], docs: [['settings', 'ipl']] },
  mood: {
    label: 'Nastrój', what: 'wpisy nastroju, zapisy snu, cykl oraz własne emocje, czynniki i okresy',
    collections: ['moodLogs', 'sleepLogs', 'cycleLogs'], docs: [['settings', 'mood']],
  },
}
