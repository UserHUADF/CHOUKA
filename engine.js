const DrawEngine = (() => {
  const ranks = ['SSR', 'SR', 'R', 'N'];

  function validate(pool) {
    if (!pool?.rates || !Array.isArray(pool.cards)) return '卡池数据不完整';
    const { rates, cards, pity } = pool;
    const values = ranks.map(rank => rates[rank]);
    if (values.some(p => !Number.isFinite(p) || p < 0 || p > 100))
      return '各稀有度的概率应在 0% 到 100% 之间';
    if (Math.abs(values.reduce((a, b) => a + b, 0) - 100) > 1e-10)
      return '各稀有度的概率之和应为 100%';
    if (!Number.isSafeInteger(pity) || pity < 0) return '保底抽数应为非负整数';
    if (pity && !rates.SSR) return 'SSR 概率为 0%，请关闭保底或提高概率';

    const ids = new Set();
    const totals = { SSR: 0, SR: 0, R: 0, N: 0 };
    for (const card of cards) {
      if (typeof card?.id !== 'string' || !card.id.trim()) return '卡牌编号不能为空';
      if (ids.has(card.id.trim())) return '卡牌编号不能重复';
      ids.add(card.id.trim());
      if (typeof card.name !== 'string' || !card.name.trim()) return '卡牌名称不能为空';
      if (!ranks.includes(card.rank)) return '请选择有效的稀有度';
      if (!Number.isFinite(card.weight) || card.weight < 0) return '卡牌权重应为非负数';
      totals[card.rank] += card.weight;
    }
    for (const rank of ranks) {
      if (!Number.isFinite(totals[rank])) return rank + ' 卡牌权重之和过大';
      if (rates[rank] > 0 && !totals[rank]) return rank + ' 需有正权重卡牌，或将该级概率设为 0%';
    }
    return '';
  }

  function odds(pool, card) {
    const total = pool.cards.reduce((sum, c) => c.rank === card.rank ? sum + c.weight : sum, 0);
    return total ? pool.rates[card.rank] * (card.weight / total) : 0;
  }

  function pick(items, weight, random) {
    const total = items.reduce((sum, item) => sum + weight(item), 0);
    const target = random() * total;
    let cumulative = 0;
    let last;
    for (const item of items) {
      const w = weight(item);
      if (!w) continue;
      last = item;
      cumulative += w;
      if (target < cumulative) return item;
    }
    return last;
  }

  function draw(pool, misses, count, random = Math.random) {
    const error = validate(pool);
    if (error) throw new Error(error);
    const cards = [];
    for (let i = 0; i < count; i++) {
      const guaranteed = pool.pity > 0 && misses + 1 >= pool.pity;
      const rank = guaranteed ? 'SSR' : pick(ranks, r => pool.rates[r], random);
      cards.push(pick(pool.cards, c => c.rank === rank ? c.weight : 0, random));
      misses = rank === 'SSR' ? 0 : misses + 1;
    }
    return { cards, misses };
  }

  return { ranks, validate, odds, draw };
})();
