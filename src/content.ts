// All site content. The original view and the chat view both render from this file.

export interface ContentImage {
  src: string;
  alt: string;
  /** Intrinsic pixel size: decides how the image is framed and avoids layout shift. */
  width: number;
  height: number;
  /** Which part to keep when a card crops the image, as a CSS object-position. Default: top. */
  focus?: string;
  view?: 'Web view' | 'Mobile view';
  /** A mostly white picture, which cards show dimmed so it doesn't glare on the dark page. */
  bright?: true;
  /** Short visible note, e.g. to say an image is an illustration. */
  caption?: string;
}

export interface Project {
  id: string;
  name: string;
  summary: string;
  description: string;
  tags: string[];
  images?: ContentImage[];
  video?: { src: string; label: string; width: number; height: number };
  highlights?: string[];
  links: { label: string; url: string }[];
}

export interface Experience {
  id: string;
  company: string;
  date: string;
  role: string;
  logo: string;
  /** With highlights below it, only the first sentence shows on screen. The chat and /minimal/ use all of it. */
  description: string;
  highlights?: string[];
  tags?: string[];
}

export interface BlogPost {
  /** Names the post in its address. Keep it once the post is published. */
  id: string;
  tag: string;
  date: string;
  readTime: string;
  title: string;
  excerpt: string;
  intro: string[];
  sections: { heading: string; paragraphs: string[] }[];
}

export const about = {
  points: [
    'Computer Science student at Western University',
    'Aspiring forward-deployed software engineer',
    'Competitive',
    'I like solving complex problems',
    'I value simplicity',
  ],
  paragraphs: [
    'I build to help. I like working directly with people to understand their workflows, ask the right questions, and turn ambiguous problems into efficient solutions. I understand the code as an engineer and the product as a stakeholder to deliver what matters.',
    'I want to be in an environment that encourages my curiosity and challenges my thinking. Blessed with the ability to learn every day.',
    'Outside of work, I enjoy baseball, rock climbing, and trying new things.',
  ],
  quoteIntro: 'For whoever needs to hear this:',
  quote: '“Being afraid to leave isn’t a reason to stay”',
};

export const education = {
  school: 'Western University',
  degree: 'BS, Computer Science',
  graduation: 'Expected Graduation, May 2028',
  logo: '/logos/westernuniversity_logo.jpeg',
  courses: ['Data Structures & Algorithms', 'Information Systems & Design', 'Software Engineering', 'Statistics', 'Databases', 'Machine Learning', 'Deep Learning & Computer Vision', 'Operating Systems'],
};

export const email = 'anthstefanuto@gmail.com';
export const socials = [
  { icon: 'fa-brands fa-linkedin-in', label: 'LinkedIn', href: 'https://www.linkedin.com/in/anthony-stefanuto/' },
  { icon: 'fa-brands fa-x-twitter', label: 'Twitter / X', href: 'https://x.com/Anthbuilds' },
  { icon: 'fa-brands fa-github', label: 'GitHub', href: 'https://github.com/Anth1337' },
  { icon: 'fa-solid fa-envelope', label: 'Email', href: `mailto:${email}` },
];

