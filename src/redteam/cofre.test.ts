// Achados da equipe vermelha no cofre e nas chaves (I-09), corrigidos: RT-C-01 (troca simultânea em duas abas),
// RT-C-02 (senha atual sem limite de tentativas) e RT-C-06 (código usado lembrado depois de bloquear).
import { describe, expect, it } from 'vitest';
import { cofreAberto, montar } from '@/infra/test-helpers';

const SENHA = 'uma frase bem longa';
const NOVA = 'outra frase ainda mais longa';
const ultimos4 = (c: string) => c.replace(/-/g, '').slice(-4);

async function abre(m: ReturnType<typeof montar>, cred: { password: string } | { recoveryCode: string }) {
  try {
    (await m.app.unlock(cred)).lock();
    m.avancar(3600);
    return true;
  } catch {
    m.avancar(3600);
    return false;
  }
}

describe('[RT-C-01] duas trocas ao mesmo tempo', () => {
  it('uma vale, a outra é recusada sem gravar; nada se perde em silêncio', async () => {
    const m = montar();
    const s0 = await (await m.app.prepareVault(SENHA, SENHA)).confirm();
    s0.lock();
    const abaA = await m.app.unlock({ password: SENHA });
    const abaB = await m.app.unlock({ password: SENHA });
    const pendente = await abaB.security.newRecoveryCode(SENHA);
    const r = await Promise.allSettled([
      abaA.security.changePassword({ current: SENHA, next: NOVA, repeat: NOVA }),
      pendente.confirm(ultimos4(pendente.code)),
    ]);
    const ok = r.filter((x) => x.status === 'fulfilled').length;
    const recusas = r.filter((x) => x.status === 'rejected');
    expect(ok).toBe(1);
    expect(String((recusas[0] as PromiseRejectedResult).reason)).toMatch(/outra aba/);
    abaA.lock();
    abaB.lock();
    const senhaTrocou = r[0].status === 'fulfilled';
    expect(await abre(m, { password: NOVA })).toBe(senhaTrocou);
    expect(await abre(m, { password: SENHA })).toBe(!senhaTrocou);
    expect(await abre(m, { recoveryCode: pendente.code })).toBe(!senhaTrocou);
  });
});

describe('[RT-C-02] senha atual errada conta como tentativa', () => {
  it('depois de 5 erros, espera como no desbloqueio, até com a senha certa', async () => {
    const { s, m } = await cofreAberto();
    for (let i = 0; i < 5; i++) {
      await expect(s.security.newRecoveryCode(`palpite errado ${String(i)}`)).rejects.toThrow(
        'A senha atual não confere',
      );
    }
    await expect(s.security.newRecoveryCode(SENHA)).rejects.toThrow('Muitas tentativas');
    await expect(s.security.changePassword({ current: SENHA, next: NOVA, repeat: NOVA })).rejects.toThrow(
      'Muitas tentativas',
    );
    m.avancar(31);
    expect((await s.security.newRecoveryCode(SENHA)).code.length).toBeGreaterThan(10);
  });
});

describe('[RT-C-06] o código usado não sobrevive a bloquear nem a "Agora não"', () => {
  it('bloquear esquece o código usado', async () => {
    const m = montar();
    const pend = await m.app.prepareVault(SENHA, SENHA);
    (await pend.confirm()).lock();
    const pela = await m.app.unlock({ recoveryCode: pend.recoveryCode });
    pela.lock();
    expect(pela.security.openedByRecovery).toBe(false);
    await expect(pela.security.secureAfterRecovery({ next: NOVA, repeat: NOVA })).rejects.toThrow();
  });

  it('um pendente gerado antes do "Agora não" não troca mais nada', async () => {
    const m = montar();
    const pend = await m.app.prepareVault(SENHA, SENHA);
    (await pend.confirm()).lock();
    const pela = await m.app.unlock({ recoveryCode: pend.recoveryCode });
    const p = await pela.security.secureAfterRecovery({ next: NOVA, repeat: NOVA });
    pela.security.dismissRecoveryOffer();
    await expect(p.confirm(ultimos4(p.code))).rejects.toThrow('cancelada');
    pela.lock();
    m.avancar(60);
    await m.app.unlock({ password: SENHA });
  });
});
