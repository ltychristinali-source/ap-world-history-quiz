# AP World History: Modern - MCQ Quiz App

A mobile-friendly web application for practicing AP World History: Modern multiple-choice questions. Built with Next.js 16, TypeScript, and Tailwind CSS.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38B2AC?logo=tailwind-css)

## Features

- **878 Questions** covering all 9 AP World History: Modern units
- **Mobile-First Design** optimized for phone screens
- **Multiple Quiz Modes**: Sequential, Random, Unanswered-only, Wrong-answer retry
- **Random Mix**: 30 random questions from all units for quick practice
- **Bookmark System**: Save questions for later review
- **Statistics Dashboard**: Per-unit progress tracking with accuracy rates
- **Progress Persistence**: All progress saved to localStorage

## Question Bank Coverage

| Unit | Topic | Questions |
|------|-------|-----------|
| Unit 1 | The Global Tapestry (1.1-1.7) | 95 |
| Unit 3 | Land-Based Empires | 68 |
| Unit 4 | Transoceanic Interconnections | 181 |
| Unit 5 | Revolutions | 144 |
| Unit 6 | Consequences of Industrialization | 111 |
| Unit 7 | Global Conflict | 69 |
| Unit 8 | Cold War & Decolonization | 105 |
| Unit 9 | Globalization | 105 |

## Getting Started

### Prerequisites

- Node.js 18+ 
- Bun (recommended) or npm

### Installation

```bash
git clone https://github.com/YOUR_USERNAME/ap-world-history-quiz.git
cd ap-world-history-quiz
bun install
bun run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser (preferably on a mobile device or mobile emulator).

### Build for Production

```bash
bun run build
bun run start
```

## Tech Stack

- **Framework**: [Next.js 16](https://nextjs.org/) with App Router
- **Language**: [TypeScript 5](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS 4](https://tailwindcss.com/)
- **Deployment**: [Vercel](https://vercel.com/) (recommended)

## Deployment on Vercel

The easiest way to deploy is via [Vercel](https://vercel.com):

1. Push this repo to GitHub
2. Go to [vercel.com/new](https://vercel.com/new)
3. Import your GitHub repository
4. Click Deploy - no configuration needed!

## License

MIT
