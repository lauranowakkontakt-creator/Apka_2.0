// Auto z boku w wybranym kształcie i kolorze lakieru.
const KSZTALTY = {
  hatchback: {
    buda: 'M4 24v-6c0-2 .8-3.2 2.5-4L10 12l5-6c1-1.2 2.3-1.7 4-1.7h16c2 0 3.5.6 5 2l8 7.2 8 1.5c2.6.5 4 2 4 4.5V24z',
    szyby: 'M14 12.5l4-4.8c.6-.7 1.2-1 2-1h5v5.8zM27.5 6.7H35c1.2 0 2 .3 3 1.2l5 4.6H27.5z',
  },
  sedan: {
    buda: 'M3 24v-6.5c0-2 1-3.3 3-3.5l9-1 7-6.7c1.4-1.4 3-2 5-2h9c2 0 3.5.6 5 2l7 7.2 8.5 1.5c2.5.5 4 2 4 4.5V24z',
    szyby: 'M19 12.7l5-4.9c.8-.8 1.6-1.1 2.6-1.1H30v6zM32.5 6.7H36c1.2 0 2 .3 3 1.2l4.6 4.8H32.5z',
  },
  kombi: {
    buda: 'M4 24V12l3-6c.6-1.2 1.5-1.7 3-1.7h25c2 0 3.5.6 5 2l8 7.2 8 1.5c2.6.5 4 2 4 4.5V24z',
    szyby: 'M7.5 12.5L10 7.7c.3-.7.8-1 1.5-1H14v5.8zM16.5 6.7H25v5.8h-8.5zM27.5 6.7H35c1.2 0 2 .3 3 1.2l5 4.6H27.5z',
  },
  suv: {
    buda: 'M4 23V10l2.5-5.5C7 3.2 8 2.5 9.5 2.5H36c2 0 3.5.7 4.7 2.2L47 12l9 1.3c2.6.4 4 2 4 4.7v5z',
    szyby: 'M7.5 11.5L9.7 6c.3-.7.8-1 1.5-1H15v6.5zM17.5 5H26v6.5h-8.5zM28.5 5H36c1 0 1.8.3 2.5 1.2l4.5 5.3H28.5z',
  },
  van: {
    buda: 'M4 24V5c0-2 1-3 3-3h33c3 0 5 1 6.7 3.3L53 13.5l4 1.3c2 .7 3 2.2 3 4.5V24z',
    szyby: 'M7.5 5H18v7H7.5zM20.5 5H31v7H20.5zM33.5 5H40c1.8 0 3 .6 4 2l3.7 5H33.5z',
  },
}

export default function SylwetkaAuta({ nadwozie, kolor, szerokosc = 44 }) {
  const k = KSZTALTY[nadwozie] || KSZTALTY.hatchback
  return (
    <svg className="auto-sylwetka" viewBox="0 0 64 31" width={szerokosc} height={szerokosc * 31 / 64} aria-hidden="true">
      <path d={k.buda} fill={kolor || 'currentColor'} stroke="var(--text-muted)" strokeWidth="1" strokeLinejoin="round" />
      <path d={k.szyby} fill="#26333D" stroke="#DDE6EC" strokeOpacity=".45" strokeWidth=".6" />
      <path d="M57 16.5h2.6v2.6H56z" fill="#FFE9A8" />
      {[16, 48].map(x => (
        <g key={x}>
          <circle cx={x} cy="24" r="5.5" fill="#15181B" stroke="var(--text-muted)" strokeWidth=".8" />
          <circle cx={x} cy="24" r="2.3" fill="#B9C0C6" />
        </g>
      ))}
    </svg>
  )
}
