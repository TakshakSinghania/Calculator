# OmniCalc · Web Application Calculator

![OmniCalc Badge](https://img.shields.io/badge/OmniCalc-Web%20App-8b5cf6?style=for-the-badge&logo=javascript&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)

**OmniCalc** is a modern, feature-rich web-based calculator designed with a sleek glassmorphic user interface, ambient cyber grid animations, synthesized audio feedback, calculation history tracking, and five powerful math modes.

---

## 🌐 Live Web Demo

You can access and run the calculator directly in your browser:
- **Live Demo Link**: [https://takshaksinghania.github.io/Calculator/](https://takshaksinghania.github.io/Calculator/)

---

## ✨ Features & Modes

### 1. 🔢 Standard Mode
- Full support for basic arithmetic ($+$, $-$, $\times$, $\div$), percentages ($\%$), negate ($\pm$), reciprocal ($1/x$), square ($x^2$), square root ($\sqrt{x}$), backspace, and parentheses.
- Complete Memory registers: `MC`, `MR`, `M+`, `M-`, `MS`.

### 2. 🧪 Scientific Mode
- **Trigonometry**: $\sin, \cos, \tan$, $\sin^{-1}, \cos^{-1}, \tan^{-1}$, hyperbolic trig functions.
- **Angle Units**: Toggle between **Degrees (DEG)** and **Radians (RAD)**.
- **Logarithms & Powers**: $\ln$, $\log_{10}$, $x^y$, $10^x$, $e^x$, $y\sqrt{x}$.
- **Constants & Functions**: $\pi$, $e$, Factorials ($n!$), Absolute Value ($|x|$).

### 3. 💻 Programmer Mode
- **Multi-Base Real-time Sync**: Simultaneous conversion across **HEX**, **DEC**, **OCT**, and **BIN**.
- **Interactive Bit Visualizer**: 64-bit toggle layout (toggling any bit updates the numeric value in real-time).
- **Word Length Selection**: 64-bit (QWORD), 32-bit (DWORD), 16-bit (WORD), 8-bit (BYTE).
- **Bitwise Logic**: `AND`, `OR`, `XOR`, `NOT`, `LSH` ($\ll$), `RSH` ($\gg$).

### 4. 🔄 Unit Converter Mode
- Live unit conversion across 6 categories:
  - **Length**: Meters, Kilometers, Centimeters, Millimeters, Miles, Yards, Feet, Inches.
  - **Weight / Mass**: Kilograms, Grams, Milligrams, Pounds, Ounces.
  - **Temperature**: Celsius (°C), Fahrenheit (°F), Kelvin (K).
  - **Area**: Square Meters, Square Kilometers, Square Feet, Acres.
  - **Speed**: m/s, km/h, mph, Knots.
  - **Data Storage**: Bytes, KB, MB, GB, TB.

### 5. 📈 2D Function Grapher
- Interactive 2D Cartesian plane plotter using HTML5 Canvas.
- Plots single-variable mathematical equations ($y = f(x)$) like $y = \sin(x)$, $y = x^2 - 4$, $y = x^3 - 3x$, $y = 1/x$.
- Mouse drag panning, scroll zooming, and live crosshair coordinate inspector $(X, Y)$.

---

## 🎨 UI & UX Highlights

- **Glassmorphic Cyber Aesthetics**: Frosted glass panels (`backdrop-filter`), multi-stop border gradients, and ambient floating color mesh background.
- **3D Tactile Key Physics**: Keys visually press downwards with realistic depth on mouse clicks or physical key presses.
- **Web Audio API Click Feedback**: Synthesizes clean keypress sound clicks with a one-click mute/unmute toggle.
- **Dark & Light Mode Toggle**: Customizable theme saved to `localStorage`.
- **Calculation History Drawer**: Keeps a log of past equations & results with 1-click restore to display and CSV export option.
- **Keyboard Shortcuts**: Complete hotkey support (`0-9`, `.`, `+`, `-`, `*`, `/`, `Enter`/`=`, `Backspace`, `Escape`/`C`, `(`, `)`).

---

## 🚀 Getting Started

### Online Access
Run the app instantly without any installation:
👉 **[https://takshaksinghania.github.io/Calculator/](https://takshaksinghania.github.io/Calculator/)**

### Local Setup
No build steps or dependencies required! Simply clone or download the repo and open `index.html` in any web browser.

```bash
# Clone the repository
git clone https://github.com/TakshakSinghania/Calculator.git

# Open the directory
cd Calculator

# Open index.html directly in your browser
```

---

## 📁 Repository Structure

```
calculator/
├── index.html        # Semantic HTML5 layout & UI components
├── styles.css        # Custom CSS design system, themes & animations
├── script.js        # Core math evaluator, audio engine, grapher & JS logic
└── README.md         # Project documentation
```

---

## 📄 License

This project is licensed under the MIT License — feel free to modify and use!