export const projects: Project[] = [
  {
    "id": "sunpay",
    "images": [
      { "src": "/projects/sunpay.jpeg", "width": 2048, "height": 902, "focus": "70% 0", "alt": "SunPay split settlement screen showing each participant's payment status." },
      { "src": "/projects/sunpay2.jpeg", "width": 1612, "height": 586, "alt": "Merchant checkout offering a Split with SunPay payment option." },
      { "src": "/projects/sunpay3.jpeg", "width": 2048, "height": 1364, "alt": "SunPay receiving the MLH Best Use of Auth0 award, with Kathy Dong and Anthony Stefanuto named on screen." }
    ],
    "name": "SunPay: Group Payments",
    "summary": "Split one purchase across a group without asking one person to cover the bill.",
    "description": "Built at Hack the 6ix 2026, SunPay is designed to split a single purchase across a group so one person does not have to cover the whole bill. Members pay their shares through Stripe, with a payment flow designed to cover declined shares and support repayment within 30 days.",
    "tags": [
      "Next.js",
      "TypeScript",
      "Stripe",
      "Auth0",
      "SQLite",
      "Express.js",
      "Tailwind CSS"
    ],
    "highlights": [
      "Records charges, balances, and repayments in a double-entry SQLite ledger.",
      "Uses Auth0 step-up MFA, signed merchant handoffs, and idempotent payment requests.",
      "Won MLH: Best Use of Auth0 at Hack the 6ix 2026."
    ],
    "links": [
      {
        "label": "GitHub",
        "url": "https://github.com/Anth1337/ht6-2026"
      },
      {
        "label": "Devpost",
        "url": "https://devpost.com/software/sunpay-cp7xyi"
      }
    ]
  },
  {
    "id": "ecommerce-conversion",
    "name": "E-Commerce Conversion Prediction Model",
    "images": [
      { "src": "/projects/ecommerce-conversion-page-value.webp", "width": 1600, "height": 1000, "alt": "Bar chart of purchase rate by page value band: 3.9% at a page value of 0, 44.2% above 0 to 20, 68.0% above 20 to 50, and 81.1% above 50." },
      { "src": "/projects/ecommerce-conversion-model-auc.webp", "width": 1600, "height": 1000, "alt": "Bar chart of reported ROC-AUC: logistic regression 0.889, random forest 0.921, XGBoost 0.930. A note says the models used different train/test splits." }
    ],
    "summary": "Estimate whether an online shopping session will end in a purchase.",
    "description": "This study asks whether an online shopping session will end in a purchase. It uses 12,330 sessions to compare logistic regression, decision trees, random forests, and XGBoost. Only 15.5% of sessions led to a purchase, so the analysis looks beyond accuracy to how well each model finds buyers.",
    "tags": [
      "Python",
      "Scikit-learn",
      "XGBoost",
      "Pandas",
      "NumPy",
      "Matplotlib",
      "Seaborn"
    ],
    "highlights": [
      "Explored browsing behaviour, encoded categorical features, and added session-duration and holiday features.",
      "Tuned models with cross-validation and used class weighting to address the imbalance between buyers and non-buyers.",
      "The report records a random forest F1 score of 0.651 and an XGBoost ROC-AUC of 0.930. The models used different train/test splits, so these are not a matched-split comparison."
    ],
    "links": [
      {
        "label": "GitHub",
        "url": "https://github.com/wkdghdus/Predicting-Purchasing-Intention"
      },
      {
        "label": "Report (PDF)",
        "url": "/reports/ecommerce-conversion-report.pdf"
      }
    ]
  },
  {
    "id": "temporal-action-detection",
    "name": "Temporal Action Detection on THUMOS14",
    "video": {
      "src": "/projects/thumos14-demo.mp4", "width": 1280, "height": 540,
      "label": "THUMOS14 demo showing detected sports actions and live ActionFormer classification scores."
    },
    "summary": "Find the start, end, and type of an action in an untrimmed sports video.",
    "description": "A research project comparing I3D and VideoMAE v2 features with CNN and ActionFormer detection heads on THUMOS14. The pipeline adapts the ActionFormer codebase, keeps extracted features frozen, and trains the detection heads on Modal GPUs.",
    "tags": [
      "PyTorch",
      "Python",
      "Modal",
      "Hugging Face",
      "NumPy",
      "Computer Vision"
    ],
    "highlights": [
      "Evaluated four configurations across 20 action classes using temporal intersection-over-union thresholds from 0.3 to 0.7.",
      "The I3D + ActionFormer configuration achieved 66.76% average mAP; the VideoMAE v2 + ActionFormer configuration reached 4.57%.",
      "Documented differences in feature stride, pyramid depth, and tuning that limit what can be attributed to the backbone or head alone."
    ],
    "links": [
      {
        "label": "GitHub",
        "url": "https://github.com/Anth1337/Thumos14ActionTransformer"
      },
      {
        "label": "Report (PDF)",
        "url": "/reports/thumos14-action-detection-report.pdf"
      }
    ]
  },
  {
    "id": "macrova",
    "name": "Macrova: Meal Planning Mobile App",
    "images": [{
        "bright": true,
      "src": "/projects/macrova-schedule.png", "width": 2938, "height": 1602,
      "view": "Web view",
      "alt": "Macrova schedule planner showing daily meal counts, cooking-time preferences, and workouts between meals."
    }, {
      "src": "/projects/macrova-recipe-builder.png", "width": 2938, "height": 1606,
      "view": "Web view",
      "alt": "Macrova recipe builder with ingredient, serving, cooking-time, and instruction fields alongside live nutrition totals."
    }, {
      "src": "/projects/macrova-mobile-ingredients.png", "width": 1036, "height": 1470,
      "view": "Mobile view",
      "alt": "Macrova mobile ingredients screen with ingredient search, source filters, and a Create Custom Ingredient button."
    }, {
      "src": "/projects/macrova-mobile-profile.png", "width": 1020, "height": 1468,
      "view": "Mobile view",
      "alt": "Macrova mobile profile and settings screen showing editable nutrition targets, calorie deficit mode, and user demographics."
    }],
    "summary": "A mobile app that plans meals around nutrition targets, food preferences, and your schedule.",
    "description": "Macrova is a mobile meal-planning app built with Flutter and a Python backend. It builds one to seven days of meals around macro and micronutrient targets, excluded ingredients, preparation time, and pinned meals, using a deterministic backtracking search.",
    "tags": [
      "Flutter",
      "FastAPI",
      "Python",
      "Dart",
      "Pydantic",
      "pytest"
    ],
    "highlights": [
      "Scores candidate recipes and adjusts portions while keeping nutrition constraints in the planner.",
      "When enabled, an LLM suggests recipes for gaps in a plan; ingredients and nutrition are checked against USDA data before those recipes enter the search.",
      "Exposes planning through a FastAPI backend and CLI, with tests for constraints, recipe validation, and API behaviour."
    ],
    "links": [
      {
        "label": "GitHub",
        "url": "https://github.com/ccarlis1/Macrova"
      }
    ]
  },
  {
    "id": "riskguard",
    "name": "RiskGuard: Trading Behaviour Monitor",
    "images": [{
        "bright": true,
      "src": "/projects/riskguard.jpeg", "width": 2048, "height": 1152,
      "alt": "RiskGuard dashboard showing capital preserved, trading behaviour alerts, and a table of recent trades."
    }, {
      "src": "/projects/riskguard2.jpeg", "width": 2048, "height": 1152,
      "alt": "RiskGuard warning overlay identifying potential revenge trading and offering the option to go back or continue the trade."
    }],
    "summary": "Flag revenge trading and overtrading before a trader repeats a costly pattern.",
    "description": "Built at QHacks 2026, RiskGuard combines a browser extension, a Flask API, and a Next.js dashboard. It checks trading history for behavioural patterns and shows a warning in the trading page. The demo runs on Investopedia Simulator, rather than enforcing orders through a broker.",
    "tags": [
      "Next.js",
      "Python",
      "Flask",
      "TypeScript",
      "WXT",
      "Snowflake",
      "Supabase",
      "Gemini API",
      "Pandas"
    ],
    "highlights": [
      "Uses trade frequency, loss streaks, and position sizing to flag overtrading, revenge trading, and possible loss aversion.",
      "A React extension overlay lets the trader review the warning, reconsider the trade, or continue.",
      "Logs trades and interventions in Snowflake and uses Gemini to explain flagged behaviour."
    ],
    "links": [
      {
        "label": "GitHub",
        "url": "https://github.com/DanielKaminsky05/Riskgaurd"
      },
      {
        "label": "Devpost",
        "url": "https://devpost.com/software/tradeguard-moqf4z"
      }
    ]
  },
  {
    "id": "mlb-breakout",
    "name": "MLB Breakout Player Detector",
    "images": [{
      "src": "/projects/mlb-breakout-board.png", "width": 1860, "height": 1514,
      "alt": "MLB Breakout Board overview showing model evaluation metrics and the top-ranked minor-league hitters."
    }, {
      "src": "/projects/mlb-breakout-rankings.png", "width": 1744, "height": 1446,
      "alt": "MLB breakout prospect rankings showing player scores, batting statistics, and the factors contributing to each ranking."
    }],
    "summary": "Rank minor-league hitters by their estimated chance of future MLB success.",
    "description": "A Python notebook that collects MLB and minor-league batting data from the MLB Stats API, builds prospect features, and compares three classifiers. It defines a breakout as at least 500 MLB plate appearances with a combined OPS of 0.740 or higher in the following six seasons.",
    "tags": [
      "Python",
      "Scikit-learn",
      "Pandas",
      "SHAP",
      "Matplotlib",
      "Seaborn"
    ],
    "highlights": [
      "Engineers age-relative-to-level, strikeout rate, walk rate, isolated power, and other batting features.",
      "Uses season-based train, validation, and test sets to compare logistic regression, random forest, and histogram gradient boosting.",
      "Exports ranked predictions with SHAP explanations and evaluates ranking quality, calibration, and precision among the top 30 prospects."
    ],
    "links": [
      {
        "label": "GitHub",
        "url": "https://github.com/Anth1337/MLB-Breakout-Player-Predictor"
      }
    ]
  },
  {
    "id": "campus-robotics",
    "name": "Campus Robotics Dashboard",
    "images": [{
      "src": "/projects/campus-robotics-screens.webp", "width": 1600, "height": 900, "caption": "Design mockup",
      "alt": "Two mobile screen designs for the campus robotics app: a map upload screen and a map with a list of robots."
    }, {
      "src": "/projects/campus-robotics.webp", "caption": "Design mockup", "width": 1356, "height": 810,
      "alt": "Campus Robotics app screens showing map upload, a robot map, and a robot status list."
    }],
    "summary": "A mobile prototype for browsing campus robots and viewing the campus map.",
    "description": "Campus Robotics Dashboard is a Western Developer Society project built with React Native and Expo. The current app includes a map centred on Western's campus, a robot-list screen, and tab navigation. An Express server and MySQL connection provide the starting point for robot-location data.",
    "tags": [
      "React Native",
      "Expo",
      "TypeScript",
      "Express.js",
      "MySQL",
      "Tailwind CSS"
    ],
    "highlights": [
      "Uses react-native-maps for the campus view and NativeWind for styling.",
      "Separates the mobile client from the Node.js backend.",
      "The robot list currently uses sample entries; live location responses and individual robot controls are not implemented in this version."
    ],
    "links": [
      {
        "label": "GitHub",
        "url": "https://github.com/WesternDeveloperSociety/TangApp"
      }
    ]
  },
  {
    "name": "CS:GO Market Tracker",
    "description": "CS:GO Market Tracker is a Discord bot for following CS:GO item prices without checking several sites. It posts live price notifications and answers lookup commands inside a Discord server. It is written in Java, using JDA for commands, Jsoup to scrape prices from websites, and Gson to read API responses.",
    "tags": [
      "Java",
      "JDA",
      "Jsoup",
      "Gson"
    ],
    "id": "game-market-tracker",
    "images": [
      { "src": "/projects/csgo-tracker-flow.webp", "width": 1600, "height": 1000, "alt": "Diagram of the CS:GO Market Tracker: websites and APIs feed a Java Discord bot, which sends price alerts and answers lookups.", "caption": "Illustration" }
    ],
    "summary": "Get live CS:GO item-price notifications and instant price lookups through a Discord bot.",
    "highlights": [
      "Handles Discord commands and events with JDA (Java Discord API).",
      "Scrapes item prices from websites with Jsoup and processes API responses with HTTP requests and Gson.",
      "Supports commands to add, remove, and update user preferences, and look up item prices across multiple sources."
    ],
    "links": []
  },
  {
    "id": "interactive-pet",
    "name": "Interactive Pet Game",
    "images": [
      {
        "bright": true, "src": "/projects/pet-life-dig-game.webp", "width": 1600, "height": 1000, "alt": "Pet-Life digging mini-game with a grid of rocks, a few cleared squares, a food reward, and a pixel-art dog." },
      { "src": "/projects/pet-life-gameplay.webp", "width": 1600, "height": 1000, "alt": "Pet-Life main game screen with a pixel-art dog, health, sleep, fullness, and happiness bars, an inventory, and action buttons." },
      { "src": "/projects/pet-life-menu.webp", "width": 1520, "height": 950, "alt": "Pet-Life start menu with New Game, Load Game, Tutorial, Parental Controls, Settings, and Exit buttons." }
    ],
    "summary": "Care for a virtual pet and earn rewards through arcade mini-games.",
    "description": "Pet-Life is a Java Swing desktop game made by a team of five for a software engineering course. You pick a pet, look after its health, sleep, fullness, and happiness, and win items for it in three arcade games. I worked on the start menu, the main game screen, and the pet, inventory, and item classes.",
    "tags": [
      "Java",
      "Java Swing",
      "Maven",
      "JUnit",
      "Gson"
    ],
    "highlights": [
      "Includes three arcade games: digging, dice, and twenty-one.",
      "Stores progress in three JSON save slots using Gson.",
      "Includes password-protected parental play-time controls, audio settings, and JUnit tests."
    ],
    "links": [
      {
        "label": "GitHub",
        "url": "https://github.com/Anth1337/Pet-Life"
      }
    ]
  },
  {
    "id": "yarkovsky-drift",
    "name": "Yarkovsky Drift Prediction Model & Web App",
    "images": [
      { "src": "/projects/yarkovsky-orbit-viewer.webp", "width": 1600, "height": 1000, "alt": "YarkNet 3D viewer showing Earth, the orbit line for asteroid 8 Flora, a mission planner panel, and a drift estimate." },
      { "src": "/projects/yarkovsky-asteroid-list.webp", "width": 1600, "height": 1000, "alt": "YarkNet selection screen with cards for Ceres, Pallas, Juno, Vesta, and other asteroids." }
    ],
    "summary": "Predict asteroid orbital drift with machine learning and explore asteroid paths in a 3D viewer.",
    "description": "Built by a team at Bram Hacks 2025, YarkNet explores the Yarkovsky effect, where heat radiating from an asteroid slowly changes its orbit. You pick an asteroid from NASA JPL's Small-Body Database, see its path in a 3D viewer, and get an estimated drift rate. I trained a linear regression model to predict the drift; the web app itself serves a random forest.",
    "tags": [
      "Python",
      "Scikit-learn",
      "FastAPI",
      "JavaScript",
      "Spacekit.js",
      "NumPy",
      "Pydantic"
    ],
    "highlights": [
      "Serves predictions through FastAPI, one asteroid at a time or in batches of up to ten.",
      "Draws orbital paths with Spacekit.js and gives a rough Hohmann transfer estimate.",
      "Predicts the size of the drift. When the direction is unknown, it is sampled from a prior rather than measured."
    ],
    "links": [
      {
        "label": "GitHub",
        "url": "https://github.com/Anth1337/BramHacks-2025"
      }
    ]
  },
  {
    "id": "cadence",
    "name": "Cadence: Habit & Health Tracker Mobile App",
    "images": [
      {
        "bright": true, "src": "/projects/cadence-overview.webp", "width": 1600, "height": 1000, "focus": "50% 50%", "alt": "Three Cadence screens side by side: goals and tasks, a monthly calendar, and mood insights.", "caption": "Sample data" },
      { "src": "/projects/cadence-home.webp", "width": 780, "height": 1688, "alt": "Cadence home screen with three goals, their progress bars, and upcoming tasks.", "caption": "Sample data" },
      { "src": "/projects/cadence-calendar.webp", "width": 780, "height": 1688, "alt": "Cadence calendar with coloured goal markers and two tasks for the selected day.", "caption": "Sample data" },
      { "src": "/projects/cadence-insights.webp", "width": 780, "height": 1688, "alt": "Cadence insights screen with a task completion trend, a mood pattern summary, and a mood check-in card.", "caption": "Sample data" }
    ],
    "summary": "Keep goals, tasks, mood, and health data together in a mobile app with a built-in calendar.",
    "description": "Cadence is a team-built mobile app that keeps goals, tasks, a calendar, daily mood, and health data in one place. It turns mood check-ins and completed tasks into short summaries of your patterns. The app uses React Native and Expo, with a shared C++ core and local SQLite storage.",
    "tags": [
      "React Native",
      "C++",
      "Expo",
      "TypeScript",
      "SQLite"
    ],
    "highlights": [
      "Links tasks to goals, tracks progress, and colour-codes the calendar by goal.",
      "Takes morning, midday, and night mood check-ins and summarizes patterns on the device.",
      "Includes Apple HealthKit and Android Health Connect adapters for activity, sleep, and heart-rate data."
    ],
    "links": [
      {
        "label": "GitHub",
        "url": "https://github.com/Anth1337/Cadence"
      }
    ]
  }
];

