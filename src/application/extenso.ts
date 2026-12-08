// UT-2-02: o valor por extenso embaixo do campo, para "4590" não virar R$ 4.590,00 sem a pessoa perceber.

const UNIDADES = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
const DEZ_A_DEZENOVE = [
  'dez',
  'onze',
  'doze',
  'treze',
  'quatorze',
  'quinze',
  'dezesseis',
  'dezessete',
  'dezoito',
  'dezenove',
];
const DEZENAS = [
  '',
  '',
  'vinte',
  'trinta',
  'quarenta',
  'cinquenta',
  'sessenta',
  'setenta',
  'oitenta',
  'noventa',
];
const CENTENAS = [
  '',
  'cento',
  'duzentos',
  'trezentos',
  'quatrocentos',
  'quinhentos',
  'seiscentos',
  'setecentos',
  'oitocentos',
  'novecentos',
];

/** De 1 a 999. */
function ate999(n: number): string {
  if (n === 100) return 'cem';
  const c = Math.floor(n / 100);
  const resto = n % 100;
  const partes: string[] = [];
  if (c) partes.push(CENTENAS[c] ?? '');
  if (resto >= 10 && resto < 20) partes.push(DEZ_A_DEZENOVE[resto - 10] ?? '');
  else {
    const d = Math.floor(resto / 10);
    const u = resto % 10;
    if (d) partes.push(DEZENAS[d] ?? '');
    if (u) partes.push(UNIDADES[u] ?? '');
  }
  return partes.join(' e ');
}

const ESCALAS: [number, string, string][] = [
  [1e12, 'trilhão', 'trilhões'],
  [1e9, 'bilhão', 'bilhões'],
  [1e6, 'milhão', 'milhões'],
  [1e3, 'mil', 'mil'],
];

/** Inteiro positivo por extenso ("mil e duzentos", "dois milhões e quinhentos mil"). */
function inteiro(n: number): string {
  const grupos: { valor: number; texto: string }[] = [];
  let resto = n;
  for (const [base, um, varios] of ESCALAS) {
    const q = Math.floor(resto / base);
    resto -= q * base;
    if (!q) continue;
    // "mil", não "um mil".
    const nome = q === 1 && base === 1e3 ? 'mil' : `${inteiro(q)} ${q === 1 ? um : varios}`;
    grupos.push({ valor: q * base, texto: nome });
  }
  if (resto) grupos.push({ valor: resto, texto: ate999(resto) });
  // O "e" entra antes do último grupo quando ele é pequeno ou redondo ("mil e duzentos", "mil e cem").
  return grupos
    .map((g, i) => {
      if (i === 0) return g.texto;
      const ultimo = i === grupos.length - 1;
      const redondo = g.valor < 100 || g.valor % 100 === 0;
      return `${ultimo && redondo ? ' e ' : ', '}${g.texto}`;
    })
    .join('');
}

/** Centavos por extenso, em reais: 459000 → "quatro mil, quinhentos e noventa reais". */
export function moneyInWords(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents <= 0) return '';
  const reais = Math.floor(cents / 100);
  const cent = cents % 100;
  // "um milhão de reais", "dois bilhões de reais": depois de milhão redondo vem "de".
  const de = reais >= 1e6 && reais % 1e6 === 0 ? ' de' : '';
  const r = reais ? `${inteiro(reais)}${de} ${reais === 1 ? 'real' : 'reais'}` : '';
  const c = cent ? `${ate999(cent)} ${cent === 1 ? 'centavo' : 'centavos'}` : '';
  return r && c ? `${r} e ${c}` : r || c;
}
