// Polska odmiana rzeczowników po liczebniku: 1 zadanie, 2 zadania, 5 zadań,
// 12 zadań, 22 zadania. Wcześniej w wielu miejscach były tylko dwie formy
// („2 zadań", „1 dni serii").
export function odmiana(n, jeden, kilka, wiele) {
  const x = Math.abs(Number(n) || 0)
  if (x === 1) return jeden
  const j = x % 10, d = x % 100
  return j >= 2 && j <= 4 && (d < 12 || d > 14) ? kilka : wiele
}

export const dni = (n) => odmiana(n, 'dzień', 'dni', 'dni')