export const experiences: Experience[] = [
  {
    id: 'ibm',
    company: 'IBM',
    date: 'Jan 2027 to Present',
    role: 'Agentic AI Engineer Intern',
    logo: '/logos/ibm_logo.svg',
    description: 'I work on agentic AI: software agents that can plan a task, call the right tools, and carry the work through.',
    tags: ["Agentic AI"],
  },
  {
    id: 'kpmg-analyst',
    company: 'KPMG',
    date: 'May 2026 to Dec 2026',
    role: 'Software & AI Analyst Intern',
    logo: '/logos/kpmg_canada_logo.jpeg',
    description: "I built internal tools that helped KPMG teams manage information and get through day-to-day work more efficiently. My work spanned web development, workflow automation, and AI agents in Copilot Studio, using MCP connections to bring internal tools and data into AI workflows.",
    highlights: [
      "Built an English and French translation agent in Copilot Studio that uses MCP servers to look up firm terminology as it runs.",
      "Built JavaScript intranet pages on the SharePoint REST API with automated request routing.",
      "Automated SharePoint version cleanup with PowerShell, using dry runs and batching to follow retention policy.",
    ],
    tags: ["Copilot Studio", "MCP", "JavaScript", "SharePoint", "PowerShell"],
  },
  {
    id: 'kilograph',
    company: 'KILOGRAPH',
    date: 'May 2026 to Present',
    role: 'Founding Member',
    logo: '/logos/kilograph_logo.jpeg',
    description: "I deploy our Generative Engine Optimization (GEO) schemas to help small and midsize businesses get found through agentic search. I work directly with clients to structure their business information so AI search tools can understand what they offer.",
    highlights: [
      "Co-created Decision Schema, which publishes a company's offers and proof as facts AI systems can check and compare.",
      "Run technical consultations and own product, sales, and client deployments on a three-person founding team.",
      "Grew to three paying B2B clients in four months.",
    ],
  },
  {
    id: 'pda-evaluations',
    company: 'PDA Evaluations',
    date: 'Jan 2026 to May 2026',
    role: 'Software Engineer',
    logo: '/logos/pda_evaluations_logo.jpeg',
    description: "I built a database-backed scouting platform from the ground up, giving scouts one consistent app to track and record player statistics. I brought scattered spreadsheet data into a shared database and built the application around how scouts collect and review information.",
    highlights: [
      "Designed the PostgreSQL schema and wrote the Sequelize migrations that moved more than 20,000 records out of Google Sheets.",
      "Shipped a React and TypeScript frontend on Cloudflare with a Node.js REST API on AWS EC2.",
      "Automated deployments behind tests and staging, with scheduled health checks that alert on failed syncs.",
    ],
    tags: ["React", "TypeScript", "Node.js", "PostgreSQL", "Sequelize", "AWS / EC2", "Cloudflare"],
  },
  {
    id: 'kpmg-intern',
    company: 'KPMG',
    date: 'May 2025 to Aug 2025',
    role: 'Solutions Analyst Intern',
    logo: '/logos/kpmg_canada_logo.jpeg',
    description: "I helped teams adopt Microsoft Copilot and improve how they shared information through SharePoint. I also used Power BI to analyze support data, track operational metrics, and identify trends that informed improvements to internal tools and documentation.",
    tags: ["Microsoft Copilot", "SharePoint", "Power BI"],
  },
  {
    id: 'western-developer-society',
    company: 'Western Developer Society',
    date: 'Oct 2024 to May 2025',
    role: 'Software Developer',
    logo: '/logos/western_dev_society_logo.jpeg',
    description: "I worked with a student team on a mobile app for a campus robotics project, built with React Native and Expo. Alongside building the interface and reviewing code, I worked on the app’s communication with the robots. I also worked with project managers to turn planned features into usable screens.",
    tags: ["React Native", "Expo", "TypeScript", "Express.js"],
  },
];

