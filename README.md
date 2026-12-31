# tomeclicker

An open-source web-based incremental RPG game built with SvelteKit.

[![Play on marks.dev](https://img.shields.io/badge/play-marks.dev-blue)](https://tomeclicker.marks.dev)
[![Preview on GitHub Pages](https://img.shields.io/badge/preview-github%20pages-blue)](https://tomeclicker-dev.marks.dev)
[![License](https://img.shields.io/badge/license-BSD%203--Clause-green)](LICENSE)

## about

TomeClicker is an incremental game with RPG progression mechanics where players click to gain experience, level up, purchase upgrades, and prepare for adventure. This is a passion project that combines classic incremental gameplay with a deep progression system and story elements, and is my contribution to the genre.

## features

- **Click-based progression** - Earn EXP through active clicking
- **Upgrade system** - Purchase upgrades with diminishing returns for strategic progression
- **Level system** - Exponential level scaling with powerful bonuses
- **Idle progression** - Step away and let the game play for you
- **Save system** - Automatic saves to localStorage with savefile export/import
- **Theme support** - Multiple Bob Ross-inspired color themes with light/dark mode variants
- **Mobile-optimized** - Touch-friendly interface with responsive design
- **Desktop-optimized** - Desktop-friendly interface for more interactive gameplay

## roadmap

See [design/ROADMAP.md](design/ROADMAP.md) for the current status and what's next. The major milestones:

1. **Foundations** ✅ done (0.10.0)
2. **Finish Act I** ✅ done (0.15.0)
3. **Ready to share** 🚧 now (0.100.0): zones 1 and 2 and the first retreats are playable; a full playtest and the help pages are left
4. **After sharing**: more to chase in what is already there
5. **The rest of act II**: zones 3 to 10, quests and more knowledge
6. **1.0**: the Tomes unlock

## development

### prerequisites

- Node.js 22 (`^22.22.2`) or 24.15+, and npm
- Modern web browser

### setup

```bash
# Clone the repository
git clone https://github.com/eaglerock1337/tomeclicker.git
cd tomeclicker

# Install dependencies
npm install

# Start development server
npm run dev

# or start and open in browser
npm run dev -- --open
```

### available scripts

```bash
npm run dev            # Start development server
npm run build          # Build for production
npm run preview        # Preview production build
npm run validate       # check + lint + test:run + build (run before pushing)
npm run check          # Run TypeScript type checking
npm run check:watch    # Watch mode for type checking
npm run lint           # Run linter (Prettier + ESLint)
npm run format         # Format code with Prettier
npm run test           # Run tests in watch mode (Vitest)
npm run test:run       # Run tests once
npm run test:ui        # Run tests in the Vitest UI
npm run test:coverage  # Run tests with coverage (raises coverage floors)
npm run sim            # Run the balance simulator
npm run prepare        # Install Husky hooks and sync SvelteKit (runs on install)
```

## deployment

### frontend

The game is hosted in multiple places:

- **Production**: [tomeclicker.marks.dev](https://tomeclicker.marks.dev) (hosted on Happy Little Cloud)
- **Staging**: tomeclicker-stage.marks.dev (planned)
- **Development**: [tomeclicker-dev.marks.dev](https://tomeclicker-dev.marks.dev) (hosted on GitHub Pages)

Production deployment is managed via GitHub Actions and ArgoCD and is hosted on my Raspberry Pi Kubernetes cluster.
Development deployment is managed and hosted by GitHub Pages under my account; `eaglerock1337.github.io/tomeclicker` redirects to it.

### build for deployment

Both sites are built and deployed by GitHub Actions; see [DEPLOYMENT.md](DEPLOYMENT.md) for details. To build locally:

```bash
npm run build                     # Static site in build/
GITHUB_PAGES=true npm run build   # GitHub Pages variant in docs/ (gitignored; CI builds it)
```

## technology stack

- **Framework**: SvelteKit 3.x with Svelte 5.x
- **Language**: TypeScript 6.x
- **Game data**: YAML, validated with zod
- **Testing**: Vitest with happy-dom
- **Build Tool**: Vite 8.x
- **Deployment**: Static adapter for GitHub Pages
- **Icons**: @lucide/svelte
- **Styling**: CSS with custom properties for theming
- **CI/CD**: GitHub Actions and ArgoCD
- **Infrastructure**: Docker on Kubernetes

## license

This project is open source and available under the [BSD 3-Clause License](LICENSE).

## acknowledgments

Inspired by classic incremental games like Cookie Clicker, Antimatter Dimensions, NGU Idle, Idling to Rule the Gods, Grimoire, and countless others in the genre.

Also inspired by Bob Ross and the joy of happy little accidents.
