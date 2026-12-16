export function battleSalvationSeconds(startedAt, now = Date.now()) {
  if (!Number.isFinite(startedAt) || !Number.isFinite(now) || now < startedAt) return null;
  const remainingMs = startedAt + 60000 - now;
  return remainingMs <= 0 ? null : Math.ceil(remainingMs / 1000);
}

export function createBattleRoundState(goalSide = 'restart') {
  if (goalSide !== 'save' && goalSide !== 'restart') throw new Error('Objetivo inválido.');
  return {
    phase: 'active',
    goalSide,
    progress: 0,
    goalTarget: 0,
    saveProgressesUp: false,
    nextRound: null,
    timerStartedAt: null,
    resetUntil: null
  };
}

export function advanceBattleRoundState(round, now = Date.now()) {
  if (!round) throw new Error('Ronda inválida.');
  if (round.phase === 'reset' || round.phase === 'saved') {
    return now < round.resetUntil ? round : round.nextRound || createBattleRoundState();
  }
  if (round.phase === 'timer' && battleSalvationSeconds(round.timerStartedAt, now) === null) {
    return { ...round, phase: 'reset', timerStartedAt: null, resetUntil: round.timerStartedAt + 63000 };
  }
  return round;
}

export function applyBattleGiftToRound(round, giftSide, count = 1, now = Date.now()) {
  if ((giftSide !== 'restart' && giftSide !== 'save') || !Number.isSafeInteger(count) || count < 1) {
    throw new Error('Regalo inválido.');
  }
  const activeRound = advanceBattleRoundState(round, now);
  if (activeRound.phase === 'reset') return activeRound;
  if (activeRound.phase === 'saved') {
    if (giftSide !== 'save') return activeRound;
    return {
      ...activeRound,
      nextRound: applyBattleGiftToRound(activeRound.nextRound || createBattleRoundState(), 'save', count, now)
    };
  }

  const add = (value, amount) => Math.min(Number.MAX_SAFE_INTEGER, value + amount);
  const subtract = (value, amount) => Math.max(0, value - amount);
  const finish = phase => ({
    ...activeRound,
    phase,
    progress: 0,
    timerStartedAt: null,
    resetUntil: now + 3000
  });

  if (activeRound.phase === 'active') {
    if (giftSide === 'save') {
      const goalTarget = add(activeRound.goalTarget, count);
      const progress = activeRound.progress === 0 ? add(goalTarget, 1) : add(activeRound.progress, count);
      return { ...activeRound, goalSide: 'restart', progress, goalTarget };
    }
    if (activeRound.goalSide === 'restart' && activeRound.progress > 0) {
      const progress = subtract(activeRound.progress, count);
      if (progress > 0) return { ...activeRound, progress };
      return {
        ...activeRound,
        phase: 'timer',
        goalSide: 'save',
        progress: 0,
        goalTarget: Math.max(1, count - activeRound.progress + 1),
        saveProgressesUp: true,
        timerStartedAt: now,
        resetUntil: null
      };
    }
    return {
      ...activeRound,
      phase: 'timer',
      goalSide: 'save',
      progress: count,
      goalTarget: count,
      saveProgressesUp: false,
      timerStartedAt: now,
      resetUntil: null
    };
  }

  if (activeRound.goalSide === 'save') {
    if (giftSide === 'save') {
      if (activeRound.saveProgressesUp) {
        const progress = add(activeRound.progress, count);
        if (progress < activeRound.goalTarget) return { ...activeRound, progress };
        const overflow = progress - activeRound.goalTarget;
        return {
          ...finish('saved'),
          nextRound: overflow > 0 ? applyBattleGiftToRound(createBattleRoundState(), 'save', overflow, now) : createBattleRoundState()
        };
      }
      const progress = subtract(activeRound.progress, count);
      if (progress > 0) return { ...activeRound, progress };
      const overflow = count - activeRound.progress;
      return {
        ...finish('saved'),
        nextRound: overflow > 0 ? applyBattleGiftToRound(createBattleRoundState(), 'save', overflow, now) : createBattleRoundState()
      };
    }
    if (activeRound.saveProgressesUp) return { ...activeRound, goalTarget: add(activeRound.goalTarget, count) };
    return { ...activeRound, progress: add(activeRound.progress, count), goalTarget: add(activeRound.goalTarget, count) };
  }

  if (giftSide === 'restart') {
    const progress = subtract(activeRound.progress, count);
    return progress === 0 ? finish('reset') : { ...activeRound, progress };
  }
  return { ...activeRound, progress: add(activeRound.progress, count), goalTarget: add(activeRound.goalTarget, count) };
}
