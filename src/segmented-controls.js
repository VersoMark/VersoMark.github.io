/*
 * Segmented option groups share one sliding selection pill.  The pill is a
 * real element (rather than the active button's background) so it can glide
 * between choices.  Pointer presses on any option start a click, while a
 * horizontal press-and-drag previews and commits the option under the finger.
 */

const SEGMENT_SELECTOR = '.seg';
const BUTTON_SELECTOR = '.seg-btn';
const ACTIVE_CLASS = 'is-active';
const PREVIEW_CLASS = 'is-preview-active';
const ENHANCED_CLASS = 'seg-enhanced';
const DRAGGING_CLASS = 'is-dragging';
const SETTLING_CLASS = 'is-settling';
const READY_ATTRIBUTE = 'data-seg-ready';

const DRAG_THRESHOLD = 5;
const VERTICAL_CANCEL_THRESHOLD = 8;
const CLICK_GUARD_MS = 900;
const REDUCED_MOTION_FALLBACK_MS = 160;

let dragSession = null;
let pendingSelection = null;
let observedGroups = new Set();
let resizeObserver = null;
let resizeFrame = 0;
let listenersInstalled = false;
let suppressTrustedClicks = false;
let suppressTimer = 0;

function isElement(value) {
  return typeof Element !== 'undefined' && value instanceof Element;
}

function segmentButtons(group) {
  return Array.from(group.children).filter((child) =>
    child.classList.contains('seg-btn'),
  );
}

function segmentThumb(group) {
  return Array.from(group.children).find((child) =>
    child.classList.contains('seg-thumb'),
  );
}

function activeSegmentButton(group) {
  return segmentButtons(group).find((button) =>
    button.classList.contains(ACTIVE_CLASS),
  );
}

function previewSegmentButton(group, target) {
  for (const button of segmentButtons(group)) {
    button.classList.toggle(PREVIEW_CLASS, button === target);
  }
}

function clearPreview(group) {
  for (const button of segmentButtons(group)) {
    button.classList.remove(PREVIEW_CLASS);
  }
}

function transitionDurationMs(thumb) {
  if (!thumb) return REDUCED_MOTION_FALLBACK_MS;
  const raw = typeof getComputedStyle === 'function'
    ? getComputedStyle(thumb).transitionDuration
    : '';
  if (!raw) return REDUCED_MOTION_FALLBACK_MS;
  const milliseconds = raw
    .split(',')
    .map((part) => Number.parseFloat(part) || 0)
    .reduce((highest, value) => Math.max(highest, value), 0) * 1000;
  if (!Number.isFinite(milliseconds)) return REDUCED_MOTION_FALLBACK_MS;
  return Math.max(0, Math.round(milliseconds));
}

function setThumbGeometry(group, thumb, button, { immediate = false } = {}) {
  const groupRect = group.getBoundingClientRect();
  const buttonRect = button.getBoundingClientRect();
  const hasLayout = group.offsetWidth > 0 && button.offsetWidth > 0;
  if (!hasLayout) {
    thumb.style.transition = 'none';
    thumb.style.width = '0px';
    thumb.style.transform = 'translate3d(0, 0, 0)';
    void thumb.offsetWidth;
    thumb.style.transition = '';
    delete group.dataset.segReady;
    return;
  }
  const wasReady = group.getAttribute(READY_ATTRIBUTE) === '1';
  const instant = immediate || !wasReady;
  if (instant) thumb.style.transition = 'none';
  // Use layout geometry instead of painted geometry: modal/sheet entrance
  // animations can temporarily scale the whole group, and the pill must not
  // inherit a shrunken width after that transform finishes.
  const scale = groupRect.width > 0.5 ? groupRect.width / group.offsetWidth : 1;
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const left = (buttonRect.left - groupRect.left) / safeScale;
  const width = buttonRect.width / safeScale;
  thumb.style.width = `${width}px`;
  thumb.style.transform = `translate3d(${left}px, 0, 0)`;
  if (instant) {
    void thumb.offsetWidth;
    thumb.style.transition = '';
  }
  group.setAttribute(READY_ATTRIBUTE, '1');
}

