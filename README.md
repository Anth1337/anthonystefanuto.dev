# anthonystefanuto.dev

My personal website with my projects, experience, and a bit about me. Built with TypeScript and Vite.

## File structure

```
.
├── index.html
├── src/
│   ├── content.ts          # All site text, projects, experience, skills, and posts
│   ├── main.ts             # Original view, navigation, and view switching
│   ├── ui.ts               # Cards and dialogs shared by both views
│   ├── chat.ts             # Chat view
│   ├── chat-engine.ts      # Matches questions to entries in content.ts
│   ├── chat-suggest.ts     # Suggestions and / shortcuts while typing
│   ├── chat-yard.ts        # Graveyard under the chat's opening page
│   ├── yard-acts.ts        # What the graves do when a question is pointed at
│   ├── chat.css            # Chat styles
│   ├── hero-walk.ts        # Gate and path at the top of the original view
│   ├── book.ts             # The About section as a book that opens
│   ├── book.css            # Book styles
│   ├── minimal-page.ts     # The plain HTML and CSS page at /minimal/
│   ├── wheel-glide.ts      # Smooth mouse wheel scrolling in the original view
│   ├── blog.ts             # My mind section and post page
│   ├── blog-field.ts       # Drawing in the My mind section
│   ├── blog-scenes.ts      # Drawings inside posts
│   ├── blog-drawing.ts     # Drawing tools shared by all of these
│   ├── blog.css            # Blog styles
│   ├── style.css           # Styles
│   └── skill-logos.ts      # Technical skill logos
├── public/
│   ├── logos/              # Company and skill logos
│   ├── projects/           # Project images
│   └── reports/            # Project reports
├── docs/                  # Project sources
├── package.json
├── tsconfig.json
└── vite.config.ts
```
