import { format, parseISO } from 'date-fns'
import { pl } from 'date-fns/locale'

export const TODAY = () => format(new Date(), 'yyyy-MM-dd')
export const dzien = (d) => { try { return format(parseISO(d), 'd MMM yyyy', { locale: pl }) } catch { return d || '' } }

export const NADWOZIA = [
  { id: 'hatchback', label: 'Hatchback' },
  { id: 'sedan',     label: 'Sedan' },
  { id: 'kombi',     label: 'Kombi' },
  { id: 'suv',       label: 'SUV' },
  { id: 'van',       label: 'Van' },
]

// Kolory lakierów, a nie paleta apki — tu potrzebne są biel, srebro i czerń.
export const LAKIERY = [
  ['#F4F4F2', 'biały'], ['#C3C7CB', 'srebrny'], ['#7B8086', 'szary'], ['#44494F', 'grafitowy'], ['#17191C', 'czarny'],
  ['#D8C7A3', 'beżowy'], ['#6B4A33', 'brązowy'], ['#E9C02F', 'żółty'], ['#E2762B', 'pomarańczowy'], ['#D7262E', 'czerwony'],
  ['#7A1F2B', 'bordowy'], ['#E58FB1', 'różowy'], ['#7B4FA3', 'fioletowy'], ['#22335C', 'granatowy'], ['#2F6FB5', 'niebieski'],
  ['#8CC3E6', 'błękitny'], ['#2E9C94', 'turkusowy'], ['#7DBB4C', 'zielony'], ['#2C5A3C', 'ciemnozielony'],
]