function syncSegmentGroup(group, options = {}) {
  if (!isElement(group) || !group.matches(SEGMENT_SELECTOR)) return;
  if (dragSession?.group === group) return;
  if (pendingSelection?.group === group) return;
  if (group.classList.contains(SETTLING_CLASS)) return;

  const active = activeSegmentButton(group);
  let thumb = segmentThumb(group);
  if (!active) {
    if (thumb) thumb.remove();
    group.classList.remove(ENHANCED_CLASS);
    group.removeAttribute(READY_ATTRIBUTE);
    if (resizeObserver && observedGroups.has(group)) {
      resizeObserver.unobserve(group);
      observedGroups.delete(group);
    }
    return;
  }

  if (!thumb) {
    thumb = document.createElement('span');
    thumb.className = 'seg-thumb';
    thumb.setAttribute('aria-hidden', 'true');
    thumb.style.transition = 'none';
    group.insertBefore(thumb, group.firstChild);
  }
  group.classList.add(ENHANCED_CLASS);
  setThumbGeometry(group, thumb, active, options);
}

function observeSegmentGroup(group) {
  if (!resizeObserver || observedGroups.has(group)) return;
  resizeObserver.observe(group);
  observedGroups.add(group);
}

function cleanupObservedGroups() {
  if (!resizeObserver) return;
  for (const group of observedGroups) {
    if (group.isConnected) continue;
    resizeObserver.unobserve(group);
    observedGroups.delete(group);
  }
}

export function syncSegmentedControls(root = document) {
  if (typeof document === 'undefined' || !root) return;
  const groups = [];
  if (isElement(root) && root.matches(SEGMENT_SELECTOR)) groups.push(root);
  if (typeof root.querySelectorAll === 'function') {
    groups.push(...root.querySelectorAll(SEGMENT_SELECTOR));
  }
  for (const group of groups) {
    syncSegmentGroup(group);
    if (
      group.classList.contains(ENHANCED_CLASS) &&
      activeSegmentButton(group)
    ) {
      observeSegmentGroup(group);
    }
  }
  cleanupObservedGroups();
}

function ensureResizeObserver() {
  if (resizeObserver || typeof ResizeObserver !== 'function') return;
  resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const group = entry.target;
      if (!group.isConnected) {
        resizeObserver.unobserve(group);
        observedGroups.delete(group);
        continue;
      }
      if (dragSession?.group === group) continue;
      if (pendingSelection?.group === group) continue;
      if (group.classList.contains(SETTLING_CLASS)) continue;
      // Group widths can change with sidebars or mobile tabs.  The pill
      // should track those changes directly instead of lagging behind them.
      syncSegmentGroup(group, { immediate: true });
    }
  });
}

function refreshAfterResize() {
  if (resizeObserver) return;
  if (resizeFrame) return;
  resizeFrame = window.requestAnimationFrame(() => {
    resizeFrame = 0;
    syncSegmentedControls(document);
  });
}

function clearTrustedClickSuppression() {
  suppressTrustedClicks = false;
  if (suppressTimer) {
    window.clearTimeout(suppressTimer);
    suppressTimer = 0;
  }
}

function guardNextTrustedClick() {
  suppressTrustedClicks = true;
  if (suppressTimer) window.clearTimeout(suppressTimer);
  suppressTimer = window.setTimeout(() => {
    suppressTimer = 0;
    suppressTrustedClicks = false;
  }, CLICK_GUARD_MS);
}

function handleClickCapture(event) {
  if (!suppressTrustedClicks || !event.isTrusted) return;
  clearTrustedClickSuppression();
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
}

function releasePointerCapture(session) {
  if (!session?.captured) return;
  const button = session.startButton;
  try {
    if (button.hasPointerCapture?.(session.pointerId)) {
      button.releasePointerCapture(session.pointerId);
    }
  } catch {
    /* A removed button can already have lost its capture. */
  }
  session.captured = false;
}

