const goalImage = document.querySelector('#goal-image');
const goalAction = document.querySelector('#goal-action');
const goalCount = document.querySelector('#goal-count');
const giftQuantity = document.querySelector('#gift-quantity');
const salvationTimer = document.querySelector('#salvation-timer');
const objectiveRow = document.querySelector('#objective-row');
const resetMessage = document.querySelector('#reset-message');
const savedMessage = document.querySelector('#saved-message');
const savedGift = document.querySelector('#saved-gift');
const saverMessage = document.querySelector('#saver-message');
const saverGift = document.querySelector('#saver-gift');
const saverName = document.querySelector('#saver-name');
const queuedShield = document.querySelector('#queued-shield');
let previousState;

const visuals = {
  dona: { src: '/assets/dona.png', alt: 'Rosquilla' },
  galaxy: { src: '/assets/galaxy.svg', alt: 'Galaxy' },
  capibara: { src: '/assets/capibara.png', alt: 'Capibara' },
  sandias: { src: '/assets/sandias-enamoradas.png', alt: 'Sandías Enamoradas' }
};

function animate(element, name = 'gift-motion') {
  element.classList.remove(name);
  void element.offsetWidth;
  element.classList.add(name);
}

function setImage(visual) {
  const item = visuals[visual] || visuals.dona;
  goalImage.src = item.src;
  goalImage.alt = item.alt;
}

function setResultImage(visual) {
  const item = visuals[visual] || visuals.capibara;
  for (const image of [savedGift, saverGift]) {
    image.src = item.src;
    image.alt = item.alt;
  }
}

async function refresh() {
  try {
    const response = await fetch('/api/state', { cache: 'no-store' });
    if (!response.ok) throw new Error(`Estado ${response.status}`);
    const state = await response.json();
    if (state.phase === 'reset' || state.phase === 'saved') {
      objectiveRow.hidden = true;
      salvationTimer.hidden = true;
      const hasSaver = state.phase === 'saved' && state.saver?.name;
      resetMessage.hidden = state.phase !== 'reset';
      savedMessage.hidden = state.phase !== 'saved' || hasSaver;
      saverMessage.hidden = !hasSaver;
      if (state.phase === 'saved') setResultImage(state.saveVisual);
      if (hasSaver) saverName.textContent = state.saver.name;
      const shield = Number.isSafeInteger(state.queuedShield) ? state.queuedShield : 0;
      queuedShield.hidden = shield < 1;
      queuedShield.textContent = shield === 1 ? 'REGALO EXTRA: ESCUDO LISTO' : `${shield} REGALOS EXTRA: ESCUDO LISTO`;
      if (previousState?.phase !== state.phase) animate(hasSaver ? saverMessage : state.phase === 'saved' ? savedMessage : resetMessage, 'result-motion');
      previousState = state;
      return;
    }
    objectiveRow.hidden = false;
    resetMessage.hidden = true;
    savedMessage.hidden = true;
    saverMessage.hidden = true;
    const saving = state.goalSide === 'save';
    const count = Number.isSafeInteger(state.goalCount) && state.goalCount >= 0 ? state.goalCount : 0;
    const visual = saving ? state.saveVisual : state.restartVisual;
    setImage(visual);
    goalAction.textContent = saving ? 'SALVAR' : 'REINICIAR';
    goalAction.classList.toggle('save-action', saving);
    goalAction.classList.toggle('restart-action', !saving);
    goalCount.textContent = String(count);
    giftQuantity.hidden = count <= 1;
    if (previousState && (previousState.goalSide !== state.goalSide || previousState.goalCount !== state.goalCount || (saving ? previousState.saveVisual : previousState.restartVisual) !== visual)) {
      animate(goalImage);
      animate(goalAction);
      animate(goalCount);
    }
    const countdown = Number.isSafeInteger(state.countdown) && state.countdown >= 0 ? state.countdown : null;
    salvationTimer.hidden = countdown === null;
    salvationTimer.textContent = countdown === null ? '' : String(countdown);
    previousState = state;
  } catch (error) {
    console.error('No se pudo actualizar el overlay:', error);
  }
}

void refresh();
window.setInterval(refresh, 250);
