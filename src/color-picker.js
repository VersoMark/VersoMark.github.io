import { icon } from './icons.js';
import { escapeHtml } from './util.js';
import {
  COLOR_MODEL_DEFINITIONS,
  colorModelDefinition,
  hexToRgb,
  hsvToRgb,
  modelValuesToRgb,
  normalizeHex,
  rgbToHex,
  rgbToHsv,
  rgbToModelValues,
} from './color-models.js';

const SPECTRUM_WIDTH = 320;
const SPECTRUM_HEIGHT = 200;

function formatFieldValue(field, value) {
  if (field.text) return String(value || '');
  const number = Number(value);
  if (!Number.isFinite(number)) return '';
  return number.toFixed(field.digits ?? 0);
}

function renderFieldRows(modelId, rgb) {
  const definition = colorModelDefinition(modelId);
  const values = rgbToModelValues(modelId, rgb);
  return definition.fields
    .map((field) => {
      if (field.text) {
        return `<div class="color-field-row color-field-hex">
          <label>${escapeHtml(field.label)}</label>
          <input class="text-input color-field-text" type="text" data-color-model-value="${field.key}" value="${escapeHtml(formatFieldValue(field, values[field.key]))}" maxlength="7" autocomplete="off" spellcheck="false" aria-label="十六进制颜色" />
        </div>`;
      }
      const value = values[field.key];
      return `<div class="color-field-row">
        <label>${escapeHtml(field.label)}</label>
        <input type="range" data-color-model-range="${field.key}" min="${field.min}" max="${field.max}" step="${field.step}" value="${value}" aria-label="${escapeHtml(field.label)} 滑块" />
        <input type="number" data-color-model-value="${field.key}" min="${field.min}" max="${field.max}" step="${field.step}" value="${formatFieldValue(field, value)}" inputmode="decimal" aria-label="${escapeHtml(field.label)} 数值" />
        <span class="color-field-unit">${escapeHtml(field.suffix || '')}</span>
      </div>`;
    })
    .join('');
}

export function buildColorPickerModalHtml({ color = '#000000', model = 'hex', label = '' } = {}) {
  const rgb = hexToRgb(color);
  const activeModel = colorModelDefinition(model).id;
  const modelButtons = COLOR_MODEL_DEFINITIONS.map(
    (entry) =>
      `<button type="button" class="color-model-tab${entry.id === activeModel ? ' is-active' : ''}" data-color-model="${entry.id}" aria-pressed="${entry.id === activeModel}">${entry.label}</button>`,
  ).join('');
  return `
    <div class="modal-backdrop" data-modal-backdrop>
      <div class="modal color-picker-modal" role="dialog" aria-modal="true" aria-labelledby="colorPickerTitle">
        <div class="modal-head">
          <div>
            <div class="eyebrow">COLOR STUDIO</div>
            <h2 id="colorPickerTitle">调色盘</h2>
            <p>${label ? `正在调整：<b>${escapeHtml(label)}</b>。` : ''}拖动色谱或切换颜色模型，也可以直接从预览画布取色。</p>
          </div>
          <button type="button" class="icon-btn" data-action="close-modal" aria-label="关闭" title="关闭">${icon('x', 18)}</button>
        </div>
        <div class="modal-body color-picker-body">
          <div class="color-picker-top">
            <div class="color-spectrum-wrap">
              <canvas class="color-spectrum" width="${SPECTRUM_WIDTH}" height="${SPECTRUM_HEIGHT}" aria-label="颜色饱和度与明度色谱"></canvas>
              <span class="color-spectrum-marker" data-color-marker></span>
            </div>
            <div class="color-picker-side">
              <div class="color-picker-preview" data-color-preview style="--swatch-color:${normalizeHex(color)}"><span></span></div>
              <code class="color-picker-hex" data-color-hex>${normalizeHex(color)}</code>
              <button type="button" class="color-picker-pick" data-color-pick-canvas>${icon('eyedropper', 15)}<span>从画布取色</span></button>
            </div>
          </div>
          <div class="color-hue-row">
            <span>色调</span>
            <input class="color-hue-slider" type="range" min="0" max="360" step="1" value="${rgbToHsv(rgb).h}" data-color-hue aria-label="色调" />
            <output data-color-hue-value>${Math.round(rgbToHsv(rgb).h)}°</output>
          </div>
          <div class="color-model-heading"><span>调配方式</span><small>拖动或输入数值</small></div>
          <div class="color-model-tabs" role="group" aria-label="颜色模型">${modelButtons}</div>
          <div class="color-model-fields" data-color-fields>${renderFieldRows(activeModel, rgb)}</div>
          <p class="help color-picker-help">${icon('eyedropper', 13)} 取色器读取预览画布上的实际像素，边框、衬线、背景板和附加元素都可以取色。</p>
        </div>
        <div class="modal-footer color-picker-footer">
          <span class="modal-footer-note">取消或关闭会还原原来的颜色。</span>
          <div class="modal-footer-actions">
            <button type="button" class="btn btn-quiet" data-action="close-modal">取消</button>
            <button type="button" class="btn btn-primary" data-action="color-picker-confirm">确认</button>
          </div>
        </div>
      </div>
    </div>`;
}