function pickSegmentButton(buttons, clientX) {
  let picked = buttons[0] || null;
  let closest = Number.POSITIVE_INFINITY;
  for (const button of buttons) {
    const rect = button.getBoundingClientRect();
    const distance = Math.abs(rect.left + rect.width / 2 - clientX);
    if (distance < closest) {
      closest = distance;
      picked = button;
    }
  }
  return picked;
}

function updateDragPreview(session, event) {
  const group = session.group;
  const buttons = segmentButtons(group).filter((button) => !button.disabled);
  if (!buttons.length) return;
  const target = pickSegmentButton(buttons, event.clientX);
  if (!target) return;

  const groupRect = group.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const thumb = session.thumb;
  if (groupRect.width <= 0.5 || targetRect.width <= 0.5) return;
  const scale = group.offsetWidth > 0 ? groupRect.width / group.offsetWidth : 1;
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const localX = (event.clientX - groupRect.left) / safeScale;
  const targetWidth = targetRect.width / safeScale;
  const groupWidth = groupRect.width / safeScale;
  const minX = 3;
  const maxX = Math.max(minX, groupWidth - 3 - targetWidth);
  const rawX = localX - targetWidth / 2;
  const x = Math.min(maxX, Math.max(minX, rawX));

  if (session.target !== target) {
    if (session.target) session.target.classList.remove(PREVIEW_CLASS);
    target.classList.add(PREVIEW_CLASS);
    session.target = target;
  }
  thumb.style.width = `${targetWidth}px`;
  thumb.style.transform = `translate3d(${x}px, 0, 0)`;
}

function startSegmentDrag(session, event) {
  session.started = true;
  session.group.classList.add(DRAGGING_CLASS);
  try {
    session.startButton.setPointerCapture(event.pointerId);
    session.captured = true;
  } catch {
    /* Pointer capture is a convenience; document listeners still work. */
  }
  updateDragPreview(session, event);
}

function cancelSegmentDrag() {
  const session = dragSession;
  if (!session) return;
  releasePointerCapture(session);
  if (session.target) session.target.classList.remove(PREVIEW_CLASS);
  session.group.classList.remove(DRAGGING_CLASS);
  dragSession = null;
  if (session.group.isConnected) {
    syncSegmentGroup(session.group);
  }
}

function handlePointerDown(event) {
  if (!isElement(event.target)) return;
  const button = event.target.closest(BUTTON_SELECTOR);
  const group = button?.closest(SEGMENT_SELECTOR);
  const enhanced = Boolean(group?.classList.contains(ENHANCED_CLASS));

  // A fresh pointer gesture always supersedes the click guard left by the
  // previous one.
  clearTrustedClickSuppression();
  if (!button || !group || !enhanced) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  if (dragSession) return;
  if (pendingSelection) {
    // Keep the short selection glide uninterrupted.  The new tap must not
    // reach a native click handler while the previous action is pending.
    guardNextTrustedClick();
    return;
  }
  if (button.disabled) return;
  const movable = segmentButtons(group).filter((candidate) => !candidate.disabled);
  if (movable.length < 2) return;
  const active = activeSegmentButton(group);
  if (!active) return;
  const thumb = segmentThumb(group);
  if (!thumb) return;
  dragSession = {
    pointerId: event.pointerId,
    group,
    thumb,
    startButton: button,
    startX: event.clientX,
    startY: event.clientY,
    started: false,
    target: null,
    captured: false,
  };
}

function handlePointerMove(event) {
  const session = dragSession;
  if (!session || event.pointerId !== session.pointerId) return;
  if (!session.group.isConnected) {
    cancelSegmentDrag();
    return;
  }
  const dx = event.clientX - session.startX;
  const dy = event.clientY - session.startY;
  if (!session.started) {
    if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > VERTICAL_CANCEL_THRESHOLD) {
      // Vertical gestures belong to the scroll container.
      guardNextTrustedClick();
      cancelSegmentDrag();
      return;
    }
    if (Math.abs(dx) < DRAG_THRESHOLD) return;
    startSegmentDrag(session, event);
  }
  if (event.cancelable) event.preventDefault();
  updateDragPreview(session, event);
}

