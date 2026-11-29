// RT-F-06 (baixa, equipe vermelha do I-09): mesclar ou arquivar "Tarifas bancárias" deixava a tarifa das
// transferências cair numa categoria escondida. Agora as duas ações são recusadas com o motivo.
import { describe, expect, it } from 'vitest';
import { preparar } from './base';

describe('[RT-F-06] categoria das tarifas', () => {
  it('não se arquiva nem se mescla', async () => {
    const b = await preparar();
    const tarifas = b.cats.find((c) => c.name === 'Tarifas bancárias')?.id ?? '';
    const outros = b.cats.find((c) => c.name === 'Outros gastos')?.id ?? '';
    await expect(
      b.s.entries.setCategoryArchived(b.ws.id, { categoryId: tarifas, archived: true, operationId: b.op() }),
    ).rejects.toThrow('recebe as tarifas');
    await expect(
      b.s.entries.mergeCategory(b.ws.id, { fromId: tarifas, toId: outros, operationId: b.op() }),
    ).rejects.toThrow('recebe as tarifas');
  });
});
