# SebasChiri

An AI-powered collaborative document editor that reviews your writing in real time and suggests targeted improvements — like a trusted colleague giving feedback, not a grammar checker.

Built with Next.js 16, Tiptap, and the OpenRouter API.

---

## Features

### AI Suggestions
- **Paragraph-on-leave scanning** — as you move between paragraphs, the one you just left is silently reviewed and suggestions appear in the sidebar
- **Structural analysis** — when you add a new heading, the document's overall structure is reviewed for missing sections, title/content mismatches, and major gaps
- **Category-coded highlights** — suggestions are color-coded by type: clarity, tone, structure, code, grammar, and style

### Inline Diff Review
- Click "Show suggestion" on any card to see a tracked-changes view directly in the editor — deleted text in red strikethrough, new text in green
- Accept to apply the replacement or Reject to revert to the original

### Multi-Turn Refinement
- While reviewing a diff, type a follow-up instruction ("make it shorter", "now more formal") in the refine input and press Enter
- The suggestion updates in place with a new diff — repeat as many times as needed

### Selection Rewrite
- Select any text and a floating toolbar appears with quick actions: Improve, Shorten, Make professional, and Simplify
- The rewritten text appears as a reviewable suggestion with an inline diff

### Anchor Safety
- Suggestion positions are re-resolved at the moment of acceptance using a tiered search strategy (exact position → windowed ±500 chars → global → ambiguous)
- If the anchored text has changed or appears more than once, the card is marked "Selection changed" with a "Try again" option rather than applying the edit to the wrong location

### Editor
- Full Markdown editing via Tiptap with formatting toolbar (headings, bold, italic, code, lists, blockquote, undo/redo)
- Document auto-saves to `localStorage` every 500 ms
- Word count, character count, and credit usage shown in the status bar

---

## How to run

### Prerequisites
- Node.js 18+
- An [OpenRouter](https://openrouter.ai) API key

### Setup

```bash
# Install dependencies
npm install

# Create your environment file
cp .env.example .env.local
```

Edit `.env.local` and add your key:

```
OPENROUTER_API_KEY=sk-or-...
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Production build

```bash
npm run build
npm run start
```

---

## Tech stack

| Layer | Library |
|---|---|
| Framework | Next.js 16 (App Router) |
| Editor | Tiptap 3 + tiptap-markdown |
| Styling | Tailwind CSS v4 + @tailwindcss/typography |
| Icons | lucide-react |
| AI | OpenRouter (default: `google/gemini-2.5-flash-lite`) |
| IDs | nanoid |

## Claude conversation

[Claude session transcript](./claude-convo.txt)