/** The original view shows this many from each group, so put the ones that matter most first. The chat and /minimal/ list them all. */
export const SKILLS_SHOWN = 8;
export const skillGroups: [string, string[]][] = [
  ['Languages & Web', ['Python', 'TypeScript', 'JavaScript', 'Java', 'C', 'C++', 'SQL', 'Dart', 'R', 'Bash', 'PowerShell', 'HTML', 'CSS']],
  ['Frameworks & Libraries', ['React', 'React Native', 'Next.js', 'Flutter', 'Node.js', 'Express.js', 'FastAPI', 'Flask', 'Django', 'Expo', 'Tailwind CSS', 'Java Swing', 'WXT', 'Sequelize', 'Pydantic', 'D3.js']],
  ['Data & Machine Learning', ['Pandas', 'Scikit-learn', 'XGBoost', 'TensorFlow', 'PyTorch', 'Hugging Face', 'LangChain', 'LangGraph', 'NumPy', 'SHAP', 'OpenCV', 'Matplotlib', 'Seaborn', 'Gemini API', 'Power BI', 'Spark']],
  ['Databases', ['PostgreSQL', 'MySQL', 'SQLite', 'Supabase', 'Snowflake']],
  ['Cloud & DevOps', ['AWS / EC2', 'Cloudflare', 'Docker', 'CI/CD', 'GitHub Actions', 'REST APIs', 'Modal']],
  ['Developer Tools', ['Git', 'Claude Code', 'Cursor', 'Vite', 'pytest', 'JUnit', 'Jupyter', 'Figma', 'GitHub', 'Maven', 'VS Code', 'Jira']],
];

