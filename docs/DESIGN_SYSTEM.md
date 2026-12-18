# QuizGenius AI — UI Design System

## 1. Brand & Visual Direction
- **Aesthetic**: Modern AI EdTech SaaS (clean white surfaces, crisp slate typography, vibrant indigo-to-violet gradients, soft glass/elevated cards, zero clutter).
- **Personality**: Intelligent, trustworthy, focused, encouraging.

---

## 2. Color Palette

### Brand & Accent Colors
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--color-primary-50` | `#EEF2FF` | Subtle active nav backgrounds, tinted badges |
| `--color-primary-100` | `#E0E7FF` | Hover pills, soft icon containers |
| `--color-primary-500` | `#6366F1` | Secondary buttons, chart accents, focus rings |
| `--color-primary-600` | `#4F46E5` | Primary brand indigo, links, active borders |
| `--color-primary-700` | `#4338CA` | Primary button hover states |
| `--color-violet-500` | `#8B5CF6` | AI badges, gradient end-stops |
| `--color-violet-600` | `#7C3AED` | Purple accent highlights, secondary CTA gradients |

### Gradients
- **Hero / Primary CTA Gradient**: `linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)`
- **Subtle Surface Wash**: `linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 60%, #EEF2FF 100%)`
- **AI Processing Glow**: `linear-gradient(135deg, rgba(99,102,241,0.12) 0%, rgba(139,92,246,0.12) 100%)`

### Neutrals (Light Mode Core)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F8FAFC` | Main app background behind cards |
| `--bg-surface` | `#FFFFFF` | Cards, modals, sidebar, topbar |
| `--bg-subtle` | `#F1F5F9` | Inputs, skeleton loaders, secondary chips |
| `--border-default` | `#E2E8F0` | 1px card borders and dividers |
| `--border-focus` | `#6366F1` | Active input / card focus ring |
| `--text-primary` | `#0F172A` | Headings, key metrics, primary copy |
| `--text-secondary` | `#475569` | Body text, descriptions, table cells |
| `--text-muted` | `#94A3B8` | Placeholders, timestamps, captions |

### Semantic Status Colors
| Role | Text / Icon | Soft Background | Border |
| :--- | :--- | :--- | :--- |
| **Success (Correct / High Score)** | `#059669` | `#ECFDF5` | `#A7F3D0` |
| **Warning (Medium / Partial Credit)** | `#D97706` | `#FFFBEB` | `#FDE68A` |
| **Error (Incorrect / Validation Fail)** | `#DC2626` | `#FEF2F2` | `#FECACA` |
| **Info (NLP Stage / Tip)** | `#4F46E5` | `#EEF2FF` | `#C7D2FE` |

---

## 3. Typography
- **Primary Sans Font**: `Plus Jakarta Sans`, `Inter`, system-ui, sans-serif
- **Monospace (Timers, Scores, Code/IDs)**: `JetBrains Mono`, monospace

### Type Scale
| Role | Size / Line Height | Weight | Tracking |
| :--- | :--- | :--- | :--- |
| **Display Hero** | `48px / 1.1` (mobile `34px`) | `800` | `-0.025em` |
| **Page Title (`H1`)** | `28px / 1.25` | `700` | `-0.02em` |
| **Section Heading (`H2`)** | `20px / 1.35` | `600` | `-0.015em` |
| **Card Title (`H3`)** | `16px / 1.4` | `600` | `-0.01em` |
| **Body Default** | `15px / 1.6` | `400` | `0` |
| **Label / UI Control** | `14px / 1.4` | `500` | `0` |
| **Caption / Badge** | `12px / 1.3` | `600` | `+0.02em` |

---

## 4. Layout, Spacing & Elevation
- **Spacing Base**: `4px` scale (`4, 8, 12, 16, 20, 24, 32, 48, 64`).
- **App Shell**:
  - **Desktop (`>= 1024px`)**: Fixed left sidebar (`260px`, collapsible to `76px`), sticky top header (`64px`), fluid content area (`max-w-7xl`, `24px–32px` padding).
  - **Tablet (`768px–1023px`)**: Slide-over drawer sidebar + compact topbar.
  - **Mobile (`< 768px`)**: Slide-over drawer + bottom-friendly action buttons.
- **Border Radius**:
  - Cards & Panels: `16px` (`rounded-2xl`)
  - Buttons, Inputs, Selectors: `12px` (`rounded-xl`)
  - Badges & Pills: `9999px` (`rounded-full`)
- **Shadows**:
  - **Card Rest**: `0 1px 3px rgba(15, 23, 42, 0.05), 0 1px 2px rgba(15, 23, 42, 0.03)`
  - **Card Hover**: `0 10px 25px -5px rgba(79, 70, 229, 0.10), 0 4px 10px -2px rgba(15, 23, 42, 0.04)`
  - **Modal / Popover**: `0 20px 40px -10px rgba(15, 23, 42, 0.14)`

---

## 5. Core UI Components & States

### Buttons
- **Primary**: Indigo-violet gradient, white text, subtle inner highlight, `hover:-translate-y-0.5`, `active:scale-[0.98]`, `focus-visible:ring-2 ring-indigo-500 ring-offset-2`.
- **Secondary**: White surface, `1px solid #E2E8F0`, slate-700 text, `hover:bg-slate-50 hover:border-indigo-300`.
- **Ghost**: Transparent, slate-600 text, `hover:bg-indigo-50 hover:text-indigo-700`.
- **Danger**: Red-600 fill or soft red outline for delete actions with confirmation dialog.

### Cards & Stat Widgets
- White background, `1px solid #E2E8F0`, `rounded-2xl`, `24px` padding.
- KPI cards include: subtle tinted icon badge (top-right), tabular-nums metric (`text-3xl font-bold`), and concise contextual sublabel.

### Loading, Empty, and Error States
- **Loading**: Branded shimmer skeletons (`animate-pulse bg-slate-200/80`) matching card/table geometry; multi-step progress indicator during PDF NLP extraction & question generation.
- **Empty States**: Clean icon illustration, clear explanation, and a single primary CTA (e.g., *"Upload your first PDF to generate a quiz"*).
- **Error Banners**: Inline alert box with clear human-readable reason and recovery action (e.g., file size limit exceeded, scanned image-only PDF with no selectable text).

---

## 6. Motion & Micro-Interactions (Framer Motion)
- **Page Transitions**: `opacity: 0 -> 1`, `y: 8 -> 0`, duration `220ms`, `easeOut`.
- **Staggered Lists / Dashboard Cards**: `staggerChildren: 0.05`.
- **Quiz Question Transitions**: Smooth horizontal slide (`x: 20 -> 0`) between questions.
- **Interactive Options**: Crisp border & background transition (`150ms`) on hover and selection.
- **Reduced Motion**: Respect `prefers-reduced-motion` across all animated wrappers.

---

## 7. Data Visualization Palette (Recharts)
- **Series 1 (Primary Accuracy / Score)**: `#4F46E5` (Indigo 600) with `#EEF2FF` area gradient
- **Series 2 (AI / Semantic Match)**: `#8B5CF6` (Violet 500)
- **Series 3 (Target / Benchmark)**: `#10B981` (Emerald 500)
- **Series 4 (Difficulty / Volume)**: `#F59E0B` (Amber 500)
- **Gridlines**: `#E2E8F0` dashed (`strokeDasharray="3 3"`), custom dark-slate or crisp white floating tooltips (`rounded-xl shadow-lg border border-slate-100`).