function finishPendingSelection(pending) {
  if (!pending) return;
  if (pending.timer) window.clearTimeout(pending.timer);
  if (pendingSelection === pending) pendingSelection = null;
  const { group, button } = pending;
  if (group.isConnected) {
    group.classList.remove(DRAGGING_CLASS);
    group.classList.remove(SETTLING_CLASS);
    clearPreview(group);
  }
  const canClick = button.isConnected && !button.disabled;
  if (canClick) button.click();
  if (group.isConnected) syncSegmentGroup(group);
  // The action may replace the inspector or a modal.  Re-check once the new
  // tree is in place so a group after a deferred render still gets its pill.
  window.requestAnimationFrame(() => syncSegmentedControls(document));
}

function queueSegmentSelection(group, button, { animate = true } = {}) {
  const thumb = segmentThumb(group);
  group.classList.remove(DRAGGING_CLASS);
  group.classList.add(SETTLING_CLASS);
  previewSegmentButton(group, button);
  if (thumb) setThumbGeometry(group, thumb, button);
  const wait = animate && thumb
    ? Math.max(0, transitionDurationMs(thumb) - 16)
    : 0;
  const pending = { group, button, timer: 0 };
  pendingSelection = pending;
  if (wait > 0) {
    pending.timer = window.setTimeout(() => finishPendingSelection(pending), wait);
  } else {
    finishPendingSelection(pending);
  }
}

function handlePointerUp(event) {
  const session = dragSession;
  if (!session || event.pointerId !== session.pointerId) return;
  releasePointerCapture(session);
  dragSession = null;

  const group = session.group;
  if (!group.isConnected) {
    if (session.target) session.target.classList.remove(PREVIEW_CLASS);
    group.classList.remove(DRAGGING_CLASS);
    return;
  }

  const active = activeSegmentButton(group);
  const buttons = segmentButtons(group).filter((button) => !button.disabled);
  const target = session.started
    ? pickSegmentButton(buttons, event.clientX)
    : session.startButton;

  if (!session.started) {
    if (!target || target.disabled || !target.isConnected) {
      clearPreview(group);
      return;
    }
    if (target === active) {
      // Preserve the normal native click for the already-selected option.
      clearPreview(group);
      return;
    }
    guardNextTrustedClick();
    queueSegmentSelection(group, target);
    return;
  }

  guardNextTrustedClick();
  group.classList.remove(DRAGGING_CLASS);
  if (session.target) session.target.classList.remove(PREVIEW_CLASS);
  if (!target || target === active) {
    // Return to the current choice without firing an accidental click.
    clearPreview(group);
    syncSegmentGroup(group);
    return;
  }
  queueSegmentSelection(group, target, { animate: true });
}

function handlePointerCancel(event) {
  const session = dragSession;
  if (!session || event.pointerId !== session.pointerId) return;
  cancelSegmentDrag();
}

function handleWindowBlur() {
  if (dragSession) cancelSegmentDrag();
  clearTrustedClickSuppression();
}

function handleKeyDown() {
  // A keyboard activation is a new intent; don't let a click guard left by a
  // cancelled drag swallow it.
  clearTrustedClickSuppression();
}

function handleVisibilityChange() {
  if (document.visibilityState === 'hidden' && dragSession) cancelSegmentDrag();
}

export function initSegmentedControls() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (listenersInstalled) return;
  listenersInstalled = true;
  ensureResizeObserver();
  window.addEventListener('pointerdown', handlePointerDown, true);
  window.addEventListener('pointermove', handlePointerMove, { passive: false, capture: true });
  window.addEventListener('pointerup', handlePointerUp, true);
  window.addEventListener('pointercancel', handlePointerCancel, true);
  window.addEventListener('blur', handleWindowBlur);
  window.addEventListener('keydown', handleKeyDown, true);
  window.addEventListener('click', handleClickCapture, true);
  window.addEventListener('resize', refreshAfterResize);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  syncSegmentedControls(document);
}
