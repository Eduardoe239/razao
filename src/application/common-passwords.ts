// D-058 (altera a D-044): senhas que aparecem no topo das listas públicas de vazamentos, com as mais
// comuns no Brasil. A conferência é feita aqui no aparelho; nada sai dele.

/** Palavras-base: "senha", "senha123", "Senha@2024" e afins caem na mesma regra. */
const BASES = [
  'password',
  'passw0rd',
  'senha',
  'minhasenha',
  'admin',
  'administrador',
  'qwerty',
  'qwertyuiop',
  'asdfgh',
  'asdfghjkl',
  'zxcvbnm',
  'abc',
  'abcd',
  'abcdef',
  'iloveyou',
  'teamo',
  'eu te amo',
  'euteamo',
  'amor',
  'meuamor',
  'brasil',
  'flamengo',
  'corinthians',
  'palmeiras',
  'saopaulo',
  'vasco',
  'gremio',
  'cruzeiro',
  'santos',
  'botafogo',
  'fluminense',
  'internacional',
  'jesus',
  'deus',
  'deusefiel',
  'familia',
  'welcome',
  'bemvindo',
  'letmein',
  'monkey',
  'dragon',
  'master',
  'football',
  'futebol',
  'baseball',
  'sunshine',
  'princess',
  'princesa',
  'shadow',
  'superman',
  'batman',
  'trustno1',
  'starwars',
  'pokemon',
  'naruto',
  'loveyou',
  'charlie',
  'michael',
  'jordan',
  'freedom',
  'whatever',
  'qazwsx',
  'mudar',
  'mudar123',
  'trocar',
  'teste',
  'test',
  'usuario',
  'user',
  'login',
  'root',
  'default',
  'changeme',
  'secret',
  'segredo',
  'banco',
  'dinheiro',
  'razao',
  'orazao',
  'gabriel',
  'lucas',
  'maria',
  'joao',
  'pedro',
  'ana',
  'beatriz',
  'mariana',
  'rafael',
  'felipe',
  'matheus',
  'juliana',
  'fernanda',
  'carlos',
  'bruno',
  'daniel',
];

/** Sequências do teclado e do alfabeto, lidas nos dois sentidos. */
const SEQUENCIAS = [
  '0123456789',
  '1234567890',
  'abcdefghijklmnopqrstuvwxyz',
  'qwertyuiop',
  'asdfghjkl',
  'zxcvbnm',
  '1qaz2wsx3edc4rfv',
  'qazwsxedcrfv',
];

const BASE_SET = new Set(BASES);

/** Tira o que costuma ser enfeite no fim: números, anos e símbolos ("senha@2024" → "senha"). */
function semEnfeite(s: string): string {
  return s.replace(/[\d\s!@#$%&*._-]+$/u, '').replace(/^[\d\s!@#$%&*._-]+/u, '');
}

/** Troca as substituições mais óbvias ("p@ssw0rd" → "password"). */
function semTrocas(s: string): string {
  return s
    .replace(/@/g, 'a')
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/\$/g, 's')
    .replace(/5/g, 's');
}

export function isCommonPassword(password: string): boolean {
  const p = password.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const sem = semEnfeite(p);
  if (BASE_SET.has(p) || BASE_SET.has(sem)) return true;
  if (BASE_SET.has(semTrocas(p)) || BASE_SET.has(semEnfeite(semTrocas(p)))) return true;
  // Só número, ou só número com enfeite, é data ou telefone na maior parte das vezes.
  return /^\d+$/.test(p) && p.length <= 10;
}

/** Sequência ("12345678", "abcdefgh", "qwertyui") ou repetição de um trecho curto ("abcabcab", "12121212"). */
export function isSequenceOrRepeat(password: string): boolean {
  const p = password.toLowerCase();
  if (p.length < 4) return false;
  for (const s of SEQUENCIAS) {
    const r = Array.from(s).reverse().join('');
    if (s.includes(p) || r.includes(p)) return true;
  }
  // Repetição: o texto é um trecho de até 4 caracteres repetido.
  for (let n = 1; n <= 4; n++) {
    const trecho = p.slice(0, n);
    if (trecho.repeat(Math.ceil(p.length / n)).slice(0, p.length) === p) return true;
  }
  return false;
}
