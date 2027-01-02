/**
 * OmniCalc Web Application Calculator JavaScript Core
 */

(function () {
  'use strict';

  /* ==========================================================================
     1. STATE MANAGEMENT & STORAGE
     ========================================================================== */
  const state = {
    mode: 'standard', // 'standard', 'scientific', 'programmer', 'converter', 'grapher'
    theme: localStorage.getItem('omni_theme') || 'dark',
    soundEnabled: localStorage.getItem('omni_sound') !== 'false',

    // Display & Math state
    expression: '',
    currentInput: '0',
    lastResult: null,
    isEvaluated: false,
    angleUnit: 'DEG', // 'DEG' or 'RAD'
    is2ndActive: false,
    memory: 0,

    // Programmer Mode state
    progBase: 'DEC', // 'HEX', 'DEC', 'OCT', 'BIN'
    progWordBits: 64, // 64, 32, 16, 8
    progValue: 0n,

    // Converter state
    convCategory: 'length',

    // History state
    history: JSON.parse(localStorage.getItem('omni_history') || '[]')
  };

  /* ==========================================================================
     2. AUDIO ENGINE (Web Audio API Synthesizer)
     ========================================================================== */
  class AudioEngine {
    constructor() {
      this.ctx = null;
    }
    init() {
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();
      }
    }
    playClick(freq = 600, duration = 0.04) {
      if (!state.soundEnabled) return;
      try {
        this.init();
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume();
        }
        if (!this.ctx) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
      } catch (e) {
        // Fallback silently if audio context fails
      }
    }
  }
  const audio = new AudioEngine();

  /* ==========================================================================
     3. MATH ENGINE & EVALUATOR
     ========================================================================== */
  class MathEngine {
    static formatNumber(num) {
      if (typeof num !== 'number' || isNaN(num)) return 'Error';
      if (!isFinite(num)) return num > 0 ? 'Infinity' : '-Infinity';

      // Fix precision floating point issues (e.g. 0.1 + 0.2)
      const cleanNum = parseFloat(num.toFixed(10));

      // Format long decimals or exponential
      if (Math.abs(cleanNum) >= 1e12 || (Math.abs(cleanNum) > 0 && Math.abs(cleanNum) < 1e-7)) {
        return cleanNum.toExponential(6);
      }
      return cleanNum.toString();
    }

    static factorial(n) {
      if (n < 0 || !Number.isInteger(n)) return NaN;
      if (n === 0 || n === 1) return 1;
      let res = 1;
      for (let i = 2; i <= n; i++) {
        res *= i;
        if (res > 1e300) return Infinity;
      }
      return res;
    }

    static evaluate(expr, angleMode = 'DEG') {
      try {
        // Pre-process mathematical symbols
        let sanitize = expr
          .replace(/×/g, '*')
          .replace(/÷/g, '/')
          .replace(/π/g, 'Math.PI')
          .replace(/e/g, 'Math.E');

        const degToRad = (val) => (angleMode === 'DEG' ? (val * Math.PI) / 180 : val);
        const radToDeg = (val) => (angleMode === 'DEG' ? (val * 180) / Math.PI : val);

        // Replace custom mathematical functions
        // Inverse functions go first, because "asin(" also contains "sin("
        sanitize = sanitize.replace(/asin\(([^)]+)\)/g, (_, arg) => `${radToDeg(Math.asin(eval(arg)))}`);
        sanitize = sanitize.replace(/acos\(([^)]+)\)/g, (_, arg) => `${radToDeg(Math.acos(eval(arg)))}`);
        sanitize = sanitize.replace(/atan\(([^)]+)\)/g, (_, arg) => `${radToDeg(Math.atan(eval(arg)))}`);

        sanitize = sanitize.replace(/sin\(([^)]+)\)/g, (_, arg) => `Math.sin(${degToRad(eval(arg))})`);
        sanitize = sanitize.replace(/cos\(([^)]+)\)/g, (_, arg) => `Math.cos(${degToRad(eval(arg))})`);
        sanitize = sanitize.replace(/tan\(([^)]+)\)/g, (_, arg) => `Math.tan(${degToRad(eval(arg))})`);

        sanitize = sanitize.replace(/log\(([^)]+)\)/g, (_, arg) => `Math.log10(${arg})`);
        sanitize = sanitize.replace(/ln\(([^)]+)\)/g, (_, arg) => `Math.log(${arg})`);
        sanitize = sanitize.replace(/sqrt\(([^)]+)\)/g, (_, arg) => `Math.sqrt(${arg})`);
        sanitize = sanitize.replace(/\^/g, '**');

        const result = new Function(`'use strict'; return (${sanitize});`)();
        return result;
      } catch (err) {
        return NaN;
      }
    }
  }

  /* ==========================================================================
     4. UI CONTROLLER (DOM Elements & Binds)
     ========================================================================== */
  const elements = {
    // Top Bar
    soundToggle: document.getElementById('soundToggle'),
    soundIcon: document.getElementById('soundIcon'),
    themeToggle: document.getElementById('themeToggle'),
    themeIcon: document.getElementById('themeIcon'),
    shortcutToggle: document.getElementById('shortcutToggle'),
    historyToggle: document.getElementById('historyToggle'),

    // Mode Tabs
    modeTabs: document.querySelectorAll('.mode-tab'),
    modePanels: {
      standard: document.getElementById('modeStandard'),
      scientific: document.getElementById('modeScientific'),
      programmer: document.getElementById('modeProgrammer'),
      converter: document.getElementById('modeConverter'),
      grapher: document.getElementById('modeGrapher')
    },

    // Display
    displayBox: document.getElementById('displayBox'),
    displayExpression: document.getElementById('displayExpression'),
    mainDisplay: document.getElementById('mainDisplay'),
    memoryBadge: document.getElementById('memoryBadge'),
    angleBadge: document.getElementById('angleBadge'),

    // Programmer Elements
    baseCards: document.querySelectorAll('.base-card'),
    valHEX: document.getElementById('valHEX'),
    valDEC: document.getElementById('valDEC'),
    valOCT: document.getElementById('valOCT'),
    valBIN: document.getElementById('valBIN'),
    wordBtns: document.querySelectorAll('.word-btn'),
    bitGrid: document.getElementById('bitGrid'),

    // Converter Elements
    convCategory: document.getElementById('convCategory'),
    convFromUnit: document.getElementById('convFromUnit'),
    convToUnit: document.getElementById('convToUnit'),
    convInputVal: document.getElementById('convInputVal'),
    convOutputVal: document.getElementById('convOutputVal'),
    convSwap: document.getElementById('convSwap'),
    convFormulaText: document.getElementById('convFormulaText'),

    // Grapher Elements
    graphExpression: document.getElementById('graphExpression'),
    graphPreset: document.getElementById('graphPreset'),
    graphReset: document.getElementById('graphReset'),
    graphCanvas: document.getElementById('graphCanvas'),
    graphCoords: document.getElementById('graphCoords'),

    // History Drawer
    historyDrawer: document.getElementById('historyDrawer'),
    historyClose: document.getElementById('historyClose'),
    historyList: document.getElementById('historyList'),
    historyClear: document.getElementById('historyClear'),
    historyExport: document.getElementById('historyExport'),

    // Modal
    shortcutModal: document.getElementById('shortcutModal'),
    modalClose: document.getElementById('modalClose'),

    // Toast
    toastContainer: document.getElementById('toastContainer')
  };

  /* ==========================================================================
     5. CALCULATOR INPUT LOGIC
     ========================================================================== */
  function drawDisplay() {
    elements.displayExpression.textContent = state.expression;
    elements.mainDisplay.textContent = state.currentInput;

    const len = state.currentInput.length;
    if (len > 14) elements.mainDisplay.style.fontSize = '1.8rem';
    else if (len > 9) elements.mainDisplay.style.fontSize = '2.4rem';
    else elements.mainDisplay.style.fontSize = '3.2rem';

    if (state.memory !== 0) elements.memoryBadge.classList.add('active');
    else elements.memoryBadge.classList.remove('active');
  }

  function updateDisplay() {
    drawDisplay();
    if (state.mode === 'programmer') updateProgrammerBases();
  }

  function handleDigit(digit) {
    audio.playClick(720);
    animateKeypress(digit, 'digit');

    if (state.isEvaluated) {
      state.currentInput = digit;
      state.expression = '';
      state.isEvaluated = false;
    } else {
      if (state.currentInput === '0' || state.currentInput === 'Error') {
        state.currentInput = digit;
      } else {
        state.currentInput += digit;
      }
    }
    updateDisplay();
  }

  function handleAction(action) {
    audio.playClick(500);
    animateKeypress(action, 'action');

    switch (action) {
      case 'clear':
        state.currentInput = '0';
        state.expression = '';
        state.isEvaluated = false;
        break;

      case 'ce':
        state.currentInput = '0';
        break;

      case 'backspace':
        if (state.isEvaluated) {
          state.expression = '';
          state.isEvaluated = false;
        } else if (state.currentInput.length > 1) {
          state.currentInput = state.currentInput.slice(0, -1);
          if (state.currentInput === '-' || state.currentInput === '') state.currentInput = '0';
        } else {
          state.currentInput = '0';
        }
        break;

      case 'decimal':
        if (state.isEvaluated) {
          state.currentInput = '0.';
          state.expression = '';
          state.isEvaluated = false;
        } else if (!state.currentInput.includes('.')) {
          state.currentInput += '.';
        }
        break;

      case 'negate':
        if (state.currentInput !== '0' && state.currentInput !== 'Error') {
          if (state.currentInput.startsWith('-')) state.currentInput = state.currentInput.slice(1);
          else state.currentInput = '-' + state.currentInput;
        }
        break;

      case 'add':
      case 'subtract':
      case 'multiply':
      case 'divide':
        const opMap = { add: '+', subtract: '-', multiply: '×', divide: '÷' };
        appendOperator(opMap[action]);
        break;

      case 'percent':
        const val = parseFloat(state.currentInput);
        if (!isNaN(val)) state.currentInput = MathEngine.formatNumber(val / 100);
        break;

      case 'sqrt':
        applyUnaryMath((n) => Math.sqrt(n), 'sqrt');
        break;

      case 'square':
        applyUnaryMath((n) => n * n, 'sqr');
        break;

      case 'reciprocal':
        applyUnaryMath((n) => 1 / n, '1/');
        break;

      case 'fact':
        applyUnaryMath((n) => MathEngine.factorial(n), 'fact');
        break;

      case 'abs':
        applyUnaryMath((n) => Math.abs(n), 'abs');
        break;

      case 'paren-open':
        if (state.isEvaluated) {
          state.expression = '(';
          state.isEvaluated = false;
        } else if (state.currentInput === '0' && !state.expression.endsWith(')')) state.expression += '(';
        else state.expression = takeInput() + ' × (';
        state.currentInput = '0';
        break;

      case 'paren-close':
        // Ignore a closing bracket that has nothing to close
        if (state.isEvaluated || state.expression.split('(').length <= state.expression.split(')').length) break;
        state.expression = takeInput() + ')';
        state.currentInput = '0';
        break;

      case 'const-pi':
        state.currentInput = Math.PI.toString();
        break;

      case 'const-e':
        state.currentInput = Math.E.toString();
        break;

      case 'toggle-deg':
        state.angleUnit = state.angleUnit === 'DEG' ? 'RAD' : 'DEG';
        elements.angleBadge.textContent = state.angleUnit;
        showToast(`Angle unit set to ${state.angleUnit}`);
        break;

      case 'toggle-2nd':
        state.is2ndActive = !state.is2ndActive;
        const btn2nd = document.getElementById('btn2nd');
        if (btn2nd) btn2nd.classList.toggle('active', state.is2ndActive);
        update2ndKeys();
        break;

      case 'equals':
        evaluateCurrent();
        break;

      case 'mc':
        state.memory = 0;
        showToast('Memory Cleared');
        break;
      case 'mr':
        state.currentInput = state.memory.toString();
        break;
      case 'm-plus':
        state.memory += parseFloat(state.currentInput) || 0;
        showToast(`M+ = ${state.memory}`);
        break;
      case 'm-minus':
        state.memory -= parseFloat(state.currentInput) || 0;
        showToast(`M- = ${state.memory}`);
        break;
      case 'ms':
        state.memory = parseFloat(state.currentInput) || 0;
        showToast(`Stored ${state.memory} in Memory`);
        break;
    }
    updateDisplay();
  }

  function animateKeypress(val, type) {
    let query = '';
    if (type === 'digit') query = `[data-digit="${val}"]`;
    else query = `[data-action="${val}"]`;

    const btn = document.querySelector(query);
    if (btn) {
      btn.classList.add('pressed');
      setTimeout(() => btn.classList.remove('pressed'), 120);
    }
  }

  // The expression so far, including the number on the display
  function takeInput() {
    if (state.isEvaluated) return state.currentInput;
    if (!state.expression.endsWith(')')) return state.expression + state.currentInput;
    // After a closing bracket, 0 means that nothing has been typed yet
    return state.currentInput === '0' ? state.expression : state.expression + ' × ' + state.currentInput;
  }

  function appendOperator(op) {
    state.expression = takeInput() + ' ' + op + ' ';
    state.isEvaluated = false;
    state.currentInput = '0';
  }

  function applyUnaryMath(func, fnLabel) {
    const num = parseFloat(state.currentInput);
    if (isNaN(num)) return;
    const res = func(num);
    const formatted = MathEngine.formatNumber(res);
    state.expression = `${fnLabel}(${state.currentInput})`;
    state.currentInput = formatted;
    state.isEvaluated = true;
    addHistoryItem(state.expression, formatted);
  }

  function evaluateCurrent() {
    let fullExpr = takeInput();
    if (!fullExpr.trim()) return;

    const res = MathEngine.evaluate(fullExpr, state.angleUnit);
    const formatted = MathEngine.formatNumber(res);

    if (formatted !== 'Error') addHistoryItem(fullExpr, formatted);

    state.expression = fullExpr + ' =';
    state.currentInput = formatted;
    state.isEvaluated = true;
  }

  function update2ndKeys() {
    const sciButtons = document.querySelectorAll('.sci-fn');
    sciButtons.forEach((btn) => {
      const fn1 = btn.dataset.fn;
      const fn2 = btn.dataset.fn2;
      btn.textContent = state.is2ndActive && fn2 ? fn2 : fn1;
    });
  }

  /* ==========================================================================
     6. PROGRAMMER MODE CONTROLLER
     ========================================================================== */
  function initBitGrid() {
    elements.bitGrid.innerHTML = '';
    for (let r = 3; r >= 0; r--) {
      const row = document.createElement('div');
      row.className = 'bit-row';

      const highBitLabel = (r + 1) * 16 - 1;
      const lowBitLabel = r * 16;

      const groupContainer = document.createElement('div');
      groupContainer.className = 'bit-group';

      for (let b = highBitLabel; b >= lowBitLabel; b--) {
        const box = document.createElement('div');
        box.className = 'bit-box';
        box.dataset.bit = b;
        box.textContent = '0';
        box.addEventListener('click', () => toggleBit(b));
        groupContainer.appendChild(box);
      }

      row.appendChild(groupContainer);
      elements.bitGrid.appendChild(row);
    }
  }

  function toggleBit(bitIdx) {
    audio.playClick(650);
    const mask = 1n << BigInt(bitIdx);
    state.progValue ^= mask;
    syncFromProgVal();
  }

  function syncFromProgVal() {
    const maskMap = { 64: 0xffffffffffffffffn, 32: 0xffffffffn, 16: 0xffffn, 8: 0xffn };
    const mask = maskMap[state.progWordBits];
    state.progValue &= mask;

    const val = state.progValue;
    elements.valHEX.textContent = val.toString(16).toUpperCase();
    elements.valDEC.textContent = val.toString(10);
    elements.valOCT.textContent = val.toString(8);
    elements.valBIN.textContent = val.toString(2).padStart(state.progWordBits, '0');

    const boxes = elements.bitGrid.querySelectorAll('.bit-box');
    boxes.forEach((box) => {
      const bit = parseInt(box.dataset.bit, 10);
      const isSet = (val & (1n << BigInt(bit))) !== 0n;
      box.classList.toggle('on', isSet);
      box.textContent = isSet ? '1' : '0';
    });

    if (state.progBase === 'HEX') state.currentInput = elements.valHEX.textContent;
    if (state.progBase === 'DEC') state.currentInput = elements.valDEC.textContent;
    if (state.progBase === 'OCT') state.currentInput = elements.valOCT.textContent;
    if (state.progBase === 'BIN') state.currentInput = elements.valBIN.textContent;
    drawDisplay();
  }

  function updateProgrammerBases() {
    try {
      let rawStr = state.currentInput.trim();
      let n = 0n;
      if (state.progBase === 'HEX') n = BigInt('0x' + (rawStr || '0'));
      else if (state.progBase === 'OCT') n = BigInt('0o' + (rawStr || '0'));
      else if (state.progBase === 'BIN') n = BigInt('0b' + (rawStr || '0'));
      else n = BigInt(rawStr || '0');
      state.progValue = n;
      syncFromProgVal();
    } catch (e) {}
  }

  /* ==========================================================================
     7. UNIT CONVERTER CONTROLLER
     ========================================================================== */
  const unitData = {
    length: {
      name: 'Length',
      units: {
        m: { label: 'Meter (m)', ratio: 1 },
        km: { label: 'Kilometer (km)', ratio: 1000 },
        cm: { label: 'Centimeter (cm)', ratio: 0.01 },
        mm: { label: 'Millimeter (mm)', ratio: 0.001 },
        mi: { label: 'Mile (mi)', ratio: 1609.344 },
        yd: { label: 'Yard (yd)', ratio: 0.9144 },
        ft: { label: 'Foot (ft)', ratio: 0.3048 },
        in: { label: 'Inch (in)', ratio: 0.0254 }
      }
    },
    weight: {
      name: 'Weight / Mass',
      units: {
        kg: { label: 'Kilogram (kg)', ratio: 1 },
        g: { label: 'Gram (g)', ratio: 0.001 },
        mg: { label: 'Milligram (mg)', ratio: 0.000001 },
        lb: { label: 'Pound (lb)', ratio: 0.45359237 },
        oz: { label: 'Ounce (oz)', ratio: 0.028349523 }
      }
    },
    temperature: {
      name: 'Temperature',
      custom: true,
      units: {
        c: { label: 'Celsius (°C)' },
        f: { label: 'Fahrenheit (°F)' },
        k: { label: 'Kelvin (K)' }
      }
    },
    area: {
      name: 'Area',
      units: {
        sqm: { label: 'Square Meter (m²)', ratio: 1 },
        sqkm: { label: 'Square Kilometer (km²)', ratio: 1e6 },
        sqft: { label: 'Square Foot (ft²)', ratio: 0.092903 },
        acre: { label: 'Acre', ratio: 4046.856 }
      }
    },
    speed: {
      name: 'Speed',
      units: {
        mps: { label: 'Meters / second (m/s)', ratio: 1 },
        kph: { label: 'Kilometers / hour (km/h)', ratio: 0.277778 },
        mph: { label: 'Miles / hour (mph)', ratio: 0.44704 },
        knot: { label: 'Knot', ratio: 0.514444 }
      }
    },
    data: {
      name: 'Data Storage',
      units: {
        b: { label: 'Byte (B)', ratio: 1 },
        kb: { label: 'Kilobyte (KB)', ratio: 1024 },
        mb: { label: 'Megabyte (MB)', ratio: 1048576 },
        gb: { label: 'Gigabyte (GB)', ratio: 1073741824 },
        tb: { label: 'Terabyte (TB)', ratio: 1099511627776 }
      }
    }
  };

  function initConverter() {
    populateConverterUnits();
    elements.convCategory.addEventListener('change', () => {
      state.convCategory = elements.convCategory.value;
      populateConverterUnits();
      convertUnits();
    });
    elements.convFromUnit.addEventListener('change', convertUnits);
    elements.convToUnit.addEventListener('change', convertUnits);
    elements.convInputVal.addEventListener('input', convertUnits);
    elements.convSwap.addEventListener('click', () => {
      audio.playClick(600);
      const tmp = elements.convFromUnit.value;
      elements.convFromUnit.value = elements.convToUnit.value;
      elements.convToUnit.value = tmp;
      convertUnits();
    });
  }

  function populateConverterUnits() {
    const cat = unitData[elements.convCategory.value] || unitData.length;
    elements.convFromUnit.innerHTML = '';
    elements.convToUnit.innerHTML = '';

    Object.keys(cat.units).forEach((key) => {
      const opt1 = new Option(cat.units[key].label, key);
      const opt2 = new Option(cat.units[key].label, key);
      elements.convFromUnit.add(opt1);
      elements.convToUnit.add(opt2);
    });

    if (elements.convToUnit.options.length > 1) elements.convToUnit.selectedIndex = 1;
  }

  function convertUnits() {
    const val = parseFloat(elements.convInputVal.value) || 0;
    const catKey = elements.convCategory.value;
    const cat = unitData[catKey];
    const fromKey = elements.convFromUnit.value;
    const toKey = elements.convToUnit.value;

    let res = 0;
    if (catKey === 'temperature') {
      res = convertTemp(val, fromKey, toKey);
    } else {
      const fromRatio = cat.units[fromKey]?.ratio || 1;
      const toRatio = cat.units[toKey]?.ratio || 1;
      res = (val * fromRatio) / toRatio;
    }

    elements.convOutputVal.value = MathEngine.formatNumber(res);
    elements.convFormulaText.textContent = `${val} ${cat.units[fromKey]?.label || ''} = ${elements.convOutputVal.value} ${cat.units[toKey]?.label || ''}`;
  }

  function convertTemp(v, from, to) {
    if (from === to) return v;
    let celsius = v;
    if (from === 'f') celsius = (v - 32) * (5 / 9);
    if (from === 'k') celsius = v - 273.15;

    if (to === 'c') return celsius;
    if (to === 'f') return celsius * (9 / 5) + 32;
    if (to === 'k') return celsius + 273.15;
    return celsius;
  }

  /* ==========================================================================
     8. FUNCTION GRAPHER CANVAS PLOTTER
     ========================================================================== */
  class FunctionGrapher {
    constructor(canvas, inputExpr) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.inputExpr = inputExpr;
      this.zoom = 45;
      this.originX = canvas.width / 2;
      this.originY = canvas.height / 2;
      this.isDragging = false;
      this.dragStart = { x: 0, y: 0 };
    }

    init() {
      this.resize();
      window.addEventListener('resize', () => this.resize());
      this.bindEvents();
      this.draw();
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.canvas.width = rect.width;
      this.canvas.height = rect.height;
      this.originX = this.canvas.width / 2;
      this.originY = this.canvas.height / 2;
      this.draw();
    }

    bindEvents() {
      this.canvas.addEventListener('mousedown', (e) => {
        this.isDragging = true;
        this.dragStart = { x: e.clientX - this.originX, y: e.clientY - this.originY };
      });
      window.addEventListener('mouseup', () => (this.isDragging = false));
      this.canvas.addEventListener('mousemove', (e) => {
        if (this.isDragging) {
          this.originX = e.clientX - this.dragStart.x;
          this.originY = e.clientY - this.dragStart.y;
          this.draw();
        }
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const mathX = (mouseX - this.originX) / this.zoom;
        const mathY = -(mouseY - this.originY) / this.zoom;
        elements.graphCoords.textContent = `X: ${mathX.toFixed(2)} | Y: ${mathY.toFixed(2)}`;
      });

      this.canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const zoomFactor = e.deltaY < 0 ? 1.15 : 0.85;
        this.zoom *= zoomFactor;
        this.zoom = Math.max(5, Math.min(500, this.zoom));
        this.draw();
      });
    }

    draw() {
      const w = this.canvas.width;
      const h = this.canvas.height;
      this.ctx.clearRect(0, 0, w, h);

      this.drawGrid(w, h);
      this.drawAxes(w, h);

      const expr = elements.graphExpression.value.trim();
      if (expr) this.plotFunction(expr, w);
    }

    drawGrid(w, h) {
      this.ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue('--border-glass') || 'rgba(255,255,255,0.1)';
      this.ctx.lineWidth = 0.6;

      const step = this.zoom;
      for (let x = this.originX % step; x < w; x += step) {
        this.ctx.beginPath();
        this.ctx.moveTo(x, 0);
        this.ctx.lineTo(x, h);
        this.ctx.stroke();
      }
      for (let y = this.originY % step; y < h; y += step) {
        this.ctx.beginPath();
        this.ctx.moveTo(0, y);
        this.ctx.lineTo(w, y);
        this.ctx.stroke();
      }
    }

    drawAxes(w, h) {
      this.ctx.strokeStyle = '#c084fc';
      this.ctx.lineWidth = 2;

      this.ctx.beginPath();
      this.ctx.moveTo(0, this.originY);
      this.ctx.lineTo(w, this.originY);
      this.ctx.stroke();

      this.ctx.beginPath();
      this.ctx.moveTo(this.originX, 0);
      this.ctx.lineTo(this.originX, h);
      this.ctx.stroke();
    }

    plotFunction(rawExpr, w) {
      this.ctx.strokeStyle = '#38bdf8';
      this.ctx.lineWidth = 3;
      this.ctx.shadowColor = 'rgba(56, 189, 248, 0.6)';
      this.ctx.shadowBlur = 10;
      this.ctx.beginPath();

      let isPlotting = false;

      for (let pixelX = 0; pixelX < w; pixelX += 2) {
        const mathX = (pixelX - this.originX) / this.zoom;
        let mathY = NaN;

        try {
          let sanitized = rawExpr
            .replace(/x/g, `(${mathX})`)
            .replace(/sin/g, 'Math.sin')
            .replace(/cos/g, 'Math.cos')
            .replace(/tan/g, 'Math.tan')
            .replace(/sqrt/g, 'Math.sqrt')
            .replace(/\^/g, '**');
          mathY = eval(sanitized);
        } catch (e) {
          mathY = NaN;
        }

        if (!isNaN(mathY) && isFinite(mathY)) {
          const pixelY = this.originY - mathY * this.zoom;
          if (!isPlotting) {
            this.ctx.moveTo(pixelX, pixelY);
            isPlotting = true;
          } else {
            this.ctx.lineTo(pixelX, pixelY);
          }
        } else {
          isPlotting = false;
        }
      }
      this.ctx.stroke();
      this.ctx.shadowBlur = 0; // Reset shadow
    }
  }

  let grapherInstance = null;

  /* ==========================================================================
     9. HISTORY MANAGEMENT
     ========================================================================== */
  function addHistoryItem(expr, res) {
    state.history.unshift({ expr, res, timestamp: new Date().toLocaleTimeString() });
    if (state.history.length > 30) state.history.pop();
    localStorage.setItem('omni_history', JSON.stringify(state.history));
    renderHistory();
  }

  function renderHistory() {
    if (state.history.length === 0) {
      elements.historyList.innerHTML = '<div class="history-empty">No calculations yet.</div>';
      return;
    }

    elements.historyList.innerHTML = '';
    state.history.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'history-item';
      card.innerHTML = `
        <div class="history-expr">${item.expr}</div>
        <div class="history-res">${item.res}</div>
      `;
      card.addEventListener('click', () => {
        audio.playClick(600);
        state.currentInput = item.res;
        updateDisplay();
        elements.historyDrawer.classList.remove('open');
        showToast('Restored calculation result');
      });
      elements.historyList.appendChild(card);
    });
  }

  /* ==========================================================================
     10. THEME, TOAST, & EVENT LISTENERS
     ========================================================================== */
  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    elements.themeIcon.textContent = theme === 'dark' ? '🌙' : '☀️';
    localStorage.setItem('omni_theme', theme);
  }

  function showToast(msg) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = msg;
    elements.toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }

  function bindEvents() {
    elements.themeToggle.addEventListener('click', () => {
      audio.playClick(800);
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });

    elements.soundToggle.addEventListener('click', () => {
      state.soundEnabled = !state.soundEnabled;
      elements.soundIcon.textContent = state.soundEnabled ? '🔊' : '🔇';
      localStorage.setItem('omni_sound', state.soundEnabled);
      showToast(state.soundEnabled ? 'Sound Enabled' : 'Sound Muted');
    });

    elements.historyToggle.addEventListener('click', () => elements.historyDrawer.classList.add('open'));
    elements.historyClose.addEventListener('click', () => elements.historyDrawer.classList.remove('open'));
    elements.historyClear.addEventListener('click', () => {
      state.history = [];
      localStorage.removeItem('omni_history');
      renderHistory();
      showToast('History Cleared');
    });
    elements.historyExport.addEventListener('click', () => {
      if (state.history.length === 0) return;
      const csv = 'Timestamp,Expression,Result\n' + state.history.map((h) => `"${h.timestamp}","${h.expr}","${h.res}"`).join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'omnicalc_history.csv';
      a.click();
    });

    elements.shortcutToggle.addEventListener('click', () => elements.shortcutModal.classList.add('open'));
    elements.modalClose.addEventListener('click', () => elements.shortcutModal.classList.remove('open'));
    elements.shortcutModal.addEventListener('click', (e) => {
      if (e.target === elements.shortcutModal) elements.shortcutModal.classList.remove('open');
    });

    elements.modeTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        audio.playClick(650);
        elements.modeTabs.forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');

        state.mode = tab.dataset.mode;
        Object.keys(elements.modePanels).forEach((modeKey) => {
          elements.modePanels[modeKey].style.display = modeKey === state.mode ? (modeKey === 'standard' || modeKey === 'scientific' ? 'grid' : 'flex') : 'none';
        });

        if (state.mode === 'converter' || state.mode === 'grapher') {
          elements.displayBox.style.display = 'none';
        } else {
          elements.displayBox.style.display = 'flex';
        }

        if (state.mode === 'grapher') {
          if (!grapherInstance) {
            grapherInstance = new FunctionGrapher(elements.graphCanvas, elements.graphExpression);
            grapherInstance.init();
          } else {
            grapherInstance.resize();
          }
        }
      });
    });

    document.querySelectorAll('.calc-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const digit = btn.dataset.digit;
        const action = btn.dataset.action;
        const fn = (state.is2ndActive && btn.dataset.fn2) || btn.dataset.fn;
        const prog = btn.dataset.prog;

        if (digit !== undefined) handleDigit(digit);
        if (action !== undefined) handleAction(action);

        if (fn) {
          audio.playClick(550);
          state.currentInput = `${fn}(${state.currentInput})`;
          updateDisplay();
        }

        if (prog) {
          audio.playClick(550);
          showToast(`Bitwise ${prog} operation ready`);
        }
      });
    });

    elements.graphExpression.addEventListener('input', () => {
      if (grapherInstance) grapherInstance.draw();
    });
    elements.graphPreset.addEventListener('change', () => {
      if (elements.graphPreset.value) {
        elements.graphExpression.value = elements.graphPreset.value;
        if (grapherInstance) grapherInstance.draw();
      }
    });
    elements.graphReset.addEventListener('click', () => {
      if (grapherInstance) {
        grapherInstance.zoom = 45;
        grapherInstance.originX = elements.graphCanvas.width / 2;
        grapherInstance.originY = elements.graphCanvas.height / 2;
        grapherInstance.draw();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;

      if (e.key >= '0' && e.key <= '9') handleDigit(e.key);
      else if (e.key === '.') handleAction('decimal');
      else if (e.key === '+') handleAction('add');
      else if (e.key === '-') handleAction('subtract');
      else if (e.key === '*') handleAction('multiply');
      else if (e.key === '/') {
        e.preventDefault();
        handleAction('divide');
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleAction('equals');
      } else if (e.key === 'Backspace') handleAction('backspace');
      else if (e.key === 'Escape' || e.key.toLowerCase() === 'c') handleAction('clear');
      else if (e.key === '(') handleAction('paren-open');
      else if (e.key === ')') handleAction('paren-close');
      else if (e.key === '%') handleAction('percent');
    });
  }

  function init() {
    applyTheme(state.theme);
    initBitGrid();
    initConverter();
    bindEvents();
    renderHistory();
    updateDisplay();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