/**
 * Mount the interactive parts of the colour palette inside an already-open
 * modal element. The returned controller updates its own DOM and calls
 * `onChange(hex)` for the live application config.
 */
export function mountColorPicker({
  root,
  initialColor = '#000000',
  model = 'hex',
  label = '',
  onChange = () => {},
  onModelChange = () => {},
  onRequestPick = () => {},
} = {}) {
  const modal = root?.querySelector?.('.color-picker-modal');
  if (!modal) return null;
  const spectrum = modal.querySelector('.color-spectrum');
  const marker = modal.querySelector('[data-color-marker]');
  const hueInput = modal.querySelector('[data-color-hue]');
  const hueValue = modal.querySelector('[data-color-hue-value]');
  const modelTabs = modal.querySelector('.color-model-tabs');
  const fields = modal.querySelector('[data-color-fields]');
  const preview = modal.querySelector('[data-color-preview]');
  const hexCode = modal.querySelector('[data-color-hex]');
  const pickButton = modal.querySelector('[data-color-pick-canvas]');
  const spectrumWrap = modal.querySelector('.color-spectrum-wrap');
  const spectrumCtx = spectrum?.getContext('2d');
  const abort = new AbortController();
  const signal = abort.signal;

  let modelId = colorModelDefinition(model).id;
  let rgb = hexToRgb(initialColor);
  let currentHex = rgbToHex(rgb);
  let hue = rgbToHsv(rgb).h;
  let draggingSpectrum = null;

  const onChangeHandler = (event) => {
    // Keep palette events away from the generic modal form handlers.
    if (event.target.closest?.('.color-picker-body')) event.stopPropagation();
  };
  modal.addEventListener('input', onChangeHandler, { signal });
  modal.addEventListener('change', onChangeHandler, { signal });

  function drawSpectrum() {
    if (!spectrumCtx) return;
    const ctx = spectrumCtx;
    const w = spectrum.width;
    const h = spectrum.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = `hsl(${hue} 100% 50%)`;
    ctx.fillRect(0, 0, w, h);
    const horizontal = ctx.createLinearGradient(0, 0, w, 0);
    horizontal.addColorStop(0, '#ffffff');
    horizontal.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = horizontal;
    ctx.fillRect(0, 0, w, h);
    const vertical = ctx.createLinearGradient(0, 0, 0, h);
    vertical.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vertical.addColorStop(1, '#000000');
    ctx.fillStyle = vertical;
    ctx.fillRect(0, 0, w, h);
  }

  function updateSpectrumMarker() {
    const hsv = rgbToHsv(rgb);
    marker.style.left = `${hsv.s * 100}%`;
    marker.style.top = `${(1 - hsv.v) * 100}%`;
    marker.style.setProperty('--marker-color', currentHex);
  }

  function updateModelValues(skipKey = null) {
    const definition = colorModelDefinition(modelId);
    const values = rgbToModelValues(modelId, rgb);
    for (const field of definition.fields) {
      const input = fields.querySelector(`[data-color-model-value="${field.key}"]`);
      if (input && input !== document.activeElement) {
        if (field.text) {
          if (input.value !== values[field.key]) input.value = values[field.key];
        } else {
          input.value = formatFieldValue(field, values[field.key]);
        }
      }
      if (!field.text) {
        const range = fields.querySelector(`[data-color-model-range="${field.key}"]`);
        if (range && range !== document.activeElement) range.value = String(values[field.key]);
      }
      if (field.key === skipKey) {
        // The focused field keeps the user's intermediate typing.
      }
    }
  }

  function updateUi() {
    drawSpectrum();
    updateSpectrumMarker();
    const hsv = rgbToHsv(rgb);
    if (document.activeElement !== hueInput) hueInput.value = String(Math.round(hue));
    hueValue.textContent = `${Math.round(hue)}°`;
    preview.style.setProperty('--swatch-color', currentHex);
    preview.querySelector('span').style.backgroundColor = currentHex;
    hexCode.textContent = currentHex;
    modelTabs.querySelectorAll('[data-color-model]').forEach((button) => {
      const active = button.dataset.colorModel === modelId;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    updateModelValues();
  }

  function applyRgb(nextRgb, { notify = true, skipKey = null } = {}) {
    rgb = {
      r: Math.min(255, Math.max(0, Math.round(Number(nextRgb.r) || 0))),
      g: Math.min(255, Math.max(0, Math.round(Number(nextRgb.g) || 0))),
      b: Math.min(255, Math.max(0, Math.round(Number(nextRgb.b) || 0))),
    };
    currentHex = rgbToHex(rgb);
    const hsv = rgbToHsv(rgb);
    if (hsv.s > 0.0001) hue = hsv.h;
    updateUi();
    if (skipKey) updateModelValues(skipKey);
    if (notify) onChange(currentHex);
  }

  function applyHsv(h, s, v) {
    hue = ((Number(h) % 360) + 360) % 360;
    drawSpectrum();
    applyRgb(hsvToRgb(hue, s, v));
  }

  function setModel(nextModel) {
    const next = colorModelDefinition(nextModel).id;
    if (next === modelId) return;
    modelId = next;
    fields.innerHTML = renderFieldRows(modelId, rgb);
    updateUi();
    onModelChange(modelId);
  }

  function readModelValues() {
    const definition = colorModelDefinition(modelId);
    const values = {};
    for (const field of definition.fields) {
      const input = fields.querySelector(`[data-color-model-value="${field.key}"]`);
      if (!input) continue;
      values[field.key] = field.text ? input.value : Number(input.value);
    }
    return values;
  }

  function applyFields(skipKey = null) {
    const values = readModelValues();
    if (modelId === 'hex') {
      const normalized = normalizeHex(values.hex, '');
      if (!normalized) return;
      applyRgb(hexToRgb(normalized), { skipKey });
      return;
    }
    const definition = colorModelDefinition(modelId);
    for (const field of definition.fields) {
      const value = Number(values[field.key]);
      if (!Number.isFinite(value)) return;
      values[field.key] = Math.min(field.max, Math.max(field.min, value));
    }
    applyRgb(modelValuesToRgb(modelId, values), { skipKey });
  }

  function spectrumPoint(event) {
    const rect = spectrumWrap.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const saturation = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const value = 1 - Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    return { s: saturation, v: value };
  }

  function updateSpectrumPointer(event) {
    const point = spectrumPoint(event);
    if (!point) return;
    applyHsv(hue, point.s, point.v);
  }

  modal.addEventListener('pointerdown', (event) => {
    if (event.target.closest('.color-spectrum-wrap')) {
      draggingSpectrum = event.pointerId;
      spectrumWrap.setPointerCapture?.(event.pointerId);
      updateSpectrumPointer(event);
      updateUi();
      event.preventDefault();
    }
  }, { signal });
  modal.addEventListener('pointermove', (event) => {
    if (draggingSpectrum === event.pointerId) {
      updateSpectrumPointer(event);
      updateUi();
      event.preventDefault();
    }
  }, { signal });
  modal.addEventListener('pointerup', (event) => {
    if (draggingSpectrum === event.pointerId) draggingSpectrum = null;
  }, { signal });
  modal.addEventListener('pointercancel', () => {
    draggingSpectrum = null;
  }, { signal });

  hueInput.addEventListener('input', () => {
    hue = Number(hueInput.value) || 0;
    const hsv = rgbToHsv(rgb);
    drawSpectrum();
    applyRgb(hsvToRgb(hue, hsv.s, hsv.v));
    updateUi();
  }, { signal });

  modelTabs.addEventListener('click', (event) => {
    const button = event.target.closest('[data-color-model]');
    if (!button) return;
    event.stopPropagation();
    setModel(button.dataset.colorModel);
  }, { signal });

  fields.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (target.dataset.colorModelRange) {
      const key = target.dataset.colorModelRange;
      const numberInput = fields.querySelector(`[data-color-model-value="${key}"]`);
      if (numberInput) numberInput.value = target.value;
      applyFields(key);
    } else if (target.dataset.colorModelValue) {
      if (modelId === 'hex') {
        if (!/^#?[0-9a-fA-F]{3}$/.test(target.value) && !/^#?[0-9a-fA-F]{6}$/.test(target.value)) return;
        applyFields('hex');
      } else {
        applyFields(target.dataset.colorModelValue);
      }
    }
  }, { signal });

  fields.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (modelId === 'hex') {
      const normalized = normalizeHex(target.value, '');
      if (!normalized) return;
      target.value = normalized;
      applyRgb(hexToRgb(normalized));
      return;
    }
    const definition = colorModelDefinition(modelId);
    const field = definition.fields.find(
      (entry) => entry.key === target.dataset.colorModelValue,
    );
    if (field && !field.text) {
      const number = Number(target.value);
      if (Number.isFinite(number)) {
        target.value = formatFieldValue(
          field,
          Math.min(field.max, Math.max(field.min, number)),
        );
      }
    }
    applyFields(target.dataset.colorModelValue || null);
  }, { signal });

  pickButton.addEventListener('click', (event) => {
    event.stopPropagation();
    onRequestPick(controller);
  }, { signal });

  function setColor(color) {
    const normalized = normalizeHex(color, currentHex);
    applyRgb(hexToRgb(normalized));
  }

  const controller = {
    setColor,
    getColor: () => currentHex,
    destroy() {
      abort.abort();
    },
  };

  updateUi();
  return controller;
}