// Newest first. Drawings for a post are optional and live in blog-scenes.ts.
export const blogPosts: BlogPost[] = [
  {
    id: 'building-side-projects',
    tag: 'Tech',
    date: 'Mar 10, 2026',
    readTime: '2 min read',
    title: 'How I Think About Building Side Projects',
    excerpt: "Side projects taught me more than any course ever did. Here's the framework I use to pick ideas, stay motivated, and actually ship something.",
    intro: [
      "Every developer I know has a graveyard of unfinished side projects. Half-built apps, abandoned repos, ideas that felt electric at 2 AM but fizzled out by the weekend. I've been there too, more times than I'd like to admit. But over the past year, I've started finishing things, and the shift came down to changing how I think about projects before I write a single line of code.",
    ],
    sections: [
      {
        heading: 'Start With a Problem You Actually Have',
        paragraphs: [
          `The biggest trap is building something because the tech sounds fun. "I want to learn WebSockets" is not a project. It's a tutorial. The projects I've actually shipped all started with a genuine annoyance. I couldn't find a good way to track my reading list across devices, so I built one. I wanted a faster way to preview markdown, so I made a CLI tool. When the motivation is real, you push through the boring parts because you actually want the thing to exist.`,
        ],
      },
      {
        heading: 'Scope It Down, Then Scope It Down Again',
        paragraphs: [
          "My first instinct is always to design the full system: auth, admin panel, API versioning, the works. That's a recipe for abandonment. Now I ask: what's the absolute minimum version that solves the core problem? Usually it's embarrassingly simple. A single page. One API endpoint. No auth. Ship that, use it for a week, and only then decide what's worth adding. Most of the features I thought were essential turned out to be unnecessary.",
        ],
      },
      {
        heading: "Timebox, Don't Roadmap",
        paragraphs: [
          `I give myself a weekend or a week, a fixed window. If it's not shippable by then, I either cut scope or accept it's too big for a side project. This sounds harsh, but it's liberating. You stop gold-plating and start making decisions. "Good enough" becomes a feature, not a compromise. Some of my most-used tools are ones I built in a single afternoon.`,
        ],
      },
      {
        heading: 'Ship Ugly, Iterate Later',
        paragraphs: [
          `Nobody cares what your side project looks like on day one. Put it on GitHub, deploy it somewhere free, tell one friend about it. The act of shipping changes your relationship with the project. It goes from "a thing I'm working on" to "a thing that exists." That shift is motivating in a way that no todo list can replicate. You can always make it prettier later, and you probably will, because now you actually use it.`,
        ],
      },
      {
        heading: "The Point Isn't the Product",
        paragraphs: [
          `Most side projects won't become startups. They won't go viral. And that's fine. The point is the practice: learning to scope, to ship, to make tradeoffs under constraints. Every project I've finished has made me a better engineer at my day job. The skills transfer directly: estimating work, cutting scope, knowing when "done" is done. That's the real return on investment.`,
        ],
      },
    ],
  },
];

/** The first post was published at #blog-post and keeps that address. */
export const postHash = (post: BlogPost) => post.id === 'building-side-projects' ? '#blog-post' : `#blog-post/${post.id}`;
