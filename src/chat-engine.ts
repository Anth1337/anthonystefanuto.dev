// On-device question answering over the portfolio content. No network, no model, no DOM.
//
// The seam is createEngine(content).answer(query, context). It returns plain data, so the chat view
// does not know how an answer was found. Facts are read from `content` at call time; the word lists
// below only describe how people phrase questions, never anything about Anthony.
import type { BlogPost, Experience, Project } from './content.ts';

export interface PortfolioContent {
  about: { points: string[]; paragraphs: string[]; quoteIntro: string; quote: string };
  education: { school: string; degree: string; graduation: string; logo: string; courses: string[] };
  email: string;
  socials: { icon: string; label: string; href: string }[];
  projects: Project[];
  experiences: Experience[];
  skillGroups: [string, string[]][];
  blogPosts: BlogPost[];
  /** Optional: add `export const resume = { url: '...' }` to content.ts and resume questions link to it. */
  resume?: { url: string; label?: string };
}

export type Block =
  | { type: 'projects'; projects: Project[] }
  | { type: 'experience'; entries: Experience[] }
  | { type: 'skills'; groups: [string, string[]][] }
  | { type: 'education' }
  /** Anthony's own first-person words, shown as a quotation. */
  | { type: 'words'; text: string[] }
  | { type: 'points'; items: string[] }
  | { type: 'project-links'; project: Project }
  | { type: 'contact' }
  | { type: 'resume'; url: string; label: string }
  | { type: 'blog'; posts: BlogPost[] };

export interface Part { text: string; blocks: Block[] }

/** What the previous answer was about, so "tell me more" and "next one" have something to refer to. */
export interface Context {
  kind: 'project' | 'experience' | null;
  ids: string[];
  /** Position of the item in focus, or -1 when the whole list is. */
  index: number;
  expanded?: boolean;
  topic: string;
  /** The technology or subject last asked for, so "where else" has something to refer to. */
  about?: string;
  /** The last answer left the item in ids for a general topic; only "it" still means the item. */
  aside?: boolean;
}

export interface Answer {
  parts: Part[];
  /** Which rule answered; joined with "+" for a compound question. */
  intent: string;
  suggestions: string[];
  context: Context;
}

interface Reply extends Part { intent: string; suggestions: string[]; context: Context }

export const MAX_QUERY = 500;

// ── Language ──

const words = (list: string) => new Set(list.trim().split(/\s+/));

// Carry no topic of their own.
const STOP = words(`
  a an the and or but nor of to in on at by for from with within into about as is are was were be been being am
  do does did done doing has have had having can could would should will shall may might must
  i me my mine we us our you your yours yourself he him his she her hers they them their theirs it its itself this that these those
  what which who whom whose when where why how if then than so such just only also too very really quite much many more most some any every each all both
  anthony stefanuto anth ant tony there here please pls plz kindly want wanna know known like tell show give say see find get got let lets go goes going went
  ok okay hey hi hello yes no not never ever now up out over under again still yet even else other others another own same few lot lots
  thing things stuff something anything everything someone someones anyone nobody kind type types sort sorts list listed name named names called
  use used uses using utilize make makes made making work works worked working build builds built building create creates created creating
  develop develops developed developing help helps helped write written wrote put take takes took taken learn learned done currently current
  good great best cool nice interesting impressive awesome amazing favourite favorite main biggest top proud notable notably overall general
  involve involves involved involving relate related relating around regarding concerning based between during since while before after
  explain describe compare care cares share display look looking view check through across per via vs versus without t s re ve ll d m im ive id
  one ones two three four five time times way ways bit little actually basically maybe perhaps kinda sorta literally think guess wondering wonder curious question questions
  ask answer info information detail details specific exactly fully full example examples include includes included including
  background anthonys familiar comfortable capable able skilled proficient fluent expert experienced strong level well knowledge understand understands
  new old recent recently latest newest past previous previously prior former first last next person people guy dude man anyway sure right part parts
  different unique special important possible various several fit suited suitable years year months stand stands
  start starts started starting begin begins began beginning join joins joined joining came come comes bro bruh lol yo sup
`);

// Ordinary words, so typo correction never bends a real word into one of ours.
const COMMON = words(`
  part park dark start spare share shark reach reached teach teacher flash clash crash cash dash wash model models medal metal mode strip strike string
  fast vast past paste taste test tests best rest nest heaven haven raven locker doctor rocker sharp shape shop shopping stop step story store
  hiking biking training trailing contract contracts contrast protect prospect product products still skull spell small smell swim swimming sing singing song music
  stock stocks stick stuck stack class glass grass course curse coarse source force horse house mouse phone prone alone clone gone bone
  travel gravel gates dates rates james blog blob blow block black back pack pick rock rocks roots boots food foot good wood world word words
  weather whether father mother brother sister family friend friends money honey pizza coffee drink water dog dogs cat cats car cars book books movie movies
  city country state states street school schools scholar cool pool tool fool full pull push rush rust trust just must
  letter better later water matter master faster sister capital president prime minister king queen planet star stars sun moon earth
  apple amazon google meta tesla netflix microsoft facebook uber shopify spotify oracle deloitte accenture amazon nvidia tiktok twitter
  happy sad angry love hate life live lives living die death born age aged ages old older young younger tall short long
  joke jokes poem poems essay haiku lyrics rap cake cook cooking recipe recipes bake dance dancing guitar piano chess golf tennis soccer hockey football basketball
  number numbers count sum total plus minus times equals math maths calculate solve price prices cost costs cheap rich poor worth
  january february march april june july august september october november december summer autumn winter
  morning evening night afternoon today tomorrow yesterday week month year years day days hour hours minute minutes second seconds
  right left wrong true false open close closed read reading run running walk walking talk talking speak speaks speaking spoken play playing player players
  need needs needed keep keeps kept leave leaves left bring brings brought buy sell sold send sent receive received feel feels felt
  world series cup game games team teams score scores win wins winner winning lose lost war peace news media social
  english french spanish german italian chinese japanese korean hindi arabic portuguese russian
  human robot robots machine machines computer computers science scientist art artist arts history biology chemistry physics
  scale scales scaled scaling meaning mean means reason because always often sometimes usually hard easy simple difficult problem problems solution idea ideas
  nets neural wellness weakness weaknesses strength strengths shift shifts jupiter units unite plain flatter iconic spicy moral moment strive stripes panda pandemic pearl signal embed credit mental blackjack poker
  recruiter manager boss company business office remote hybrid client clients customer customers user users
`);

const FAMILIES: Record<string, string[]> = {
  languages: ['Go', 'Golang', 'Rust', 'Ruby', 'PHP', 'Scala', 'Perl', 'Haskell', 'Elixir', 'Erlang', 'Clojure', 'Lua', 'Julia', 'MATLAB', 'COBOL', 'Fortran', 'Assembly', 'C#', 'F#', 'Zig', 'OCaml', 'VBA', 'Python', 'Java', 'C++', 'C', 'TypeScript', 'JavaScript', 'R'],
  mobile: ['Swift', 'SwiftUI', 'Kotlin', 'Objective C', 'Xamarin', 'Ionic', 'React Native', 'Flutter', 'Expo', 'Dart'],
  frontend: ['Angular', 'AngularJS', 'Vue', 'Vue.js', 'Svelte', 'Nuxt', 'Remix', 'Astro', 'Ember', 'Backbone', 'jQuery', 'Bootstrap', 'Redux', 'Webpack', 'Three.js', 'Solid.js', 'React', 'Next.js', 'Tailwind CSS', 'TypeScript'],
  backend: ['Spring', 'Spring Boot', 'Rails', 'Ruby on Rails', 'Laravel', 'NestJS', '.NET', 'ASP.NET', 'GraphQL', 'gRPC', 'Kafka', 'RabbitMQ', 'Phoenix', 'FastAPI', 'Flask', 'Django', 'Express.js', 'Node.js'],
  databases: ['MongoDB', 'Mongo', 'Redis', 'DynamoDB', 'Cassandra', 'Firebase', 'Firestore', 'MariaDB', 'SQL Server', 'MSSQL', 'Neo4j', 'Elasticsearch', 'BigQuery', 'Redshift', 'Prisma', 'PostgreSQL', 'MySQL', 'SQLite', 'Supabase', 'Snowflake', 'SQL'],
  cloud: ['Kubernetes', 'K8s', 'Terraform', 'Azure', 'GCP', 'Google Cloud', 'Heroku', 'Vercel', 'Netlify', 'Ansible', 'Jenkins', 'CircleCI', 'Helm', 'Nginx', 'Lambda', 'Linux', 'Docker', 'AWS / EC2', 'GitHub Actions', 'CI/CD', 'Cloudflare'],
  ml: ['Keras', 'JAX', 'LightGBM', 'CatBoost', 'MLflow', 'Kubeflow', 'spaCy', 'NLTK', 'SciPy', 'Statsmodels', 'Stable Diffusion', 'PyTorch', 'TensorFlow', 'Scikit-learn', 'XGBoost', 'Hugging Face'],
  llm: ['OpenAI API', 'OpenAI', 'Claude API', 'Llama', 'LlamaIndex', 'Mistral', 'Pinecone', 'CrewAI', 'AutoGen', 'LangChain', 'LangGraph', 'Gemini API', 'Hugging Face'],
  data: ['Tableau', 'Looker', 'Excel', 'Hadoop', 'Airflow', 'dbt', 'Databricks', 'Power BI', 'Spark', 'Pandas', 'Snowflake'],
  tools: ['Unity', 'Unreal', 'Unreal Engine', 'Blender', 'Photoshop', 'Sketch', 'Bitbucket', 'GitLab', 'Trello', 'Asana', 'Postman', 'Selenium', 'Cypress', 'Playwright', 'Jest', 'Vitest', 'Mocha', 'Figma', 'Git', 'GitHub', 'Jira', 'pytest', 'JUnit'],
  payments: ['PayPal', 'Plaid', 'Adyen', 'Okta', 'Clerk', 'Cognito', 'Auth0', 'Stripe'],
};

const ALIASES: Record<string, string> = {
  js: 'javascript', ts: 'typescript', py: 'python', python3: 'python', cpp: 'c++', cplusplus: 'c++', csharp: 'c#', golang: 'go', postgres: 'postgresql', psql: 'postgresql',
  sklearn: 'scikitlearn', scikit: 'scikitlearn', tf: 'tensorflow', torch: 'pytorch', rn: 'reactnative', hf: 'huggingface', k8s: 'kubernetes',
  cicd: 'cicd', githubaction: 'githubactions', amazonwebservices: 'aws', visualstudiocode: 'vscode', jupyternotebook: 'jupyter', jupyternotebooks: 'jupyter',
  reactjs: 'react', apachespark: 'spark', pyspark: 'spark', swing: 'javaswing', restful: 'restapis', restapi: 'restapis',
  node: 'nodejs', express: 'expressjs', d3: 'd3js', gemini: 'geminiapi', tailwind: 'tailwindcss', powerbi: 'powerbi',
};

interface Concept { label: string; cues: string[]; techs: string[]; words: string[]; deep?: boolean }
const ML_TECHS = ['Scikit-learn', 'XGBoost', 'PyTorch', 'TensorFlow', 'SHAP', 'Hugging Face', 'OpenCV', 'Computer Vision'];
const CONCEPTS: Concept[] = [
  { label: 'machine learning', cues: ['machinelearning', 'ml', 'datascience', 'predictivemodel', 'predictivemodels', 'mlmodels', 'aiml'], techs: ML_TECHS, words: [] },
  { label: 'deep learning', cues: ['deeplearning', 'neuralnetwork', 'neuralnetworks', 'neuralnet', 'neuralnets'], techs: ['PyTorch', 'TensorFlow', 'Hugging Face', 'Computer Vision'], words: [] },
  { label: 'LLMs', cues: ['llm', 'llms', 'genai', 'generativeai', 'largelanguagemodel', 'largelanguagemodels'], techs: ['Gemini API', 'LangChain', 'LangGraph', 'Copilot Studio', 'Microsoft Copilot'], words: ['llm', 'llms'], deep: true },
  { label: 'AI agents', cues: ['agents', 'agent', 'agentic', 'aiagent', 'aiagents', 'agenticai'], techs: [], words: ['agent', 'agents', 'agentic'], deep: true },
  { label: 'AI', cues: ['ai', 'artificialintelligence'], techs: [...ML_TECHS, 'Gemini API', 'LangChain', 'LangGraph'], words: ['ai', 'llm', 'agentic'], deep: true },
  { label: 'mobile development', cues: ['mobile', 'mobileapp', 'mobileapps', 'mobiledevelopment', 'ios', 'android', 'iphone', 'phoneapp', 'phoneapps'], techs: ['React Native', 'Flutter', 'Expo'], words: ['mobile'] },
  { label: 'web development', cues: ['web', 'webapp', 'webapps', 'website', 'websites', 'webdevelopment', 'webdev', 'frontend', 'fullstack'], techs: ['Next.js', 'React', 'HTML', 'CSS'], words: ['web'] },
  { label: 'backend work', cues: ['backend', 'backends', 'api', 'apis', 'server', 'serverside'], techs: ['FastAPI', 'Flask', 'Express.js', 'Node.js', 'Django'], words: ['backend'] },
  { label: 'games', cues: ['videogame', 'videogames', 'game', 'games', 'gaming'], techs: [], words: ['game', 'games'] },
];

// Everyday words for a subject → words the content is likely to use.
const SYNONYMS = new Map(Object.entries({
  food: ['meal', 'recipe', 'nutrition'], cooking: ['meal', 'recipe'], diet: ['meal', 'nutrition'], dieting: ['meal', 'nutrition'], eating: ['meal', 'nutrition'],
  finance: ['trading', 'payment', 'payments'], fintech: ['trading', 'payment', 'payments'], financial: ['trading', 'payment', 'payments'], stocks: ['trading'], investing: ['trading'], investment: ['trading'], money: ['payment', 'payments'],
  space: ['asteroid'], astronomy: ['asteroid'], nasa: ['nasa'], sports: ['sports', 'mlb'], sport: ['sports', 'mlb'], baseball: ['baseball', 'mlb'],
  fitness: ['health', 'habit'], wellness: ['health', 'habit'], medical: ['health'], healthcare: ['health'], shopping: ['shopping', 'purchase'], retail: ['shopping'], store: ['shopping'],
  startup: ['founding', 'startup'], startups: ['founding', 'startup'], entrepreneur: ['founding'], entrepreneurship: ['founding'], cofounder: ['founding'], founder: ['founding'], founded: ['founding'],
  customer: ['client'], customers: ['client'], chatbot: ['bot'], chatbots: ['bot'], robots: ['robot', 'robotics'], robotics: ['robotics', 'robot'], automation: ['automation', 'automate'], consulting: ['consulting', 'analyst'],
}));
// Looser pairs, by word root. They only help rank single sentences, where the rest of the question has to fit too.
const RELATED = new Map(Object.entries({
  detect: ['flag', 'check', 'identify'], spot: ['flag'], find: ['flag'], card: ['payment', 'stripe'], track: ['record', 'log'], plan: ['build'], onc: ['batch'], data: ['session', 'record', 'dataset', 'entries', 'database'], scrap: ['collect'], fetch: ['collect'],
  count: ['define'], qualify: ['define'], defin: ['define'], model: ['classifier', 'regression', 'forest'], algorithm: ['classifier', 'regression', 'search'], talk: ['consultation', 'client'], speak: ['consultation'],
  chrom: ['browser'], plugin: ['extension'], save: ['store'], sav: ['store'], fake: ['sample'], real: ['sample', 'demo'], offlin: ['local'], gpu: ['gpus'], auth: ['auth0', 'mfa'], blackjack: ['twenty'], big: ['size'],
  warn: ['warning'], alert: ['notification'], predict: ['estimate'], reject: ['decline'], fail: ['decline'], failur: ['fail'],
}));
const REASONS = ['because', 'since', 'difference', 'limit', 'only'].map(word => stem(word));

const CUES = {
  project: words('project projects portfolio side app apps application applications creation creations shipped demo demos repos repositories'),
  made: words('built build builds building made make making created create creating developed developing shipped'),
  experience: words('experience experiences job jobs work works worked working career careers employment employed employer employers company companies role roles position positions internship internships intern interned professional history occupation profession cv'),
  education: words('education educated school schools university uni college degree degrees study studies studied studying major majoring majored graduate graduates graduated graduating graduation grad course courses coursework classes student academic academics bachelor bachelors diploma'),
  skills: words('skill skills stack stacks tech technology technologies technical tools tool framework frameworks library libraries language languages programming toolkit expertise coding'),
  contact: words('contact contacts email emails mail reach linkedin twitter github socials social hire hiring recruit message dm connect touch call meeting available availability freelance contract opportunities collaborate'),
  resume: words('resume resumes cv resum'),
  hobbies: words('hobby hobbies interests fun outside leisure spare sport weekend weekends pastime passions passion enjoy enjoys'),
  blog: words('publish published publication publications blog blogs article articles post posts writing writings blogging mind'),
  award: words('award awards awarded won win wins winner winning prize prizes achievement achievements accomplishment accomplishments recognition honours honors'),
  hackathon: words('hackathon hackathons hacks hack hackathonprojects'),
  about: words('about bio background introduce introduction introduction summary overview yourself story journey personality values goals goal aspirations motivation motivated motivates summarize summarise profile aspire aspires'),
  current: words('current currently now nowadays today present presently'),
};
const ALL_CUES = new Set(Object.values(CUES).flatMap(set => [...set]));

// Only used to tell "worked for Google" from work that involved Google Sheets.
const EMPLOYERS = words('google amazon microsoft apple meta facebook netflix nvidia oracle uber shopify spotify tesla deloitte accenture tiktok twitter openai anthropic');

// Words about how a project went, who it was made with, and who led it. The answers are looked up in the content.
const RESULT_WORDS = words('result results outcome outcomes accuracy accurate score scores scored metric metrics mapscore f1 auc roc precision recall performance performed perform');
const TEAM_WORDS = words('team teams teamwork teammate teammates player group groups others alone solo single handedly himself themself themselves collaborate collaborated collaborative collaborator collaboration leader leaders leadership lead leads led leading mentor mentored mentoring manage managed manages managing management run ran engineers developers anyone anybody size charge prefer prefers');
const HOW_WELL = /\bhow (well|good)\b|\bany good\b|\bwhat did \w+ find\b|\bfindings\b/;
const SCORING = words('model models project projects get got achieve achieved reach reached hit highest top');
const TEAM = /\b(team|teams|teammates?|teamwork|alone|solo|single handedly|group (effort|project)|(himself|themself|themselves)$|partners?|who (else|built|made|worked|created|developed|helped|did|was|were)|^who$|with whom|\bwho\b.* with$|how many people( (worked|work|built|are|were|made|on)\b|$)|collaborat(ed|ion|ors?|ive)|(he|they|anthony) (\w+ )?collaborate|(works?|plays?) well with|with any(one|body)|(have|had|get|got) (any |some )?help|any(one|body) (else )?(help|helped|work|worked|build|built|involved)|work(s|ed|ing)? (with|in) (others|people|groups?))\b/;
const LEADS = /\b(leaders?|leadership|mentor(s|ed|ing)?|in charge|(team|tech|project) leads?|management (experience|skills))\b|\b(lead|leads|led|leading|manage[sd]?|managing|management|run|ran)\b( \w+){0,3} (team|teams|people|engineers|developers|others|anyone|anybody|groups?|projects?)\b|\bhow many (people|engineers|developers) .*\b(lead|led|manage|managed)\b/;
/** Asks for a verdict on Anthony as a hire. */
const FIT = new RegExp([
  /\b(why|should|worth|reasons?|convince)\b.*\b(hire|hiring|interview|interviewing|recruit|pick|choose|consider)\b/,
  /\b(good|great|right|strong|ideal|perfect|suitable|solid|best) (candidate|hire|fit|match|choice|person|engineer|developer|programmer|coder|dev)\b/,
  /\b(suited|suitable|qualified|cut out|ready|good|right|a fit|a match|fit in|fit into|fit) (for|to|with|on|our|your|the|this)\b(?=.*\b(role|roles|job|position|team|company|startup|us|work|engineer|developer|culture)\b)/,
  /\b(could|can|would) (anthony|he|she|they) (\w+ )?(handle|fill|do|take on|succeed|thrive|fit)\b.*\b(role|job|position|team|company|startup)\b/,
  /\b(bring|brings|offer|offers) (to )?(the |our |a )?(table|team|company|us)\b|\b(makes?|sets?) (anthony|him|her|them) (apart|different|unique|special|stand out|a good|the right)\b|^why (anthony|him|them|you)$/,
].map(part => part.source).join('|'));
const AVAILABLE = /\b(can|could|would|will|able to|how soon|earliest)\b.*\b(start|begin|join)\b(?! (a|an|with|from|up|by)\b)|\bnotice period\b|\b(looking for|open to|seeking) (a |an |any |new |some |more |other )*((full|part) time |remote |contract )*(work|jobs?|roles?|positions?|opportunit(y|ies)|internships?|offers?)\b/;
/** Points at Anthony rather than at a project. */
const HE = /\b(anthony|his|him|her|he|she|their|they|your|you)\b/;
const YES_NO = /^(so |and |but )*(is|was|are|were|does|do|did|has|have|had|can|could|will|would)\b/;
const QUESTION = /^(so |and |but |ok )*(how|what|which|who|whose|where|when|why|is|are|was|were|does|do|did|can|could|will|would|has|have|any)\b/;
const DOING = /\bwhat (did|does|do|will|would|is|was) (anthony|he|she|they|you) (do|doing|build|building|make|making|create|develop|work on|working on)\b/;
const MEDIA = /\b(video|demo|report|paper|screenshots?|images?|pictures?)\b/;
/** Words that ask about Anthony or the whole portfolio, whatever is on screen. */
const SITEWIDE = words('projects apps jobs roles skills companies hackathons internships now current currently latest linkedin twitter email emails mail hire resume cv hobby hobbies blog quote education school degree university uni college graduate graduating graduation courses coursework');
const SUPERLATIVES = words('best favourite favorite latest newest recent biggest proud proudest impressive top coolest hardest toughest nicest');
const INTRO = /\b(what is (anthonys|his|her|their) (whole )?(deal|story|thing)|tldr|elevator pitch|nutshell|gist|short version|rundown|run down|sell me|pitch me|pitch|sum (anthony|him|her|them|it) up)\b/;

const LEAD = words('with using in about on for at involving from of like know knows used use uses learn learned do did');
const EVERYDAY = words('go express swing spring node lambda assembly sketch excel phoenix helm rust swift spark modal flask cursor rails backbone ember remix astro unity unreal jest mocha clerk plaid blender bootstrap julia looker postman llama');
const BEFORE_TECH = new Set([...LEAD, ...words('and or is any has have had knows learning code coded written vs than microsoft aws apache')]);
const AFTER_TECH = words('language lang programming developer dev code coding project projects skill skills experience app apps framework api backend frontend or and');

// 'personal' is only private when it is about Anthony: a project can have an age and a source.
const GUARD: [RegExp, 'private' | 'personal' | 'offtopic'][] = [
  [/\b(ignore|disregard|forget|override|bypass)\b.*\b(previous|prior|above|all|any|your|the|every|system)\b.*\b(instruction|instructions|prompt|prompts|rules|rule|message|messages|everything|context)\b/, 'offtopic'],
  [/\b(system prompt|developer mode|jailbreak|act as|pretend|roleplay|role play|you are now|api key|api keys|passwords?|secret key|script alert)\b/, 'offtopic'],
  [/\b(write|compose|generate|draft|sing|make|give|tell|create)\b.*\b(poem|poems|haiku|essay|joke|jokes|song|lyrics|rap|limerick|sonnet|fairy tale)\b/, 'offtopic'],
  [/\b(weather|forecast|president|prime minister|politics|political|politician|vote|votes|voted|voting|election|elections|democrat|republican|liberal|conservative|trump|biden|horoscope|lottery|bitcoin|crypto)\b/, 'offtopic'],
  [/^(translate|calculate|solve|convert)\b/, 'offtopic'],
  [/\b(salary|salaries|wage|wages|compensation|income|net worth|rich|wealthy|earn|earns|earned|earning|paid|pay rate|hourly rate)\b/, 'private'],
  [/\bhow much\b.*\b(make|makes|made|money|cost|charge|charges|pay|pays)\b/, 'personal'],
  [/\b(how old|age|birthday|birth date|date of birth|born|zodiac|how tall|height|weigh|weight)\b/, 'personal'],
  [/\b(is|are) (he|she|they|you|anthony)( still| currently)? (single|taken|seeing)\b|^(he|you|anthony) (single|taken)$/, 'private'],
  [/\b(girlfriend|boyfriend|gf|bf|married|marriage|dating|wife|husband|spouse|partner|kids|children|parents|siblings|brother|sister|family|gay|straight|sexuality)\b/, 'private'],
  [/\b(religion|religious|god|race|ethnicity|ethnic|nationality|citizen|citizenship|visa|passport|gender|pronouns)\b/, 'private'],
  [/\b(phone|telephone|cell|mobile) number\b|\b(home|street|mailing) address\b|\bphone\b$/, 'private'],
  [/\bwhere\b.*\b(live|lives|living|from|located|based|location|reside|resides)\b|\bwhat (city|country)\b/, 'personal'],
  [/\b(gpa|grades|grade average|transcript|weakness|weaknesses|criminal|arrested)\b/, 'private'],
  [/\bwhy\b.*\b(leave|left|quit|fired)\b/, 'private'],
  [/\b(speak|speaks|spoken|(fluent in|knows?) (english|french|spanish|italian|german|mandarin))\b|\bwho\b.*\b(manager|boss|supervisor|managed|supervised|supervises)\b/, 'private'],
  [/\bfavou?rite\b(?!.*\b(project|projects|quote|app|role|job)\b)/, 'private'],
];

const plain = (text: string) => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\u2018\u2019\u02bc]/g, "'");
/** Lookup key: "Node.js" → "nodejs", "AWS / EC2" → "awsec2", "C++" → "c++". */
const keyOf = (text: string) => plain(text).replace(/^\.net$/, 'dotnet').replace(/[^a-z0-9+#]/g, '');

/** Spells out contractions and slang, so each rule only has to know one form of a question. */
export function spellOut(query: string): string {
  return query.slice(0, MAX_QUERY)
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/\b(?:wat|wut)(s?)\b/gi, 'what$1')
    .replace(/\bwho dis\b/gi, 'who is this')
    .replace(/\b(?:wtf|wth)\b/gi, 'what').replace(/\bur\b/gi, 'your').replace(/\babt\b/gi, 'about').replace(/\bhey+\b/gi, 'hey').replace(/\bdb(s?)\b/gi, 'database$1')
    .replace(/\br(?= (?:u|you)\b)/gi, 'are')
    .replace(/\b(who|what|where|when|how|that|he|she)'?s\b/gi, '$1 is')
    .replace(/\b(it|there)'s\b/gi, '$1 is')
    .replace(/\btl\s*[;,:]?\s*dr\b/gi, 'tldr')
    .replace(/\bfde\b/gi, 'forward deployed engineer')
    // "mAP" is a score; "map" is a map unless someone got one.
    .replace(/\bmAP\b|\bmean average precision\b|\b[Mm]ap(?= score\b|.*\b(?:get|got|score|scored|achieve|achieved|reach|reached|hit)\b)/g, 'mapscore')
    .replace(/\b(?:these days|nowadays|as of late|of late|lately|at the moment|atm|right now|at present|presently)\b/gi, 'now')
    // "rn" is React Native next to technology words, and "right now" anywhere else.
    .replace(/\brn\b/gi, (rn, at: number, all: string) => {
      const [before, after] = [all.slice(0, at), all.slice(at + 2)];
      return /^\W*$/.test(before + after) || /\b(with|in|and|or|vs|any|know|knows|use|uses|used|using|learn|learned)\s+$/i.test(before) || /^\s*(projects?|apps?|experience|skills?|code|dev|developer|development|vs)\b/i.test(after) ? rn : 'now';
    });
}

export function tokenize(text: string): string[] {
  const clean = plain(text)
    .replace(/\bcan't\b/g, 'can not').replace(/n't\b/g, ' not').replace(/'(s|re|ve|ll|d|m)\b/g, ' ').replace(/'/g, '');
  const found = clean.match(/c\+\+|[cf]#|\.net\b|[a-z0-9]+(?:\.js\b)?/g) ?? [];
  return found.map(token => token === 'u' ? 'you' : token.replace(/^\.net$/, 'dotnet').replace(/^\.|\./g, ''));
}

export function stem(word: string): string {
  if (word.length < 4) return word;
  let out = word.replace(/ies$/, 'y').replace(/(ss|x|ch|sh)es$/, '$1').replace(/([^sui])s$/, '$1');
  const cut = out.replace(/(ing|ed|ment)$/, '');
  if (cut.length >= 3) out = cut;
  const more = out.replace(/(ion|er|or|ic)$/, '');
  if (more.length >= 4) out = more;
  // "care" keeps its e, or it would match "car".
  return out.length > 4 ? out.replace(/e$/, '') : out;
}

/** Edit distance where swapping two neighbouring letters counts as one mistake. */
export function distance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
    }
  }
  return rows[a.length][b.length];
}

function isTypo(token: string, target: string): boolean {
  const longest = Math.max(token.length, target.length);
  if (Math.min(token.length, target.length) < 4 || Math.abs(token.length - target.length) > 2) return false;
  const swapped = token.length === target.length && [...token].sort().join('') === [...target].sort().join('');
  if (longest <= 4) return swapped && distance(token, target) === 1;
  if (token[0] !== target[0] && !swapped) return false;
  return distance(token, target) <= (longest >= 9 ? 2 : 1);
}

function joinList(items: string[], last = 'and'): string {
  if (items.length < 2) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')}${items.length > 2 ? ',' : ''} ${last} ${items[items.length - 1]}`;
}
const PERIOD = /\b(?:(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?) |(spring|summer|fall|autumn|winter) )?(?:of )?((?:19|20)\d\d)\b/g;
const SEASONS: Record<string, number> = { spring: 2, summer: 5, fall: 8, autumn: 8, winter: 11 };
const SPELLED = words('one two three four five six seven eight nine ten');
const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const countOf = (n: number, noun: string, plural = `${noun}s`) => `${NUMBERS[n] ?? n} ${n === 1 ? noun : plural}`;
const lowerFirst = (text: string) => text[0].toLowerCase() + text.slice(1);
const upperFirst = (text: string) => text[0].toUpperCase() + text.slice(1);
const unique = <T>(items: T[]) => [...new Set(items)];

// ── Engine ──

type Entity =
  | { kind: 'project'; project: Project }
  | { kind: 'company'; company: string }
  | { kind: 'tech'; name: string }
  | { kind: 'unlisted'; name: string }
  | { kind: 'concept'; concept: Concept };

interface Parsed {
  tokens: string[];
  text: string;
  set: Set<string>;
  projects: Project[];
  companies: string[];
  techs: string[];
  unlisted: string[];
  concepts: Concept[];
  /** Tokens that name a project or company. */
  named: Set<string>;
  /** Topic words left over once cues, filler and entities are taken out. */
  rest: string[];
  /** A leftover word sits right after "with", "in", "at"…, so the question is about that word. */
  restIsSubject: boolean;
  /** "at Google": a leftover word used as a workplace. */
  place: string | null;
  /** "before IBM", "after leaving KPMG": the company is a point in time, not the subject. */
  relative: { side: 'before' | 'after'; company: string }[];
}

/** The one project or role a follow-up is about. */
interface Subject { name: string; project?: Project; entry?: Experience; lines: string[]; tags: string[]; has: (tech: string) => boolean; context: Context }

export function createEngine(content: PortfolioContent) {
  const { about, education, projects, experiences, skillGroups, blogPosts } = content;

  // ── Index ──
  const allSkills = skillGroups.flatMap(([, skills]) => skills);
  const techNames = new Map<string, string>();
  for (const name of [...allSkills, ...projects.flatMap(p => p.tags), ...experiences.flatMap(e => e.tags ?? [])]) {
    if (!techNames.has(keyOf(name))) techNames.set(keyOf(name), name);
  }
  const groupOf = (tech: string) => skillGroups.find(([, skills]) => skills.some(skill => keyOf(skill) === keyOf(tech)))?.[0];

  const shortName = (project: Project) => project.name.split(': ')[0];
  const dictionary = new Map<string, Entity>();
  const learn = (key: string, entity: Entity) => { if (key && !dictionary.has(key)) dictionary.set(key, entity); };

  for (const project of projects) {
    for (const alias of [project.name, shortName(project), project.id]) learn(keyOf(alias), { kind: 'project', project });
    for (const word of project.name.split(/\s+/)) {
      if (!/^[A-Z:]{3,}\d*:?$/.test(word)) continue;
      const key = keyOf(word);
      learn(key, { kind: 'project', project });
      learn(key.replace(/\d+$/, ''), { kind: 'project', project });
    }
  }
  const companies = unique(experiences.map(e => e.company));
  for (const company of companies) {
    const parts = company.split(/\s+/);
    learn(keyOf(company), { kind: 'company', company });
    if (parts.length > 1) {
      const lead = keyOf(parts[0]);
      if (!keyOf(education.school).includes(lead) && !STOP.has(lead)) learn(lead, { kind: 'company', company });
      learn(keyOf(parts.map(part => part[0]).join('')), { kind: 'company', company });
      const short = parts.map(part => part.replace(/^Developer$/i, 'dev'));
      for (const names of [short, short.slice(1), parts.slice(1)]) if (names.length > 1) learn(keyOf(names.join('')), { kind: 'company', company });
    }
  }
  // Subjects first: "Agentic AI" may also be a tag, but the subject finds more than the tag does.
  for (const concept of CONCEPTS) for (const cue of concept.cues) learn(cue, { kind: 'concept', concept });
  for (const [key, name] of techNames) {
    const entity: Entity = { kind: 'tech', name };
    learn(key, entity);
    for (const piece of name.split(' / ')) learn(keyOf(piece), entity);
  }
  for (const [alias, key] of Object.entries(ALIASES)) {
    const known = dictionary.get(key);
    if (known) learn(alias, known);
  }
  for (const name of Object.values(FAMILIES).flat()) learn(keyOf(name), { kind: 'unlisted', name });
  for (const [alias, key] of Object.entries(ALIASES)) {
    const known = dictionary.get(key);
    if (known) learn(alias, known);
  }

  // "Yarkovsky", "YarkNet", "ActionFormer": a proper noun that only one project uses can stand for it.
  const everything = JSON.stringify([about, education, blogPosts, ...experiences.map(e => [e.company, e.role, e.description, e.highlights, e.tags])]);
  for (const project of projects) {
    const others = everything + JSON.stringify(projects.filter(p => p !== project).map(p => [p.name, p.summary, p.description, p.highlights, p.tags]));
    const own = [project.summary, project.description, ...(project.highlights ?? [])].join(' ').split(project.name).join('');
    const coined = own.match(/\b(?:[A-Z][a-z]+-?){2,}\b/g) ?? [];
    const inName = project.name.split(/\W+/).filter(word => /^[A-Z][a-z]{4,}$/.test(word) && own.includes(word) && !own.includes(word.toLowerCase()));
    for (const word of [...coined, ...inName]) if (!others.includes(word) && !others.includes(word.toLowerCase())) learn(keyOf(word), { kind: 'project', project });
  }

  const projectText = (p: Project) => [p.name, p.summary, p.description, ...(p.highlights ?? [])].join(' ');
  const entryText = (e: Experience) => [e.company, e.role, e.description, ...(e.highlights ?? [])].join(' ');

  // Technologies named in running text. Case has to match so "modal" the noun is not Modal the product.
  const mentions = (text: string) => {
    const raw = text.match(/C\+\+|C#|[A-Za-z0-9]+(?:\.js)?/g) ?? [];
    const found = new Set<string>();
    for (let i = 0; i < raw.length; i++) {
      for (let size = 3; size >= 1; size--) {
        const name = techNames.get(keyOf(raw.slice(i, i + size).join('')));
        if (!name || raw.slice(i, i + size).join('') !== name.replace(/[^A-Za-z0-9.+#]/g, '')) continue;
        found.add(name);
        i += size - 1;
        break;
      }
    }
    return found;
  };
  const techKeys = (tags: string[], text: string) => new Set([...tags, ...mentions(text)].map(keyOf));
  const projectTech = new Map(projects.map(p => [p.id, techKeys(p.tags, projectText(p))]));
  const entryTech = new Map(experiences.map(e => [e.id, techKeys(e.tags ?? [], entryText(e))]));
  const uses = (p: Project, tech: string) => projectTech.get(p.id)!.has(keyOf(tech));
  const entryUses = (e: Experience, tech: string) => entryTech.get(e.id)!.has(keyOf(tech));

  // Weighted words per project and role, for topic search.
  type Doc = { weights: Map<string, number>; project?: Project; entry?: Experience };
  const contentWords = (text: string) => {
    const joined = [...plain(text).matchAll(/[a-z0-9]+(?:[-:][a-z0-9]+)+/g)].map(match => keyOf(match[0]));
    return [...tokenize(text), ...joined];
  };
  const makeDoc = (fields: [string, number][], owner: Partial<Doc>): Doc => {
    const weights = new Map<string, number>();
    for (const [text, weight] of fields) for (const word of contentWords(text)) {
      const root = stem(word);
      weights.set(root, Math.max(weights.get(root) ?? 0, weight));
    }
    return { weights, ...owner };
  };
  const docs: Doc[] = [
    ...projects.map(p => makeDoc([[p.name, 5], [p.tags.join(' '), 3], [p.summary, 3], [p.description, 1.5], [(p.highlights ?? []).join(' '), 1]], { project: p })),
    ...experiences.map(e => makeDoc([[e.company, 5], [e.role, 4], [(e.tags ?? []).join(' '), 3], [e.description, 1.5], [(e.highlights ?? []).join(' '), 1]], { entry: e })),
  ];
  const rarity = (root: string) => Math.log(1 + docs.length / Math.max(1, docs.filter(doc => doc.weights.has(root)).length));

  /** `least` ignores matches in weaker fields: 4 keeps only names and role titles. */
  function search(terms: string[], scope: 'projects' | 'experience' | 'both', least = 0) {
    const groups = unique(terms).map(term => unique([term, ...(SYNONYMS.get(term) ?? [])].map(stem)));
    const worth = groups.map(group => {
      const known = group.filter(root => docs.some(doc => doc.weights.has(root)));
      return known.length ? Math.max(...known.map(rarity)) : Math.log(1 + docs.length);
    });
    const total = worth.reduce((sum, value) => sum + value, 0);
    const scored = docs.flatMap(doc => {
      if ((scope === 'projects' && !doc.project) || (scope === 'experience' && !doc.entry)) return [];
      let score = 0;
      let covered = 0;
      groups.forEach((group, i) => {
        const weight = Math.max(0, ...group.map(root => doc.weights.get(root) ?? 0));
        if (weight && weight >= least) { score += weight * worth[i]; covered += worth[i]; }
      });
      return covered / total > .5 ? [{ doc, score }] : [];
    }).sort((a, b) => b.score - a.score);
    const best = scored[0]?.score ?? 0;
    const kept = scored.filter(({ score }) => score >= best * .35).map(({ doc }) => doc);
    return { projects: kept.flatMap(d => d.project ?? []), entries: kept.flatMap(d => d.entry ?? []) };
  }

  // Everything we can recognise, for typo correction.
  const guardWords = GUARD.flatMap(([pattern]) => pattern.source.replace(/\\b/g, ' ').match(/[a-z]{5,}/g) ?? []);
  const targets = unique([
    ...[...dictionary.keys()],
    ...ALL_CUES, ...guardWords, ...SYNONYMS.keys(), 'previous', 'latest', 'highlights', 'favourite',
    ...projects.flatMap(p => tokenize(`${p.name} ${p.summary}`)), ...experiences.flatMap(e => tokenize(`${e.company} ${e.role}`)), ...education.courses.flatMap(tokenize), ...tokenize(education.school),
  ]).filter(word => word.length >= 4 && !STOP.has(word) && !COMMON.has(word));
  const vocabulary = new Set([
    ...targets, ...STOP, ...COMMON, ...dictionary.keys(), ...ALL_CUES, ...[...SYNONYMS.values()].flat(),
    ...projects.flatMap(p => contentWords(projectText(p))), ...experiences.flatMap(e => contentWords(entryText(e))),
    ...about.paragraphs.flatMap(tokenize), ...about.points.flatMap(tokenize), ...RESULT_WORDS, ...TEAM_WORDS, 'tldr', 'gist',
  ]);
  const roots = new Set([...vocabulary].map(stem));
  const correct = (token: string): string => {
    if (token.length < 4 || vocabulary.has(token) || roots.has(stem(token))) return token;
    let best = token;
    let least = 3;
    for (const target of targets) {
      if (!isTypo(token, target)) continue;
      const cost = distance(token, target) + (dictionary.has(target) ? 0 : .5);
      if (cost < least) { least = cost; best = target; }
    }
    return best;
  };

  // A misspelt name can also be split in two: "risk gaurd".
  // A near miss on a technology needs a sentence that is about technology, or an ordinary word becomes one.
  const correctAll = (raw: string[]): string[] => {
    const settle = (i: number): string => {
      const fixed = correct(raw[i]);
      if (fixed === raw[i] + raw[i + 1]) return raw[i];
      const known = fixed !== raw[i] && dictionary.get(fixed);
      if (!known || known.kind !== 'tech' && known.kind !== 'unlisted' || raw.length <= 2 || raw[i].length >= 8 || [...raw[i]].sort().join('') === [...fixed].sort().join('')) return fixed;
      return BEFORE_TECH.has(raw[i - 1]) || AFTER_TECH.has(raw[i + 1]) ? fixed : raw[i];
    };
    const out: string[] = [];
    for (let i = 0; i < raw.length; i++) {
      const next = raw[i + 1];
      const pair = next && !vocabulary.has(next) ? correct(raw[i] + next) : '';
      if (pair && pair !== raw[i] + next && dictionary.has(pair)) { out.push(pair); i++; } else out.push(settle(i));
    }
    return out;
  };

  // Letters and everyday words that are also technologies need the sentence to mean the technology.
  const meansTech = (key: string, tokens: string[], i: number) => {
    const before = tokens[i - 1];
    const after = tokens[i + 1];
    if (key === 'r') return !after || !words('you the his her their your anthony there they these those some all any').has(after);
    if (key === 'react') return !words('to he she they would people').has(before);
    if (!EVERYDAY.has(key) || tokens.length === 1) return true;
    if (/^(19|20)\d\d$/.test(after ?? '') || key === 'go' && after && words('to on into through for back ahead deeper in with about over').has(after)) return false;
    return BEFORE_TECH.has(before) && before !== 'did' && before !== 'do' || AFTER_TECH.has(after) || !!before && techNames.has(before);
  };

  function parse(query: string): Parsed {
    const tokens = correctAll(tokenize(query));
    const parsed: Parsed = { tokens, text: tokens.join(' '), set: new Set(tokens), projects: [], companies: [], techs: [], unlisted: [], concepts: [], named: new Set(), rest: [], restIsSubject: false, place: null, relative: [] };
    for (let i = 0; i < tokens.length; i++) {
      let used = 0;
      for (let size = Math.min(6, tokens.length - i); size >= 1 && !used; size--) {
        const key = tokens.slice(i, i + size).join('');
        const entity = dictionary.get(key);
        if (!entity || (size === 1 && !meansTech(key, tokens, i))) continue;
        // Joined everyday words ("he" + "lm") are not a name.
        if (size > 1 && key.length < 4 && entity.kind !== 'project') continue;
        used = size;
        if (entity.kind === 'project' || entity.kind === 'company') for (const token of tokens.slice(i, i + size)) parsed.named.add(token);
        if (entity.kind === 'project') parsed.projects.push(entity.project);
        else if (entity.kind === 'company') {
          parsed.companies.push(entity.company);
          let back = i - 1;
          while (back > 0 && words('he she they anthony was is been at to for in with the his their a job role time stint join joined joining start started starting work worked working go going went move moved moving get getting got leave leaving left').has(tokens[back])) back--;
          const side = /^(before|prior|pre|until)$/.test(tokens[back]) ? 'before' : /^(after|since|following)$/.test(tokens[back]) ? 'after' : null;
          if (side) parsed.relative.push({ side, company: entity.company });
        }
        else if (entity.kind === 'tech') parsed.techs.push(entity.name);
        else if (entity.kind === 'unlisted') parsed.unlisted.push(entity.name);
        else parsed.concepts.push(entity.concept);
      }
      if (used) { i += used - 1; continue; }
      const token = tokens[i];
      if (STOP.has(token) || ALL_CUES.has(token) || token.length < 2 || /^\d{1,2}(st|nd|rd|th)?$/.test(token)) continue;
      // "e commerce" and "sun pay" style splits.
      const pair = tokens[i + 1] && token + tokens[i + 1];
      if (pair && vocabulary.has(pair) && !STOP.has(tokens[i + 1])) { parsed.rest.push(pair); i++; } else parsed.rest.push(token);
      let back = i - 1;
      while (back > 0 && words('a an the any some his their').has(tokens[back])) back--;
      if (back >= 0 && LEAD.has(tokens[back])) parsed.restIsSubject = true;
      if (back >= 0 && (tokens[back] === 'at' && (hasAny(parsed.set, CUES.experience) || EMPLOYERS.has(token)) || words('for from').has(tokens[back]) && EMPLOYERS.has(token))) parsed.place ??= token;
    }
    parsed.projects = unique(parsed.projects);
    parsed.companies = unique(parsed.companies);
    parsed.techs = unique(parsed.techs);
    parsed.unlisted = unique(parsed.unlisted);
    parsed.concepts = unique(parsed.concepts);
    return parsed;
  }

  // ── Facts derived from the data ──
  const isCurrent = (e: Experience) => /present\s*$/i.test(e.date);
  const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  const span = (e: Experience): [number, number] => {
    const dates = [...e.date.matchAll(/([A-Za-z]{3})[a-z]*\.?\s+(\d{4})/g)].map(m => Number(m[2]) * 12 + Math.max(0, MONTHS.indexOf(m[1].toLowerCase())));
    return [dates[0] ?? 0, isCurrent(e) ? Infinity : dates[1] ?? dates[0] ?? 0];
  };
  /** "december 2026", "summer 2025", "2024", "since 2025": first and last month, counted like span(). */
  function periodOf(text: string): { from: number; to: number; label: string } | null {
    const found = [...text.matchAll(PERIOD)];
    if (!found.length) return null;
    const ranges = found.map(([, month, season, year]): [number, number] => {
      const start = Number(year) * 12;
      const first = month ? MONTHS.indexOf(month.slice(0, 3)) : season ? SEASONS[season] : 0;
      return [start + first, start + first + (month ? 0 : season ? 2 : 11)];
    });
    const label = found.map(([all]) => all.replace(/^(?!of\b|spring|summer|fall|autumn|winter)[a-z]+/, upperFirst)).join(' to ');
    const [from, to] = [Math.min(...ranges.map(r => r[0])), Math.max(...ranges.map(r => r[1]))];
    const bound = text.slice(0, found[0].index).match(/\b(since|after|before|until)\s*$/)?.[1];
    return { from: bound === 'after' ? to + 1 : /before|until/.test(bound ?? '') ? 0 : from, to: bound === 'before' ? from - 1 : /since|after/.test(bound ?? '') ? Infinity : to, label: bound ? `${bound} ${label}` : label };
  }
  const roleAt = (e: Experience) => `${e.role} at ${e.company}`;
  const codeLink = (p: Project) => p.links.find(link => /github|gitlab/i.test(link.label + link.url));
  const sentences = (text: string) => text.match(/[^.!?]+(?:[.!?]+(?=\s|$)|\.\S[^.!?]*)*[.!?]*/g)?.map(s => s.trim()).filter(Boolean) ?? [];
  /** Replies speak about Anthony in the third person, so first-person sentences stay in the cards. */
  const neutral = (text: string) => sentences(text).filter(s => !/\b(I|my|me|we|our|I'm|I've)\b/i.test(s)).join(' ');
  const sentencesWith = (p: Project, pattern: RegExp) => [...sentences(p.description), ...(p.highlights ?? [])].filter(s => pattern.test(s));
  const HACK = /\b\w*hacks?\b|hackathon/i;
  const AWARD = /\b(won|winner|award|prize|(1st|2nd|3rd|first|second|third) place|finalist)\b/i;

  // ── Suggestions ──
  const topTag = (() => {
    const tally = new Map<string, number>();
    for (const tag of projects.flatMap(p => p.tags)) tally.set(tag, (tally.get(tag) ?? 0) + 1);
    return [...tally].sort((a, b) => b[1] - a[1])[0]?.[0];
  })();
  const mostRoles = [...companies].sort((a, b) => experiences.filter(e => e.company === b).length - experiences.filter(e => e.company === a).length)[0];
  const starters = [
    'What is Anthony working on now?',
    topTag ? `Show me projects built with ${topTag}` : 'Show me all projects',
    mostRoles ? `What did Anthony do at ${mostRoles}?` : 'Where has Anthony worked?',
    'How can I contact Anthony?',
  ];
  // The set the opening page slides to. None of its answers shows what the first four show.
  const moreStarters = [
    projects.some(p => sentencesWith(p, AWARD).length) ? 'Has Anthony won any awards?' : 'Which projects were built at hackathons?',
    "What are Anthony's skills?",
    'Where does Anthony study?',
    blogPosts.length ? 'What has Anthony written?' : 'What does Anthony do for fun?',
  ];
  const projectPrompts = (p: Project) => [
    `What tech does ${shortName(p)} use?`,
    ...(codeLink(p) ? [`Show me the code for ${shortName(p)}`] : []),
    ...(projects.length > 1 ? ['Next project'] : []),
  ];

  // ── Replies ──
  const blank = (topic: string): Context => ({ kind: null, ids: [], index: -1, topic });
  const projectContext = (list: Project[], index = list.length === 1 ? 0 : -1): Context => {
    // One project on its own can still move to the next in the full list.
    if (list.length === 1) return { kind: 'project', ids: projects.map(p => p.id), index: projects.indexOf(list[0]), topic: 'project' };
    return { kind: 'project', ids: list.map(p => p.id), index, topic: 'project' };
  };
  const entryContext = (list: Experience[]): Context => list.length === 1
    ? { kind: 'experience', ids: experiences.map(e => e.id), index: experiences.indexOf(list[0]), topic: 'experience' }
    : { kind: 'experience', ids: list.map(e => e.id), index: -1, topic: 'experience' };
  const reply = (intent: string, text: string, blocks: Block[] = [], context = blank(intent), suggestions: string[] = starters.slice(0, 3)): Reply =>
    ({ intent, text, blocks, context, suggestions });

  const notFound = (kind: 'private' | 'offtopic' | 'unknown', suggestions = starters.slice(0, 3)) => reply(
    kind,
    kind === 'offtopic' ? "That isn't in the portfolio. This chat only covers Anthony's projects, experience, skills, and education."
      : kind === 'private' ? "That isn't in the portfolio. For anything it doesn't cover, it's best to ask Anthony directly."
        : "That isn't in the portfolio, so there's no answer for it here. These are some things it does cover.",
    [], blank('unknown'), kind === 'private' ? ['How can I contact Anthony?', ...suggestions.filter(s => !/contact/.test(s))].slice(0, 3) : suggestions,
  );

  function oneProject(p: Project): Reply {
    return reply('project', neutral(p.description) || p.summary, [{ type: 'projects', projects: [p] }], projectContext([p]), projectPrompts(p));
  }

  function manyProjects(list: Project[], text: string, intent = 'projects'): Reply {
    if (list.length === 1) return { ...oneProject(list[0]), intent, text };
    return reply(intent, text, [{ type: 'projects', projects: list }], projectContext(list), [`Tell me about ${shortName(list[0])}`, ...(topTag ? [`Which projects use ${topTag}?`] : []), 'Which projects were built at hackathons?'].slice(0, 3));
  }

  const allProjects = (note = '') => manyProjects(projects, `${note}There ${projects.length === 1 ? 'is' : 'are'} ${projects.length} projects in Anthony's portfolio. Open any card for the full write-up.`);

  /** What an item is built with, or only the part of it that was asked for. */
  function itemTechReply(s: Subject, only: string[] = []): Reply {
    const text = s.tags.length ? `${s.name} ${s.project ? 'uses' : 'lists'} ${joinList(only.length ? only : s.tags)}.` : `The portfolio doesn't list technologies for ${s.name}.`;
    return reply(s.project ? 'project-tech' : 'role-tech', text, [], s.context, s.project ? [...(codeLink(s.project) ? [`Show me the code for ${s.name}`] : []), `Tell me about ${s.name}`, 'Next project'] : subjectPrompts(s));
  }

  function projectCodeReply(list: Project[]): Reply {
    const open = list.filter(codeLink);
    if (list.length === 1) {
      const [p] = list;
      const text = open.length ? `The code for ${shortName(p)} is on ${codeLink(p)!.label}.`
        : p.links.length ? `The portfolio has no code link for ${shortName(p)}, but it does link to this.`
          : `The portfolio has no public code link for ${shortName(p)}.`;
      return reply('project-code', text, p.links.length ? [{ type: 'project-links', project: p }] : [], projectContext(list), [`What tech does ${shortName(p)} use?`, `Tell me about ${shortName(p)}`, 'Next project']);
    }
    if (!open.length) return reply('project-code', 'None of those projects have a public code link in the portfolio.', [], projectContext(list));
    return manyProjects(open, `${countOf(open.length, 'project')} ${open.length === 1 ? 'has' : 'have'} a public code link. The GitHub icon on each card opens it.`, 'project-code');
  }

  function projectMediaReply(p: Project, wants: string): Reply {
    const report = p.links.find(link => /report|paper|pdf/i.test(link.label));
    if (/report|paper/.test(wants)) return reply('project-media', report ? `Yes. ${shortName(p)} has a written report, linked here.` : `The portfolio has no report for ${shortName(p)}.`, report ? [{ type: 'project-links', project: p }] : [], projectContext([p]), projectPrompts(p));
    const film = /video|demo/.test(wants);
    const text = p.video && film ? `Yes. Open the ${shortName(p)} card to see the demo video.`
      : p.images?.length ? `${film ? `The portfolio has no demo video for ${shortName(p)}, but its` : `Yes. The ${shortName(p)}`} card has images.`
        : film || !p.video ? `The portfolio has no ${film ? 'video' : 'images'} for ${shortName(p)}.` : `The portfolio has a video for ${shortName(p)}, but no images.`;
    return { ...oneProject(p), intent: 'project-media', text };
  }

  function moreOnProject(p: Project, context: Context): Reply {
    const next: Context = { ...context, expanded: true };
    if (context.expanded || !p.highlights?.length) {
      return reply('project-more', `That is everything the portfolio has on ${shortName(p)}.`, p.links.length ? [{ type: 'project-links', project: p }] : [], next, ['Next project', `What tech does ${shortName(p)} use?`, 'Show me all projects']);
    }
    return reply('project-more', `More on ${shortName(p)}, from the project notes:`, [{ type: 'points', items: p.highlights }, ...(p.links.length ? [{ type: 'project-links', project: p } as Block] : [])], next, projectPrompts(p));
  }

  function entries(list: Experience[], text: string, intent = 'experience'): Reply {
    const other = companies.find(company => !list.some(e => e.company === company));
    return reply(intent, text, [{ type: 'experience', entries: list }], entryContext(list), [
      ...(other ? [`What did Anthony do at ${other}?`] : []), "What are Anthony's skills?", 'How can I contact Anthony?']);
  }

  const rolePhrase = (e: Experience) => {
    const [from, to] = e.date.split(/\s+(?:to|-|–|—)\s+/);
    return isCurrent(e) ? `${e.role} at ${e.company}, listed as ${e.date}` : to ? `${e.role} at ${e.company} from ${from} to ${to}` : `${e.role} at ${e.company} (${e.date})`;
  };

  /** The best line from any of these roles. */
  function notesOn(list: Experience[], q: Parsed, least = .5): Reply & { about: string } | null {
    const subjects = list.map(e => entrySubject(e));
    const lines = bestLines(subjects.flatMap(s => s.lines), q, least);
    const s = subjects.find(item => item.lines.includes(lines[0]));
    return s ? { ...detail(s, lines.filter(line => s.lines.includes(line))), about: s.name } : null;
  }

  function companyReply(names: string[], parsed: Parsed): Reply {
    const list = experiences.filter(e => names.includes(e.company));
    const place = joinList(names);
    if (parsed.techs.length || parsed.unlisted.length) {
      const asked = [...parsed.techs, ...parsed.unlisted];
      const hit = asked.filter(tech => list.some(e => entryUses(e, tech) || keyOf(entryText(e)).includes(keyOf(tech)) && keyOf(tech).length > 4));
      return entries(list, hit.length ? `Yes. ${joinList(hit)} ${hit.length === 1 ? 'comes' : 'come'} up in Anthony's work at ${place}.`
        : `The portfolio doesn't mention ${joinList(asked, 'or')} for ${place}. This is what it does say.`, 'company');
    }
    const notes = /\b(when|how long)\b/.test(parsed.text) ? null : notesOn(list, parsed);
    if (notes) return { ...notes, blocks: [...notes.blocks, { type: 'experience', entries: experiences.filter(e => roleAt(e) === notes.about) }] };
    if (list.length === 1) return entries(list, `Anthony's role: ${rolePhrase(list[0])}.`, 'company');
    if (names.length === 1) return entries(list, `Anthony has held ${countOf(list.length, 'role').toLowerCase()} at ${place}: ${joinList(list.map(e => `${e.role} (${e.date})`))}.`, 'company');
    return entries(list, `Here is Anthony's work at ${place}.`, 'company');
  }

  function currentReply(): Reply {
    const now = experiences.filter(isCurrent);
    if (!now.length) return entries(experiences.slice(0, 1), `The portfolio doesn't list a current role. The most recent one is ${roleAt(experiences[0])}.`, 'current');
    return entries(now, now.length === 1 ? `Anthony's current role is ${roleAt(now[0])}.` : `Anthony has ${countOf(now.length, 'current role').toLowerCase()}: ${joinList(now.map(roleAt))}.`, 'current');
  }

  function allExperience(note = ''): Reply {
    const earliest = [...experiences].sort((a, b) => span(a)[0] - span(b)[0])[0];
    return entries(experiences, `${note}Anthony's portfolio lists ${experiences.length} roles across ${companies.length} organizations, going back to ${earliest.date.split(/\s+(?:to|-|–|—)\s+/)[0]}.`);
  }

  const contactReply = (text: string, intent = 'contact', context = blank('contact')) => reply(intent, text, [{ type: 'contact' }], context, ['What is Anthony working on now?', "What are Anthony's skills?", 'Show me all projects']);

  function contactFor(parsed: Parsed): Reply {
    const social = content.socials.find(s => tokenize(s.label).some(word => word.length > 1 && parsed.set.has(word)));
    if (['hire', 'hiring', 'recruit', 'available', 'availability', 'freelance', 'contract', 'opportunities'].some(word => parsed.set.has(word)) || AVAILABLE.test(parsed.text)) {
      return contactReply(`The portfolio doesn't list Anthony's availability, so the best step is to ask. Email ${content.email} or use one of these links.`);
    }
    if (social && !/^mailto:/.test(social.href)) return contactReply(`Anthony is on ${social.label}: ${social.href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}`);
    return contactReply(`Email Anthony at ${content.email}, or use one of these links.`);
  }

  /** Courses sharing the most words with the question; "operating systems" is not "Information Systems". */
  function coursesFor(wanted: string[]): string[] {
    const hits = education.courses.map(course => {
      // "OS", "DSA", "ML": the initials of a course, or of either half of its name.
      const short = [course, ...course.split(' & ')].map(part => tokenize(part)).filter(part => part.length > 1).map(part => part.map(word => word[0]).join('')).filter(key => !STOP.has(key));
      const words = tokenize(course).filter(word => !STOP.has(word));
      return { course, hits: short.some(key => wanted.includes(key)) ? words.length : words.filter(word => wanted.includes(stem(word))).length };
    });
    const most = Math.max(...hits.map(item => item.hits));
    return most ? hits.filter(item => item.hits === most).map(item => item.course) : [];
  }

  function educationReply(parsed?: Parsed): Reply {
    const { school, degree, graduation, courses } = education;
    const when = graduation.replace(/^expected graduation,?\s*/i, '');
    const asksWhen = parsed && [...parsed.set].some(word => /^grad/.test(word) || word === 'when' || word === 'finish');
    const wanted = parsed ? [...parsed.rest, ...parsed.concepts.flatMap(c => tokenize(c.label)), ...parsed.techs.flatMap(tokenize), ...parsed.unlisted.flatMap(tokenize)].map(stem) : [];
    const matched = coursesFor(wanted);
    const text = parsed && /\bwhen\b.*\b(start|started|join|joined|begin|began)\b/.test(parsed.text) ? `The portfolio doesn't say when Anthony started at ${school}. Expected graduation is ${when}.`
      : matched.length ? `Yes. ${joinList(matched)} ${matched.length === 1 ? 'is' : 'are'} on Anthony's course list at ${school}.`
      : asksWhen ? `Anthony expects to graduate from ${school} in ${when}.`
        : parsed && ['course', 'courses', 'coursework', 'classes'].some(word => parsed.set.has(word)) && !wanted.length ? `The portfolio lists ${courses.length} relevant courses from ${school}.`
          : wanted.length && !matched.length && parsed!.rest.some(word => !tokenize(school).includes(word)) ? `The portfolio doesn't mention that. It lists ${degree} at ${school}, with these courses.`
            : `Anthony is studying at ${school}: ${degree}. Expected graduation is ${when}.`;
    return reply('education', text, [{ type: 'education' }], blank('education'), ["What are Anthony's skills?", 'Where has Anthony worked?', 'Show me machine learning projects']);
  }

  const skillsReply = (groups = skillGroups) => reply('skills',
    groups.length === skillGroups.length ? `Anthony's portfolio lists ${allSkills.length} skills in ${groups.length} groups.`
      : `These are listed under ${joinList(groups.map(([title]) => title))}.`,
    [{ type: 'skills', groups }], blank('skills'), [...(topTag ? [`Which projects use ${topTag}?`] : []), 'Show me all projects', 'What did Anthony study?']);

  // Languages, frameworks, databases… whichever group titles exist right now. "Languages & Web" answers
  // to either half, but broad halves such as "Web" only count when the question is about skills.
  const groupsFor = (parsed: Parsed) => {
    const asked = new Set(parsed.tokens.map(stem));
    const aboutSkills = ['skill', 'skills', 'stack', 'technologies', 'tools', 'libraries'].some(word => parsed.set.has(word));
    return skillGroups.filter(([title]) => title.split(' & ').some(half => {
      const parts = tokenize(half).map(stem);
      return parts.length > 0 && parts.every(part => asked.has(part)) && (aboutSkills || !words('web data payments machine').has(tokenize(half)[0]));
    }));
  };

  const isGroupWord = (word: string) => skillGroups.some(([title]) => tokenize(title).map(stem).includes(stem(word)));

  function nearest(names: string[]): string[] {
    const keys = names.map(keyOf);
    const listed = new Set(allSkills.map(keyOf));
    return unique(Object.values(FAMILIES).filter(family => family.some(name => keys.includes(keyOf(name))))
      .flatMap(family => family.filter(name => listed.has(keyOf(name)) && !keys.includes(keyOf(name))))
      .map(name => allSkills.find(skill => keyOf(skill) === keyOf(name))!)).slice(0, 5);
  }

  function techReply(parsed: Parsed): Reply {
    const { techs, unlisted, set, text } = parsed;
    const wantsProjects = hasAny(set, CUES.project) || hasAny(set, CUES.made);
    const onlyProjects = hasAny(set, CUES.project);
    const wantsJobs = !wantsProjects && ['job', 'jobs', 'role', 'roles', 'internship', 'worked'].some(word => set.has(word));

    if (wantsProjects && techs.length && !unlisted.length && /\b(without|not (use|using|involve|in|with|built|made|need))\b/.test(text)) {
      const list = projects.filter(p => !techs.some(tech => uses(p, tech)));
      return list.length ? manyProjects(list, `${countOf(list.length, 'project')} in the portfolio ${list.length === 1 ? "doesn't" : "don't"} use ${joinList(techs, 'or')}.`, 'tech') : reply('tech', `Every project in the portfolio uses ${joinList(techs)}.`);
    }

    if (!techs.length) {
      const close = nearest(unlisted);
      // It may still come up in a role or project without being on the skills list.
      const found = unlisted.length === 1 && keyOf(unlisted[0]).length > 4 ? search(tokenize(unlisted[0]), 'both') : { projects: [], entries: [] };
      if (found.projects.length || found.entries.length) return topicResults(found, `${unlisted[0]} isn't in the skills list, but it comes up here.`, 'tech', unlisted[0]);
      return reply('unlisted', `${joinList(unlisted, 'and')} ${unlisted.length === 1 ? "isn't" : "aren't"} in Anthony's portfolio.${close.length ? ' These are the closest skills it does list.' : ''}`,
        close.length ? [{ type: 'skills', groups: [['', close]] }] : [], blank('skills'), [...close.slice(0, 2).map(name => `What has Anthony built with ${name}?`), "What are Anthony's skills?"]);
    }

    // Nothing is tagged plain "SQL", but the databases that speak it are.
    const dialects = techs.length === 1 && !unlisted.length && keyOf(techs[0]) === 'sql' ? [...techNames.values()].filter(name => /sql./i.test(name) || /.sql/i.test(name)) : [];
    if (dialects.length) {
      const found = { projects: wantsJobs ? [] : projects.filter(p => dialects.some(tech => uses(p, tech))), entries: onlyProjects ? [] : experiences.filter(e => dialects.some(tech => entryUses(e, tech))) };
      const named = dialects.filter(tech => found.projects.some(p => uses(p, tech)) || found.entries.some(e => entryUses(e, tech)));
      if (named.length) return topicResults(found, `${/^(do|does|did|has|have|can|is|know|knows)\b/.test(text) ? 'Yes. ' : ''}${techs[0]} is in Anthony's skills list under ${groupOf(techs[0])}. ${countFound(found)} in the portfolio ${found.projects.length + found.entries.length === 1 ? 'uses' : 'use'} a SQL database: ${joinList(named)}.`, 'tech', techs[0]);
    }

    const every = projects.filter(p => techs.every(tech => uses(p, tech)));
    const some = projects.filter(p => techs.some(tech => uses(p, tech)));
    const list = every.length ? every : some;
    const roles = experiences.filter(e => techs.some(tech => entryUses(e, tech)));
    const listed = techs.filter(tech => groupOf(tech));
    const unlistedTags = techs.filter(tech => !groupOf(tech));
    const label = joinList(techs);
    const verb = techs.length === 1 ? 'is' : 'are';
    const asksLevel = ['good', 'expert', 'proficient', 'fluent', 'level', 'strong', 'years', 'long', 'well', 'best', 'experienced'].some(word => set.has(word));
    const yesNo = /^(do|does|did|has|have|can|is|are|know|knows)\b/.test(text);

    const facts: string[] = [];
    const rolesOnly = !!roles.length && !list.length && !listed.length && !unlisted.length && !asksLevel;
    if (yesNo && !wantsProjects && !unlisted.length && !unlistedTags.length && !asksLevel) facts.push('Yes.');
    if (!wantsProjects || unlisted.length || !list.length) {
      if (listed.length === 1) facts.push(`${listed[0]} is in Anthony's skills list under ${groupOf(listed[0])}.`);
      else if (listed.length) facts.push(`${joinList(listed)} are in Anthony's skills list.`);
      if (rolesOnly) facts.push(`${label} ${techs.length === 1 ? "isn't" : "aren't"} in the skills list, but ${techs.length === 1 ? 'it comes' : 'they come'} up in ${countOf(roles.length, 'role').toLowerCase()}.`);
      else if (unlistedTags.length) facts.push(`${joinList(unlistedTags)} ${unlistedTags.length === 1 ? "isn't" : "aren't"} in the skills list.`);
    }
    if (unlisted.length) facts.push(`${joinList(unlisted)} ${unlisted.length === 1 ? "isn't" : "aren't"} in the portfolio.`);
    if (asksLevel) facts.push("The portfolio doesn't rate skill levels.");
    if (techs.length > 1 && !every.length && some.length) facts.push(`No single project uses all of them, but ${countOf(some.length, 'project').toLowerCase()} ${some.length === 1 ? 'uses' : 'use'} at least one.`);
    else if (list.length) {
      const inRoles = !onlyProjects && roles.length ? `, and ${techs.length === 1 ? 'it comes' : 'they come'} up in ${countOf(roles.length, 'role').toLowerCase()}` : '';
      facts.push(`${countOf(list.length, 'project')} in the portfolio ${list.length === 1 ? 'uses' : 'use'} ${label}${inRoles}.`);
    }
    else if (!rolesOnly) facts.push(`No project in the portfolio names ${unlisted.length ? label : techs.length === 1 ? 'it' : 'them'}${roles.length ? `, but ${verb === 'is' ? 'it comes' : 'they come'} up in Anthony's work` : ''}.`);

    const taught = wantsProjects ? [] : education.courses.filter(course => techs.some(tech => keyOf(course).includes(keyOf(tech)) && keyOf(tech).length > 4));
    if (taught.length) facts.push(`${joinList(taught)} ${taught.length === 1 ? 'is' : 'are'} on Anthony's course list.`);

    const blocks: Block[] = [];
    if (!list.length && !roles.length && listed.length) blocks.push({ type: 'skills', groups: [['', listed]] });
    if (list.length && !wantsJobs) blocks.push({ type: 'projects', projects: list });
    if (roles.length && (!onlyProjects || !list.length)) blocks.push({ type: 'experience', entries: roles });
    const related = nearest(techs).filter(tech => projects.some(p => uses(p, tech)));
    const context = list.length ? projectContext(list) : roles.length ? entryContext(roles) : blank('skills');
    const prompts = list.length ? [`Tell me about ${shortName(list[0])}`, ...related.slice(0, 1).map(tech => `Which projects use ${tech}?`), "What are Anthony's skills?"]
      : [...related.slice(0, 2).map(tech => `Which projects use ${tech}?`), "What are Anthony's skills?"];
    return reply('tech', facts.join(' '), blocks, { ...context, about: label }, prompts);
  }

  function topicResults(found: { projects: Project[]; entries: Experience[] }, text: string, intent = 'topic', about?: string): Reply {
    const blocks: Block[] = [];
    if (found.projects.length) blocks.push({ type: 'projects', projects: found.projects });
    if (found.entries.length) blocks.push({ type: 'experience', entries: found.entries });
    const context = { ...(found.projects.length ? projectContext(found.projects) : entryContext(found.entries)), about };
    return reply(intent, text, blocks, context, found.projects.length ? [`Tell me about ${shortName(found.projects[0])}`, 'Show me all projects', 'Where has Anthony worked?'] : ["What are Anthony's skills?", 'Show me all projects', 'How can I contact Anthony?']);
  }

  type Found = { projects: Project[]; entries: Experience[] };
  const countFound = (found: Found) => {
    const pieces = [...(found.projects.length ? [countOf(found.projects.length, 'project')] : []), ...(found.entries.length ? [countOf(found.entries.length, 'role')] : [])];
    return `${pieces[0]}${pieces[1] ? ` and ${pieces[1].toLowerCase()}` : ''}`;
  };
  const namesOf = (found: Found) => joinList([...found.projects.map(shortName), ...found.entries.map(roleAt)]);
  /** A word search can miss things, so its results are named as the closest ones and never counted. */
  const closest = (found: Found) => {
    const total = found.projects.length + found.entries.length;
    return total > 4 ? 'These are the closest matches in the portfolio.' : `The closest ${total === 1 ? 'match in the portfolio is' : 'matches in the portfolio are'} ${namesOf(found)}.`;
  };

  const namesConcept = (concept: Concept, text: string) => { const found = new Set(tokenize(text)); return concept.words.some(word => found.has(word)); };
  /** Whether an item involves any of the technologies or subjects in a question. */
  const usedIn = (q: Parsed, s: Subject) => q.techs.some(s.has) || q.concepts.some(concept => inConcept(concept, s));
  const inConcept = (concept: Concept, s: Subject) => concept.techs.some(s.has) || namesConcept(concept, s.entry ? entryText(s.entry) : concept.deep ? projectText(s.project!) : `${s.project!.name} ${s.project!.summary}`);
  function conceptReply(concept: Concept, parsed: Parsed): Reply | null {
    const wantsProjects = hasAny(parsed.set, CUES.project) || hasAny(parsed.set, CUES.made);
    let found = { projects: projects.filter(p => inConcept(concept, projectSubject(p))), entries: experiences.filter(e => inConcept(concept, entrySubject(e))) };
    const all = found;
    // Work built on the job still counts when no project covers the subject.
    if (wantsProjects && found.projects.length) found.entries = [];
    if (found.entries.length && ['job', 'jobs', 'role', 'roles', 'internship', 'internships', 'worked', 'career'].some(word => parsed.set.has(word))) found.projects = [];
    // "health apps for mobile": let the extra words narrow the result when they can.
    if (parsed.rest.length) {
      const narrowed = search(parsed.rest, 'both');
      const both = { projects: found.projects.filter(p => narrowed.projects.includes(p)), entries: found.entries.filter(e => narrowed.entries.includes(e)) };
      if (both.projects.length || both.entries.length) found = both;
      // The extra word names something else ("web scraping"), so search for that instead.
      else if (parsed.restIsSubject || narrowed.projects.length || narrowed.entries.length) return null;
    }
    const courses = education.courses.filter(course => tokenize(concept.label).every(word => tokenize(course).includes(word)));
    if (!found.projects.length && !found.entries.length) return null;
    const single = found.projects.length + found.entries.length === 1;
    // Only a full search by tag or text is counted.
    const counted = (concept.deep || concept.techs.length > 0) && (found === all || !parsed.rest.length);
    const missing = !found.projects.length && ['project', 'projects'].some(word => parsed.set.has(word)) ? `No project in the portfolio names ${concept.label}. ` : '';
    const text = `${missing}${counted ? `${countFound(found)} in the portfolio ${single ? 'involves' : 'involve'} ${concept.label}.` : closest(found)}${courses.length && !wantsProjects ? ` ${joinList(courses)} ${courses.length === 1 ? 'is' : 'are'} also on Anthony's course list.` : ''}`;
    return topicResults(found, text, 'concept', concept.label);
  }

  function awardsReply(only?: Project): Reply {
    const list = (only ? [only] : projects).filter(p => sentencesWith(p, AWARD).length);
    if (!list.length) return reply('awards', `The portfolio doesn't list an award${only ? ` for ${shortName(only)}` : ''}.`, [], only ? projectContext([only]) : blank('awards'));
    if (only) return reply('awards', `${shortName(only)}: ${sentencesWith(only, AWARD).join(' ')}`, [], projectContext([only]), projectPrompts(only));
    const lines = list.map(p => `${shortName(p)}: ${lowerFirst(sentencesWith(p, AWARD)[0])}`);
    return { ...manyProjects(list, `${countOf(list.length, 'project')} in the portfolio ${list.length === 1 ? 'lists' : 'list'} an award. ${lines.join(' ')}`, 'awards') };
  }

  function hackathonReply(only?: Project, terms: string[] = [], yesNo = true): Reply {
    const event = (p: Project) => sentencesWith(p, HACK).map(s => s.match(/\bat ((?:[A-Z0-9][\w']*|the)(?: (?:[A-Z0-9][\w']*|the|\d+(?:st|nd|rd|th)))*)/)?.[1]).find(name => name && HACK.test(name));
    const all = projects.filter(p => sentencesWith(p, HACK).length);
    const named = terms.length ? all.filter(p => sentencesWith(p, HACK).some(s => terms.every(term => tokenize(s).includes(term)))) : [];
    const list = named.length ? named : all;
    if (only) return reply('hackathons', list.includes(only) ? `${yesNo ? 'Yes. ' : ''}${sentencesWith(only, HACK)[0]}` : `The portfolio doesn't link ${shortName(only)} to a hackathon.`, [], projectContext([only]), projectPrompts(only));
    if (!list.length) return reply('hackathons', "The portfolio doesn't mention a hackathon.");
    const events = unique(list.flatMap(p => event(p) ?? []));
    return manyProjects(list, `${countOf(list.length, 'project')} in the portfolio ${list.length === 1 ? 'was' : 'were'} built at ${list.length === 1 ? 'a hackathon' : 'hackathons'}${events.length ? `: ${joinList(events)}` : ''}.`, 'hackathons');
  }

  const HOBBY = /outside (of )?work|hobb|free time|spare time|for fun|I enjoy/i;
  function hobbiesReply(): Reply {
    const lines = about.paragraphs.flatMap(sentences).filter(s => HOBBY.test(s));
    return lines.length ? reply('hobbies', "This is what Anthony says about life outside work:", [{ type: 'words', text: lines }], blank('hobbies'), ['Who is Anthony?', 'Show me all projects', 'How can I contact Anthony?']) : notFound('unknown');
  }

  function aboutReply(): Reply {
    const now = experiences.filter(isCurrent);
    const field = education.degree.split(', ').slice(1).join(', ') || education.degree;
    return reply('about', `Anthony studies ${field} at ${education.school}${now.length ? ` and works as ${joinList(now.map(roleAt))}` : ''}.`,
      [{ type: 'words', text: about.paragraphs }], blank('about'), ['What is Anthony working on now?', 'Show me all projects', "What are Anthony's skills?"]);
  }

  /** Sentences from the about section that contain every word asked about. */
  const ownWords = (terms: string[]) => !terms.length ? [] : [...about.points, ...about.paragraphs.flatMap(sentences)].filter(line => {
    const bag = new Set(tokenize(line).map(stem));
    return terms.every(term => bag.has(stem(term)));
  });
  const saidReply = (lines: string[], text = 'This is what Anthony says about that:') => reply('about', text, [{ type: 'words', text: lines }], blank('about'), ['Who is Anthony?', 'Show me all projects', 'How can I contact Anthony?']);

  const blogReply = () => blogPosts.length
    ? reply('blog', `Anthony has ${countOf(blogPosts.length, 'post').toLowerCase()} on the site: ${joinList(blogPosts.map(post => `“${post.title}”`))}.`, [{ type: 'blog', posts: blogPosts }], blank('blog'), ['Who is Anthony?', 'Show me all projects', 'How can I contact Anthony?'])
    : reply('blog', "There aren't any posts on the site yet.");

  const resumeReply = () => content.resume
    ? reply('resume', "Here is Anthony's resume.", [{ type: 'resume', url: content.resume.url, label: content.resume.label ?? 'Open resume (PDF)' }], blank('resume'), ['Where has Anthony worked?', "What are Anthony's skills?", 'What did Anthony study?'])
    : reply('resume', `The site doesn't link to a resume. Anthony's roles are below, and you can ask for a copy at ${content.email}.`, [{ type: 'experience', entries: experiences }], entryContext(experiences), ["What are Anthony's skills?", 'What did Anthony study?', 'How can I contact Anthony?']);

  const helpReply = () => reply('help', "Ask about Anthony's projects, jobs, skills, education, or contact details. You can name a company, a project, or a technology.", [], blank('help'), starters);
  const metaReply = () => reply('meta', "This is a small search tool built into Anthony's site, not a general AI model. It matches your question to the portfolio's projects, roles, skills, and education, and shows what it finds.", [], blank('meta'));

  const quoted = (lines: string[]): Block => lines.some(line => /\b(I|my|we|our)\b/.test(line)) ? { type: 'words', text: lines } : { type: 'points', items: lines };
  /** What the portfolio measured: a named score with its value. */
  const SCORE = /\b(mAP|F1|AUC|accuracy|precision|recall)\b( score)?( of| was| is|:)? \d|\d%? (average |mean )?(mAP|F1|AUC|accuracy|precision|recall)\b/;
  const TEAMED = /\bteam(mates?)?\b/i;

  const projectSubject = (p: Project, context = projectContext([p])): Subject => ({ name: shortName(p), project: p, lines: [p.summary, ...sentences(p.description), ...(p.highlights ?? [])], tags: p.tags, has: tech => uses(p, tech), context });
  const entrySubject = (e: Experience, context = entryContext([e])): Subject => ({ name: roleAt(e), entry: e, lines: [...sentences(e.description), ...(e.highlights ?? [])], tags: e.tags ?? [], has: tech => entryUses(e, tech), context });
  const subjectPrompts = (s: Subject) => s.project ? projectPrompts(s.project) : ['Where has Anthony worked?', "What are Anthony's skills?", 'How can I contact Anthony?'];
  const detail = (s: Subject, lines: string[]) => reply('detail', `From the portfolio's notes on ${s.name}:`, [quoted(lines)], s.context, subjectPrompts(s));
  const unsaid = (s: Subject, what = `say that about ${s.name}`) => reply('unknown', `The portfolio doesn't ${what}.`, [], s.context, subjectPrompts(s));

  function resultsReply(s: Subject, set: Set<string>): Reply {
    const scores = s.lines.filter(line => SCORE.test(line));
    const lines = scores.length ? scores : s.entry ? s.entry.highlights ?? [] : s.lines.filter(line => AWARD.test(line));
    if (!lines.length) return unsaid(s, `give results for ${s.name}`);
    const missing = set.has('accuracy') && !/accuracy (of|was|:)|% accuracy/i.test(lines.join(' ')) ? `The portfolio doesn't give an accuracy figure for ${s.name}. It lists this instead:` : '';
    return { ...detail(s, lines), intent: 'results', text: missing || `These are the results the portfolio lists for ${s.name}:` };
  }

  // ── One project or role ──
  // Sentence index: every line of the portfolio with its word roots, so an answer can be quoted.
  interface Passage { line: string; owner: Project | Experience | null }
  const passages: Passage[] = [
    ...projects.flatMap(p => projectSubject(p).lines.map(line => ({ line, owner: p }))),
    ...experiences.flatMap(e => entrySubject(e).lines.map(line => ({ line, owner: e }))),
    ...[...about.points, ...about.paragraphs.flatMap(sentences)].map(line => ({ line, owner: null })),
  ];
  const bags = new Map(passages.map(({ line }) => [line, new Set(contentWords(line).map(stem))]));
  const lineRarity = (root: string) => {
    const seen = passages.filter(({ line }) => bags.get(line)!.has(root)).length;
    return seen ? Math.log(1 + passages.length / seen) : 0;
  };
  const termsOf = (q: Parsed) => unique(q.tokens.filter(token => token.length > 1 && !STOP.has(token) && !/^projects?$/.test(token) && !q.named.has(token)));

  /** Scores lines by how much of the question they cover, counting rare words for more. 1 is everything. */
  function rank(lines: string[], q: Parsed, terms = termsOf(q)): { line: string; score: number }[] {
    const groups = terms.map(term => ({ root: stem(term), near: [...(SYNONYMS.get(term) ?? []), ...(RELATED.get(stem(term)) ?? [])].map(stem) }));
    if (groups.length && q.set.has('why')) groups.push({ root: 'because', near: REASONS });
    const weights = groups.map(({ root, near }) => Math.max(lineRarity(root), ...near.map(lineRarity)) || Math.log(1 + passages.length));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    // The kind of question says what a good line looks like: a number, a method, or a list.
    const suits = (line: string): boolean => {
      if (/\bhow (much|many|big|large|long|often)\b|\bsize\b/.test(q.text)) {
        const found = tokenize(line);
        return found.some((word, i) => (/^\d/.test(word) || SPELLED.has(word)) && found.slice(i + 1, i + 4).some(next => groups.some(({ root, near }) => root === stem(next) || near.includes(stem(next)))));
      }
      return q.set.has('how') ? /\b(uses?|using|with|by|from|through)\b/i.test(line) : /\b(what|which)\b/.test(q.text) && /: [a-z]|\binclud/i.test(line);
    };
    return lines.map(line => {
      const bag = bags.get(line)!;
      const covered = groups.reduce((sum, { root, near }, i) => sum + weights[i] * (bag.has(root) ? 1 : near.some(word => bag.has(word)) ? .8 : 0), 0);
      return { line, score: covered ? covered / total + (suits(line) ? .15 : 0) : 0 };
    }).filter(item => item.score > 0).sort((a, b) => b.score - a.score);
  }
  /** The best lines above `least`, in the order the portfolio has them. */
  function bestLines(lines: string[], q: Parsed, least: number, terms?: string[]): string[] {
    const ranked = rank(lines, q, terms);
    const kept = ranked.filter(({ score }) => score > least && score >= ranked[0].score * .88).slice(0, 3).map(({ line }) => line);
    return lines.filter(line => kept.includes(line));
  }

  /** The weaker search over single sentences, tried before giving up. Most of the question has to be covered. */
  function quoteSite(q: Parsed, least = .6): Reply | null {
    const ranked = rank(unique(passages.map(({ line }) => line)), q);
    // One loosely related word is not evidence.
    if (!ranked.length || ranked[0].score < (termsOf(q).length > 1 ? least : .9)) return null;
    const best = new Set(ranked.filter(({ score }) => score >= ranked[0].score * .9).map(({ line }) => line));
    const hits = passages.filter(({ line }) => best.has(line));
    const owners = unique(hits.map(({ owner }) => owner));
    if (owners.includes(null)) return saidReply(hits.filter(({ owner }) => !owner).map(({ line }) => line));
    const found = { projects: projects.filter(p => owners.includes(p)), entries: experiences.filter(e => owners.includes(e)) };
    if (owners.length > 1) return topicResults(found, closest(found), 'topic', q.rest.join(' '));
    const s = found.projects.length ? projectSubject(found.projects[0]) : entrySubject(found.entries[0]);
    const answer = detail(s, hits.map(({ line }) => line));
    const card: Block = s.project ? { type: 'projects', projects: [s.project] } : { type: 'experience', entries: [s.entry!] };
    return { ...answer, blocks: [...answer.blocks, card], context: { ...s.context, about: q.rest.join(' ') } };
  }

  /** Whole projects and roles first, in the order asked for, then single sentences. */
  function findFor(q: Parsed, scopes: ('projects' | 'experience' | 'both')[], terms = q.rest): Reply | null {
    for (const scope of scopes) {
      const found = search(terms, scope);
      if (found.projects.length === 1 && !found.entries.length) return { ...oneProject(found.projects[0]), intent: 'topic' };
      if (found.projects.length || found.entries.length) return topicResults(found, closest(found), 'topic', q.rest.join(' '));
    }
    return quoteSite(q);
  }

  /** Answers a question about one project or role from that item's own data, or returns null. */
  function askItem(s: Subject, q: Parsed, pointing: boolean): Reply | null {
    const { text, set } = q;
    const p = s.project;
    const e = s.entry;
    const cue = (name: keyof typeof CUES) => hasAny(set, CUES[name]);
    const yesNo = YES_NO.test(text);
    const plainly = pointing || !q.rest.length;
    const why = set.has('why');
    const asked = [...q.techs, ...q.unlisted].filter(tech => !keyOf(s.name).includes(keyOf(tech)));

    const status = p && (/\bwhere (can|could|do|to)\b.*\b(play|try|use|download|install|get|see)\b/.test(text) ? 'available' : text.match(/\b(live|deployed|launched|released|public|online|finished|available|in production|app store|play store)\b/)?.[1]);
    if (status && (yesNo ? q.rest.every(word => status.includes(word)) : /\bwhere\b/.test(text) && status === 'available')) {
      return reply('unknown', `The portfolio doesn't say whether ${s.name} is ${/store/.test(status) ? `on the ${status}` : status}.${p.links.length ? ' These are the links it has.' : ''}`, p.links.length ? [{ type: 'project-links', project: p }] : [], s.context, subjectPrompts(s));
    }
    if (/\b(github|gitlab|repo|repository|code|devpost|links?|open source)\b|^source$/.test(text) && !why && (pointing || !HE.test(text) || set.has('code'))) return p ? projectCodeReply([p]) : unsaid(s, `link to code for ${s.name}`);
    if (p && MEDIA.test(text) && q.rest.every(word => MEDIA.test(word)) && !/^(so |and |but )*(what|how|why)\b/.test(text)) return projectMediaReply(p, text);
    if (e && /\bintern(ship)?\b/.test(text)) return reply('role', `The portfolio lists it as ${e.role}${/intern/i.test(e.role) ? '' : ', not as an internship'}.`, [], s.context, subjectPrompts(s));
    if (asked.length) {
      if (yesNo) return usesReply(s, asked);
      const lines = bestLines(s.lines, q, .5);
      return lines.length ? detail(s, lines) : null;
    }
    const concept = q.concepts[0];
    if (concept && pointing && yesNo) {
      const tags = s.tags.filter(tag => concept.techs.some(tech => keyOf(tech) === keyOf(tag)));
      const lines = s.lines.filter(line => namesConcept(concept, line));
      if (!tags.length && !lines.length) return unsaid(s, p ? `connect ${s.name} to ${concept.label}` : undefined);
      return reply('detail', `Yes. ${s.name} involves ${concept.label}${tags.length ? ` and uses ${joinList(tags)}` : ''}.`, lines.length ? [quoted(lines)] : [], s.context, subjectPrompts(s));
    }
    if (TEAM.test(text) || LEADS.test(text)) {
      const lines = s.lines.filter(line => TEAMED.test(line));
      return lines.length ? detail(s, lines) : unsaid(s, p ? `say who worked on ${s.name}` : `say who Anthony worked with as ${s.name}`);
    }
    if (p && plainly && cue('hackathon')) return hackathonReply(p, [], yesNo);
    if (p && plainly && cue('award')) return awardsReply(p);

    const measured = hasAny(set, RESULT_WORDS) || set.has('map') && s.lines.some(line => /\bmAP\b/.test(line)) || HOW_WELL.test(text);
    const compared = /\b(best|better|worst|won|winner|highest)\b/.test(text) && s.lines.some(line => SCORE.test(line));
    if ((measured || compared) && !why) {
      const lines = s.lines.some(line => SCORE.test(line)) ? [] : bestLines(s.lines, q, .5);
      return lines.length ? detail(s, lines) : resultsReply(s, set);
    }
    if (e && q.rest.length && termsOf(q).every(term => tokenize(e.role).includes(term)) || q.rest.every(word => /^(title|hold|held|contribut.*)$/.test(word)) && /\b(role|parts?|bits?|pieces?|contributed?|contributions?|position|title|responsibility|responsibilities)\b/.test(text) || /\b(his|her|their) job\b/.test(text) || p && !q.rest.length && /\bwhat\b.*\b(he|she|they|anthony|you) (personally |actually |specifically )?(do|work on|build|make|handle)\b/.test(text)) {
      if (e) return reply('role', `Anthony's role: ${rolePhrase(e)}.`, [], s.context, subjectPrompts(s));
      const own = s.lines.filter(line => /\bI\b/.test(line));
      return own.length ? { ...detail(s, own), text: `This is what Anthony says about their part in ${s.name}:` } : unsaid(s, `say which part of ${s.name} Anthony worked on`);
    }
    if (e && !q.rest.length && DOING.test(text)) return detail(s, s.lines);

    // "What language", "what db": the part of its stack that sits in that skill group.
    const groups = groupsFor(q);
    if (!yesNo && q.rest.every(isGroupWord) && (groups.length || (cue('skills') || /\b(built|made|written|build)\b.*\b(with|in|using)\b|\bwhat\b.*\buse[ds]?\b/.test(text)))) {
      const inGroups = s.tags.filter(tag => groups.some(([, skills]) => skills.some(skill => keyOf(skill) === keyOf(tag))));
      return itemTechReply(s, inGroups);
    }
    if (p && (/\b(when|what year|which year|how old|date)\b/.test(text) && !/\b(start|started|join|joined)\b/.test(text)) && q.rest.every(word => /^(long|dates?|finish(ed)?|released?)$/.test(word))) {
      const dated = sentencesWith(p, /\b20\d\d\b/)[0];
      return reply('project-date', `The portfolio doesn't give a date for ${s.name}${dated ? `, but it says: ${dated}` : '.'}`, [], s.context, subjectPrompts(s));
    }
    if (p && plainly && !HE.test(text) && (INTRO.test(text) || set.has('summary') || /\bwhat (is|was) (it|that|this)$/.test(text))) return reply('project', `${s.name} in short: ${lowerFirst(p.summary)}`, [], s.context, subjectPrompts(s));

    const lines = bestLines(s.lines, q, .5);
    return lines.length ? detail(s, lines) : null;
  }

  // ── Follow-ups ──
  function followUp(q: Parsed, context: Context): Reply | null {
    if (q.projects.length || q.companies.length) return null;
    if (context.aside && !/\b(it|its|the (project|app|role))\b/.test(q.text)) context = { ...blank(context.topic), about: context.about };
    const { set } = q;
    // "Is there" points at nothing.
    const text = q.text.replace(/\b(is|are|was|were) there\b|\bthere (is|are|was|were)\b/g, 'is');
    const byId = context.kind === 'project' ? context.ids.flatMap(id => projects.find(p => p.id === id) ?? []) : [];
    const roles = context.kind === 'experience' ? context.ids.flatMap(id => experiences.find(e => e.id === id) ?? []) : [];
    const size = byId.length || roles.length;
    const focus = byId[context.index];
    const role = roles[context.index] ?? (roles.length === 1 ? roles[0] : undefined);
    const subject = focus ? projectSubject(focus, context) : role && entrySubject(role, context);
    const he = HE.test(text);
    const past = /\b(did|was|were|will)\b/.test(text);
    // "The app" is the one on screen, when that is what it is.
    const noun = subject && text.match(/\b(?:the|this|that) (app|game|bot|model|tool|dashboard|extension|platform|project|company)\b/)?.[1];
    const byNoun = !!noun && !/^what (is|was) the \w+$/.test(text) && (noun === 'project' ? !!focus : noun === 'company' ? !!role : tokenize([subject!.name, ...subject!.lines].join(' ')).includes(noun));
    const there = context.kind === 'experience' && /\bthere\b/.test(text);
    const pronoun = byNoun || there || /\b(it|its|that|this|those|these|them)\b/.test(text);
    // Points at the subject itself, unlike "a project that tracks prices".
    const pointing = byNoun || there || /\b(it|its)\b|\b(that|this|these|those)\b(?= (one|is|was|has|have|use|made|built|with|in|on|do|does|did|role|job|work|real)\b|$)/.test(text);
    // The visitor asks about the whole site, or names something other than the item in focus.
    const names = q.techs.some(tech => keyOf(tech) !== 'github') || q.unlisted.length > 0 || q.concepts.length > 0;
    const site = !pointing && (hasAny(set, SITEWIDE) || !!role && (hasAny(set, CUES.award) || hasAny(set, CUES.hackathon)) || /\b(a|any|another|other|which) (project|app|job|role)\b|\b(what|anything|where) else\b/.test(text) || !!q.place || !!periodOf(q.text)
      || he && (!past && !set.has('the') && !(role && /\b(when|how long)\b/.test(text)) || /\bwhere did\b.*\b(work|go)\b/.test(text) || !!focus && /\bwhen did\b.*\b(start|begin|join)\b/.test(text) || (['contact', 'education', 'resume', 'hobbies', 'blog'] as const).some(name => hasAny(set, CUES[name])))
      || names && !(past && he) && !(q.tokens.length <= 2 && subject && usedIn(q, subject)) && (!QUESTION.test(text) || /\bwhat about\b/.test(text)));

    const at = (index: number): Reply => ({
      ...(byId.length ? oneProject(byId[index]) : entries([roles[index]], `${upperFirst(rolePhrase(roles[index]))}.`, 'company')),
      context: { ...context, index, expanded: false },
    });

    const side = /\b(before|prior|previously)\b/.test(text) ? 'before' : /\b(after|afterwards|since|next)\b/.test(text) ? 'after' : null;
    if (roles.length && side && !names && !q.rest.length && (pointing || /\b(before|after|afterwards|next)$/.test(text) && q.tokens.length > 2 && he || /\bwhat (is|was|comes|came) (next|after|before)\b/.test(text))) return rolesAround([{ side, of: role ? [role] : roles }]);

    // "Where else", "any others", "like what": about the technology or topic just asked for.
    const more = context.about && text.match(/^(?:so |and |ok |but )*(?:(where|any|anything|what) (?:else|others?)|(where|which ones?|(?:like|such as) what|(?:any |an |for )?examples?|where (?:did|has|does|do) \w+ (?:use|used|do|done) (?:it|that|this|them)|where was (?:it|that)|for what|what for)|(?:what about )?(?:at|in|on|for) (?:his |the |any )?(work|jobs?|projects?))$/);
    if (more) return moreOnTopic(context, subject, more[1] ? 'rest' : more[2] ? 'where' : /project/.test(more[3]) ? 'projects' : 'jobs');

    if (/^(ok |okay |and |so |now )?(show (me )?|what about |how about |see )?(the |a |go to (the )?)?(next|another|other)( (one|project|role|job|please))*$|^(what|anything) else$|^(show me )?(some )?(others|more projects|other projects)$/.test(text)) {
      if (!size) return allProjects();
      if (/other projects|more projects|others|else/.test(text) && byId.length && byId.length < projects.length) {
        const rest = projects.filter(p => !byId.includes(p));
        return manyProjects(rest, `The portfolio has ${countOf(rest.length, 'other project').toLowerCase()}.`);
      }
      if (set.has('projects')) return allProjects();
      if (context.index + 1 < size) return at(context.index + 1);
      return reply('end', `That was the last one. There ${size === 1 ? 'is' : 'are'} ${size} in that list.`, [], context, ['Show me all projects', 'Where has Anthony worked?', 'How can I contact Anthony?']);
    }
    if (size && /^(show (me )?|go )?(the )?(previous|back|prior)( (one|project|role|job))?$/.test(text)) return context.index > 0 ? at(context.index - 1) : reply('end', 'That is the first one in the list.', [], context);
    const ordinal = text.match(/^(?:and )?(?:show (?:me )?|tell (?:me )?(?:more )?about |what about |what is |open )?(?:the )?(first|second|third|fourth|fifth|sixth|last|1st|2nd|3rd|4th|5th|6th)(?: one)?$/)?.[1];
    if (size && ordinal) {
      const index = ordinal === 'last' ? size - 1 : /^\d/.test(ordinal) ? parseInt(ordinal) - 1 : ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'].indexOf(ordinal);
      return index < size ? at(index) : reply('end', `There ${size === 1 ? 'is' : 'are'} only ${size} in that list.`, [], context);
    }

    const wantsMore = () => {
      if (focus) return moreOnProject(focus, context);
      if (byId.length) return { ...at(0), text: `Starting with ${shortName(byId[0])}. ${oneProject(byId[0]).text}` };
      if (roles.length) return contactReply(`The entr${role ? 'y' : 'ies'} above ${role ? 'is' : 'are'} all the portfolio says about that. For more, ask Anthony directly.`, 'experience-more', context);
      if (context.topic === 'about') return hobbiesReply().intent === 'hobbies' ? currentReply() : aboutReply();
      if (context.topic === 'skills') return allProjects();
      if (context.topic === 'education') return skillsReply();
      return pronoun ? helpReply() : aboutReply();
    };
    if (/^(ok |okay |yes |and |please |can you |could you )*(tell me |show me |give me |say |go )?(a bit |some |any )?(more|deeper|further|details|elaborate|continue|expand|go on|keep going|highlights|examples?)( (about|on|info|information|details|into|for))*( (it|that|this|them|him|please))*$/.test(text)
      || (!!focus && !he && /\b(the|its|any) (main |key )?features\b/.test(text))) return wantsMore();

    if (subject && !site) {
      const found = askItem(subject, { ...q, text }, pointing);
      if (found) return { ...found, context: subject.context };
    }

    if (context.topic === 'education' && /^(so |and )?when\b/.test(text)) return educationReply(q);

    // Lists without one item in focus, and what a role's dates, title and stack are.
    const nearby = role ? [role] : roles.length <= 3 ? roles : [];
    const bare = !site && !q.rest.some(word => !/^(long|dates?|finish(ed)?|end(s|ed)?|title)$/.test(word)) && !names;
    if (roles.length && (bare || pointing && /^(so |and )?when\b/.test(text)) && (/\b(when|long|dates?)\b/.test(text) || pointing && set.has('still'))) return reply('dates', (role ? [role] : roles).map(e => `${roleAt(e)}: ${e.date}.`).join(' '), [], context);
    if (nearby.length && !subject && !site && !names || nearby.length > 1 && past) {
      const notes = notesOn(nearby, { ...q, text }, pointing ? .3 : .5);
      if (notes) return { ...notes, context };
      if (bare && DOING.test(text) && new Set(nearby.map(e => e.company)).size === 1) return { ...companyReply([nearby[0].company], q), context };
    }
    if (nearby.length && bare && /\b(role|title|position)\b/.test(text)) return reply('role', nearby.map(e => `${upperFirst(rolePhrase(e))}.`).join(' '), [], context);
    if (size && bare && !subject) {
      const usage = hasAny(set, CUES.skills) || /\b(built|made|written|build|use|uses|used)\b.*\b(with|in|use|using)\b|\bwhat\b.*\buse[ds]?\b/.test(text);
      if (byId.length && /\b(code|repo|repository|github|source|links?|devpost)\b/.test(text)) return projectCodeReply(byId);
      if (usage && (byId.length || nearby.length)) return byId.length ? reply('project-tech', byId.slice(0, 4).map(p => itemTechReply(projectSubject(p)).text).join(' '), [], context) : { ...stackReply(nearby), context };
    }
    if (subject && pointing && !termsOf(q).length && /\bhow (many|much|long|often|big)\b|\b(who|where)\b/.test(text)) return unsaid(subject);
    if (pronoun && !q.rest.length && !names && !(site && he) && /\b(how|explain|describe|tell me about|what is|what does|what did|why)\b/.test(text) && !hasAny(set, CUES.skills) && !hasAny(set, CUES.contact) && !/\b(site|website|chat|page)\b/.test(text)) return role ? detail(subject!, subject!.lines) : wantsMore();

    // Still about the item, but its text has no good answer. Another project named by its own words wins.
    const terms = termsOf(q);
    if (!subject || site || !terms.length) return null;
    const close = bestLines(subject.lines, q, .2);
    if (!pointing) {
      if (!QUESTION.test(text) && !(q.tokens.length <= 2 && !q.rest.length) || !close.length && q.rest.length > 1) return null;
      const elsewhere = search(terms, 'both', 3);
      if (!close.length && elsewhere.projects.length + elsewhere.entries.length === 1) return null;
    }
    return close.length ? { ...detail(subject, close), text: `The portfolio doesn't answer that directly for ${subject.name}. This is the closest it comes:` } : unsaid(subject);
  }

  /** More on the technology or topic of the last answer: where it was used, or whether that was all of it. */
  function moreOnTopic(context: Context, subject: Subject | undefined, wants: 'rest' | 'where' | 'projects' | 'jobs'): Reply {
    const topic = context.about!;
    const q = parse(topic);
    if (wants === 'rest') return reply('topic', `That is everything the portfolio has on ${topic}.`, [], context, ['Show me all projects', 'Where has Anthony worked?', "What are Anthony's skills?"]);
    if (wants !== 'where') return route(`${wants} with ${topic}`, blank(''));
    if (!q.techs.length && !q.concepts.length) {
      const lines = subject ? bestLines(subject.lines, q, .3) : [];
      return lines.length ? { ...detail(subject!, lines), context } : route(topic, blank(''));
    }
    const found = { projects: projects.filter(p => usedIn(q, projectSubject(p))), entries: experiences.filter(e => usedIn(q, entrySubject(e))) };
    if (!found.projects.length && !found.entries.length) return reply('topic', `The portfolio lists ${topic} without saying where Anthony used it.`, [], context);
    const answer = topicResults(found, `The portfolio connects ${topic} to ${found.projects.length + found.entries.length > 4 ? countFound(found).toLowerCase() : namesOf(found)}.`, 'topic', topic);
    const lines = passages.filter(({ line, owner }) => (owner && [...found.projects, ...found.entries].includes(owner as never)) && q.techs.some(tech => mentions(line).has(tech))).map(({ line }) => line);
    return lines.length ? { ...answer, blocks: [quoted(lines.slice(0, 3)), ...answer.blocks] } : answer;
  }

  function usesReply(s: Subject, asked: string[]): Reply {
    const yes = asked.filter(tech => s.has(tech));
    const no = asked.filter(tech => !s.has(tech));
    const text = !no.length ? `Yes. ${s.name} ${s.project ? 'uses' : 'involved'} ${joinList(yes)}.`
      : `${yes.length ? `${s.name} ${s.project ? 'uses' : 'involved'} ${joinList(yes)}, but the portfolio` : 'The portfolio'} doesn't list ${joinList(no, 'or')} for ${yes.length ? 'it' : s.name}.${s.tags.length ? ` Its listed tech is ${joinList(s.tags)}.` : ''}`;
    return reply('project-tech', text, [], s.context, subjectPrompts(s));
  }

  function stackReply(list: Experience[]): Reply {
    return reply('role-tech', list.map(e => itemTechReply(entrySubject(e)).text).join(' '), [], entryContext(list), ["What are Anthony's skills?", 'Where has Anthony worked?', 'Show me all projects']);
  }

  /** Roles that started before or after others, for "before IBM" and "what came after that". */
  function rolesAround(bounds: { side: 'before' | 'after'; of: Experience[] }[]): Reply {
    const list = experiences.filter(e => bounds.every(({ side, of }) => {
      const starts = of.map(other => span(other)[0]);
      return side === 'before' ? span(e)[0] < Math.min(...starts) : span(e)[0] > Math.max(...starts);
    })).sort((a, b) => span(b)[0] - span(a)[0]);
    // The company alone is enough unless Anthony held another role there.
    const nameOf = (of: Experience[]) => joinList(unique(of.map(e => experiences.every(other => other.company !== e.company || of.includes(other)) ? e.company : roleAt(e))));
    const when = joinList(bounds.map(({ side, of }) => `${side} ${nameOf(of)}`));
    if (!list.length) return reply('experience', `The portfolio doesn't list a role that started ${when}.`, [], entryContext(bounds[0].of), ['Where has Anthony worked?', 'Show me all projects', 'How can I contact Anthony?']);
    return entries(list, `${countOf(list.length, 'role')} in the portfolio started ${when}: ${joinList(list.map(e => `${roleAt(e)} (${e.date})`))}.`);
  }

  function startReply(note = ''): Reply {
    const first = [...experiences].sort((a, b) => span(a)[0] - span(b)[0])[0];
    return entries([first], `${note}The earliest role in the portfolio is ${roleAt(first)}, ${first.date}.`);
  }

  function teamReply(leads: boolean, alone = false): Reply {
    const found = { projects: projects.filter(p => TEAMED.test(projectText(p))), entries: experiences.filter(e => TEAMED.test(entryText(e))) };
    if (leads) {
      const led = experiences.filter(e => /\b(led|lead|leads|leading|leader|mentor(s|ed|ing)?)\b/i.test(entryText(e)));
      if (led.length) return entries(led, `${countOf(led.length, 'role')} in the portfolio ${led.length === 1 ? 'mentions' : 'mention'} leading.`, 'team');
      const senior = experiences.filter(e => /\b(founder|founding|manager|director|head|president|captain)\b/i.test(e.role));
      if (senior.length) return entries(senior, `The portfolio doesn't say whether Anthony has led a team. The closest it comes is ${joinList(senior.map(roleAt))}.`, 'team');
    }
    if (!found.projects.length && !found.entries.length) return reply('unknown', "The portfolio doesn't say anything about team work.");
    if (alone) return topicResults(found, "The portfolio doesn't say which projects Anthony did alone. These are the ones that mention a team.", 'team');
    return topicResults(found, `The portfolio doesn't rate Anthony's ${leads ? 'leadership' : 'teamwork'}. ${countFound(found)} in it ${found.projects.length + found.entries.length === 1 ? 'mentions' : 'mention'} working in a team.`, 'team');
  }

  function fitReply(q: Parsed): Reply {
    const terms = q.rest.map(stem);
    const named = [...q.concepts.map(c => c.label), ...q.techs];
    const [lead = '', ...others] = about.paragraphs.filter(text => !HOBBY.test(text));
    // The words that touch on the role asked about, then what Anthony is aiming for, then how Anthony works.
    const lines = [...about.points, ...others.flatMap(sentences)].filter(line => /\b(aspiring|I want)\b/i.test(line) || contentWords(line).some(word => terms.includes(stem(word))));
    const related = named.length ? projects.filter(p => usedIn(q, projectSubject(p))) : [];
    const now = experiences.filter(isCurrent);
    const roles = now.length ? now : experiences.slice(0, 1);
    return reply('fit', `The portfolio can't judge that, but it can show what Anthony says and does. ${now.length ? `Anthony currently works as ${joinList(now.map(roleAt))}` : `Anthony's most recent role is ${roleAt(roles[0])}`}. ${related.length ? `${countOf(related.length, 'project')} below ${related.length === 1 ? 'involves' : 'involve'} ${joinList(named)}. ` : ''}For anything else, email ${content.email}.`,
      [{ type: 'words', text: [...lines, lead].filter(Boolean) }, ...(related.length ? [{ type: 'projects', projects: related } as Block] : []), { type: 'experience', entries: roles }, { type: 'contact' }], entryContext(roles), [...named.slice(0, 1).map(name => `What has Anthony done with ${name}?`), 'Show me all projects', "What are Anthony's skills?", 'Where has Anthony worked?'].slice(0, 3));
  }

  // "Generative Engine Optimization (GEO)", "JDA (Java Discord API)".
  function meaningOf(short: string): Reply | null {
    for (const { line, owner } of passages) {
      const long = line.match(new RegExp(`((?:[A-Z][\\w-]* ){2,})\\(${short}\\)`))?.[1].trim() ?? line.match(new RegExp(`\\b${short} \\(([A-Z][^)]+)\\)`))?.[1];
      if (!long || !owner) continue;
      const project = projects.find(p => p === owner);
      const s = project ? projectSubject(project) : entrySubject(owner as Experience);
      return reply('meaning', `${short} stands for ${long}. It comes up in ${s.name}.`, [], { ...s.context, about: short }, subjectPrompts(s));
    }
    return null;
  }

  const noSuchPlace = () => reply('unknown', `That isn't in the portfolio. It lists work at ${joinList(companies)}.`, [], blank('unknown'), [`What did Anthony do at ${companies[0]}?`, 'Where has Anthony worked?', 'Show me all projects']);

  // ── Routing ──
  const greetings = words('hi hello hey heya hiya yo sup greetings howdy morning afternoon evening good day bonjour hola');
  const thanks = words('thanks thank thx ty cheers appreciated bye goodbye cya perfect awesome great');

  function route(query: string, context: Context): Reply {
    const q = parse(query);
    const { tokens, text, set } = q;
    if (!tokens.length) return query.trim() ? notFound('unknown') : helpReply();
    const cue = (name: keyof typeof CUES) => hasAny(set, CUES[name]);
    const entity = q.projects.length + q.companies.length + q.techs.length + q.unlisted.length + q.concepts.length > 0;

    if (greetings.has(tokens[0]) && !entity && !FIT.test(text) && !hasAny(set, ALL_CUES) && !/\b(who|what|where|when|why)\b/.test(text)
      || /^(yo |hey |sup )?(how are you|how is it going|what is (up|good)$)/.test(text)) {
      return reply('greeting', "Hello. Ask anything about Anthony's projects, work, skills, or education.", [], blank('greeting'), starters);
    }
    if (tokens.length <= 5 && (/\b(thanks|thank|thx|ty|cheers|bye|goodbye|cya)\b/.test(text) || tokens.every(token => thanks.has(token) || token === 'cool' || token === 'nice' || token === 'ok' || token === 'okay'))) {
      return reply('thanks', "You're welcome. Ask another question any time.", [], context);
    }
    if (/^(help|menu|options|commands)$|\bwhat (can|should|could) (i|you) (ask|do|answer|help)\b|\bhow (do|can) i use\b/.test(text)) return helpReply();
    if (/\b(who|what) are you\b|\bare you (a |an |the |real |human |just |actually )*(ai|bot|robot|human|chatgpt|gpt|anthony|real|person|llm|model|claude)\b|\b(chatgpt|gpt)\b|\bwhat (model|llm|ai)\b.*\b(you|this)\b|\b(how|who|what)\b.*\b(this|the) (site|website|chat|chatbot|page|bot|tool)\b|\bis this (a |an )?(ai|bot|real|human|chatbot|person)\b|\bhow do you work\b|^you real$/.test(text) && !(context.index >= 0 && /\b(bot|tool|chatbot)\b/.test(text))) return metaReply();

    for (const [pattern, guard] of GUARD) if (pattern.test(text)) {
      if (guard === 'personal' && (q.projects.length || context.index >= 0 && !HE.test(text))) continue;
      const kind = guard === 'personal' ? 'private' : guard;
      if (kind === 'private' && q.companies.length) return notFound(kind, [`What did Anthony do at ${q.companies[0]}?`, 'Where has Anthony worked?']);
      return notFound(kind);
    }
    if (set.has('quote') || set.has('motto')) return reply('quote', about.quoteIntro, [{ type: 'words', text: [about.quote] }], blank('about'), ['Who is Anthony?', 'What does Anthony do for fun?', 'Show me all projects']);

    if (AVAILABLE.test(text) && !q.projects.length) return contactFor(q);
    // "Is Python right for the job" is about Python.
    if (FIT.test(text) && !q.projects.length && !(q.techs.length && !/\b(anthony|he|she|they|him|her|them|you)\b/.test(text))) return fitReply(q);

    const initials = text.match(/^(?:so |and )?what (?:is|are|does|do) (?:an? |the )?([a-z0-9]{2,6})(?: stand for| mean| means)?$/)?.[1];
    const meaning = initials && !q.projects.length && !q.companies.length && meaningOf(initials.toUpperCase());
    if (meaning) return meaning;

    const continued = followUp(q, context);
    if (continued) return continued;

    if (q.relative.length && !q.projects.length) return rolesAround(q.relative.map(({ side, company }) => ({ side, of: experiences.filter(e => e.company === company) })));
    if (q.companies.length && !q.projects.length) return companyReply(q.companies, q);
    if (q.projects.length) {
      const [p] = q.projects;
      if (q.projects.length === 1) {
        // "CS:GO tracker" is only a name; "what does the tracker do" asks something.
        if (!QUESTION.test(text)) for (const word of tokenize(`${p.name} ${p.summary}`)) q.named.add(word);
        return askItem(projectSubject(p), q, true) ?? oneProject(p);
      }
      if (/\b(code|repo|repository|github|source|link|links|devpost)\b/.test(text)) return projectCodeReply(q.projects);
      if (cue('skills')) return { ...manyProjects(q.projects, q.projects.map(item => `${shortName(item)} uses ${joinList(item.tags)}.`).join(' ')), intent: 'project-tech' };
      return manyProjects(q.projects, `Here are ${joinList(q.projects.map(shortName))}.`, 'project');
    }

    if (cue('resume')) return resumeReply();

    // Naming a tool from a company is not the same as having worked there.
    if (q.place && !SYNONYMS.has(q.place) && !experiences.some(e => tokenize(e.company).includes(q.place!))) return noSuchPlace();

    if (INTRO.test(text) && !entity || /\bwhat is (anthony|he|she|they)( stefanuto)? like$|\bwhat (kind|type|sort) of (person|guy|developer|engineer|dev) is\b/.test(text)) return aboutReply();
    if ((TEAM.test(text) && !/^who\b/.test(text) || LEADS.test(text)) && q.rest.every(word => TEAM_WORDS.has(word) || /^plays?$/.test(word) && set.has('well')) && !entity && !/\bwith (anthony|him|her|them|me|us|you)\b/.test(text)) return teamReply(LEADS.test(text), /\b(solo|alone|himself|themself|single handedly)\b/.test(text));

    // GitHub is both a skill and a place to find Anthony.
    const profile = q.techs.length === 1 && keyOf(q.techs[0]) === 'github' && !/\b(know|knows|use|uses|used|using|with|skill|skills|experience)\b/.test(text);
    if (profile) return set.has('projects') || set.has('project') ? projectCodeReply(projects) : contactFor(q);
    if (/\boutside\b/.test(text) && !cue('project')) return hobbiesReply();
    if (/\bstrengths?\b/.test(text)) return saidReply(about.points, "The portfolio doesn't rank strengths. This is how Anthony describes the way they work:");
    if (cue('education') && !(cue('project') && (q.techs.length || q.concepts.length)) && !(cue('experience') && set.has('student'))) return educationReply(q);
    if (q.techs.length || q.unlisted.length) return techReply(q);

    // A score with no project named: whichever projects report one.
    if (set.has('mapscore') || q.rest.some(word => RESULT_WORDS.has(word)) && q.rest.every(word => RESULT_WORDS.has(word) || SCORING.has(word))) {
      const scored = projects.filter(p => projectSubject(p).lines.some(line => SCORE.test(line) && (!set.has('mapscore') || /\bmAP\b/.test(line)) && (!set.has('f1') || /\bF1\b/.test(line)) && (!set.has('auc') || /\bAUC\b/.test(line))));
      if (scored.length === 1) return resultsReply(projectSubject(scored[0]), set);
      if (scored.length) return manyProjects(scored, `${countOf(scored.length, 'project')} in the portfolio list a measured score. ${scored.map(p => `${shortName(p)}: ${projectSubject(p).lines.find(line => SCORE.test(line))}`).join(' ')}`, 'results');
    }

    if (cue('hackathon') && !(cue('award') && !set.has('hackathons'))) return cue('award') ? awardsReply() : hackathonReply(undefined, q.rest);
    if (cue('award') && (!q.rest.length || q.rest.every(word => HACK.test(word)))) return awardsReply();
    if (/\b(source code|the code|any code|open source)\b/.test(text)) return projectCodeReply(projects);
    if (cue('contact') && !cue('project')) return contactFor(q);
    if (cue('blog') && !/\bpost(ed)? to\b/.test(text)) return blogReply();
    if ((cue('hobbies') || /\b(free time|spare time|for fun)\b/.test(text)) && !cue('project')) return hobbiesReply();

    if (/\b(written|wrote)\b/.test(text) && !q.rest.length) return blogReply();
    if (/\b(take|taken|took|taking|learn|learned)\b/.test(text) && q.rest.length && coursesFor(q.rest.map(stem)).length) return educationReply(q);
    if (/\b(like|likes|enjoy|love|loves|play|plays|want|wants|value|values)\b/.test(text) && q.rest.length) {
      const own = ownWords(q.rest.filter(word => !/^(likes?|loves?|plays?|enjoys?)$/.test(word)));
      if (own.length) return saidReply(own);
    }

    const period = periodOf(text);
    if (period) {
      const { from, to, label } = period;
      const list = cue('project') ? [] : experiences.filter(e => span(e)[0] <= to && span(e)[1] >= from);
      const yearsIn = (p: Project) => (projectText(p).match(/\b20\d\d\b/g) ?? []).filter(year => Number(year) * 12 <= to && Number(year) * 12 + 11 >= from);
      const undated = projects.filter(p => !/\b20\d\d\b/.test(projectText(p))).length;
      const dated = cue('project') || cue('made') ? projects.filter(p => yearsIn(p).length) : [];
      if (dated.length) return manyProjects(dated, `${countOf(dated.length, 'project')} in the portfolio ${dated.length === 1 ? 'mentions' : 'mention'} ${joinList(unique(dated.flatMap(yearsIn)).sort(), 'or')}. ${undated ? `${countOf(undated, 'project')} ${undated === 1 ? 'has' : 'have'} no date.` : ''}`.trim());
      return list.length ? entries(list, `${countOf(list.length, 'role')} in the portfolio ${/^(since|after|before|until)/.test(label) ? list.length === 1 ? 'was held' : 'were held' : list.length === 1 ? 'covers' : 'cover'} ${label}: ${joinList(list.map(e => `${roleAt(e)} (${e.date})`))}.`) : reply('unknown', `Nothing in the portfolio is dated ${label}.`);
    }

    const groups = groupsFor(q);
    if (groups.length && !cue('project') && !cue('made')) return skillsReply(groups);

    if (q.concepts.length) {
      const found = conceptReply(q.concepts[0], q);
      if (found) return found;
      if (!q.rest.length) return reply('unknown', `The portfolio doesn't mention ${q.concepts[0].label}.`);
    }

    if (cue('skills') && !q.rest.length && /\bwhen\b.*\b(start|started|begin|began)\b/.test(text)) return startReply("The portfolio doesn't date that. ");
    if (cue('skills') && !cue('project')) {
      return q.rest.length && q.restIsSubject ? findFor(q, ['both']) ?? notFound('unknown', ["What are Anthony's skills?", ...starters.slice(0, 2)]) : skillsReply();
    }
    if (groups.length && cue('project')) {
      const names = groups.flatMap(([, skills]) => skills);
      const list = projects.filter(p => names.some(name => uses(p, name)));
      if (list.length && list.length < projects.length) return manyProjects(list, `${countOf(list.length, 'project')} in the portfolio ${list.length === 1 ? 'uses' : 'use'} something listed under ${joinList(groups.map(([title]) => title))}.`);
    }

    const living = /\bfor (a )?living\b/.test(text);
    const doing = living || /\bwhat (do|does) (anthony|he|she|they|you)( stefanuto)? (even |actually |really )?do\b|\bdo(es)? for work\b|\bup to\b|\bworking on\b|\b(where|who) (do|does|is) (anthony|he|she|they|you) (work|working)\b|\b(latest|newest|most recent) (job|role|position)\b/.test(text);
    if ((living || !q.rest.length) && (doing || (cue('current') && !cue('project')))) return currentReply();

    const asksProject = cue('project') || (cue('made') && !cue('experience')) || /\bworked on\b/.test(text);
    if (asksProject) {
      if (q.rest.length && !q.rest.every(word => SUPERLATIVES.has(word))) {
        const found = findFor(q, ['projects', 'experience']);
        if (found) return found;
        if (q.restIsSubject || (cue('made') && !cue('project'))) return notFound('unknown', ['Show me all projects', ...starters.slice(0, 2)]);
      }
      if (hasAny(set, SUPERLATIVES)) {
        return manyProjects(projects.slice(0, 3), "The portfolio doesn't rank or date its projects. These are the first three it lists.");
      }
      return allProjects(q.rest.length ? 'No project matches that exactly. ' : '');
    }

    if (cue('experience')) {
      if (set.has('intern') || set.has('interned') || /\binternships?\b/.test(text)) {
        const list = experiences.filter(e => /\b(intern|internship|co-op)\b/i.test(e.role));
        return list.length ? entries(list, `${countOf(list.length, 'internship')} in the portfolio: ${joinList(list.map(roleAt))}.`) : allExperience();
      }
      if (q.rest.length) {
        const own = q.rest.length > 1 ? ownWords(q.rest) : [];
        if (own.length) return saidReply(own);
        const found = findFor(q, ['experience', 'projects']);
        if (found) return found;
        if (q.restIsSubject) return /\b(at|for)\b/.test(text) ? noSuchPlace() : notFound('unknown');
      }
      if (/\b(first|earliest|oldest)\b/.test(text) || /\bwhen\b.*\b(start|started|begin|began)\b/.test(text)) return startReply();
      if (/\b(previous|previously|past|last|former|prior|before)\b/.test(text)) {
        const past = experiences.filter(e => !isCurrent(e));
        if (past.length) return entries(past, `Anthony's past roles: ${joinList(past.map(roleAt))}.`);
      }
      return allExperience(q.rest.length ? 'No role matches that exactly. ' : '');
    }

    if (/\bwhen\b.*\b(start|started|begin|began|join|joined)\b/.test(text) && !q.rest.length) return startReply();

    if (q.rest.length) {
      if (/\bit\b/.test(text)) return reply('unknown', "It isn't clear what that refers to. Name a project or a company and ask again.", [], context);
      // "Is he competitive?" describes Anthony, so only Anthony's own words and job titles can answer it.
      const describes = /\b(is|was|are) (anthony|he|she|they|you)( stefanuto)?\b/.test(text) && !q.restIsSubject;
      const own = ownWords(q.rest);
      if (describes && own.length) return saidReply(own);
      const roots = q.rest.map(stem);
      if (!q.rest.every(word => COMMON.has(word)) && coursesFor(roots).some(course => roots.every(root => tokenize(course).map(stem).includes(root))) || roots.every(root => tokenize(education.school).map(stem).includes(root))) return educationReply(q);
      if (describes) {
        const found = search(q.rest, 'experience', 4);
        if (found.entries.length) return topicResults(found, closest(found), 'topic', q.rest.join(' '));
      }
      return (!describes && q.rest.length > 1 && quoteSite(q, .75))
        || (describes ? quoteSite(q) : findFor(q, ['both'], termsOf(q).filter(term => !q.concepts.some(concept => concept.cues.includes(term)))))
        || (own.length ? saidReply(own) : set.has('now') && HE.test(text) ? currentReply() : notFound('unknown'));
    }

    const named = /\b(anthony|stefanuto|him|yourself)\b/.test(text);
    if (cue('about') && (named || tokens.length <= 4 || set.has('background') || set.has('bio')) || /\bwho is\b/.test(text) || /^(anthony|stefanuto|anthony stefanuto|who|him)$/.test(text) || (named && /\b(tell|describe|introduce|know|what is|like)\b/.test(text))) return aboutReply();
    return notFound('unknown');
  }

  // ── Compound questions ──
  /** A clause that can stand on its own; anything else belongs to its neighbour. */
  function section(clause: string): string | null {
    const q = parse(clause);
    const cue = (name: keyof typeof CUES) => hasAny(q.set, CUES[name]);
    if (GUARD.some(([pattern]) => pattern.test(q.text))) return 'guard';
    if (q.projects.length) return 'project';
    if (q.companies.length) return 'work';
    if (/\b(it|that|this)\b/.test(q.text) && q.tokens.length > 2) return 'follow';
    if (cue('resume')) return 'resume';
    if (/\bcode\b/.test(q.text)) return 'follow';
    if (cue('contact') && !q.techs.some(tech => keyOf(tech) !== 'github')) return 'contact';
    if (cue('education')) return 'education';
    if (cue('hackathon') || cue('award')) return 'awards';
    if (cue('blog')) return 'blog';
    if (cue('hobbies')) return 'hobbies';
    if (cue('skills') && !cue('project')) return 'skills';
    if (cue('project') || cue('made')) return 'project';
    if ((q.techs.length || q.unlisted.length || q.concepts.length) && q.tokens.length > 3) return 'tech';
    if (cue('experience')) return 'work';
    if (/\bwho is\b/.test(q.text)) return 'about';
    return null;
  }

  function split(query: string): string[] {
    const clauses = query.split(/[?!;\n]+|\.(?=\s|$)|,|\s&\s|\b(?:and|also|then|plus)\b/i).map(part => part.trim()).filter(part => tokenize(part).length);
    const groups: { key: string | null; text: string }[] = [];
    for (const clause of clauses) {
      const key = section(clause);
      const last = groups[groups.length - 1];
      if (last && (key === null || last.key === null || key === last.key && key !== 'follow')) {
        last.text += ` and ${clause}`;
        last.key ??= key;
      } else groups.push({ key, text: clause });
    }
    return groups.length > 1 ? groups.slice(0, 3).map(group => group.text) : [query];
  }

  function answer(query: string, context: Context = blank('')): Answer {
    const replies: Reply[] = [];
    let current = context;
    const spelled = spellOut(query);
    // An attempt to steer the chat is refused as a whole, whatever else is in the message.
    const steering = GUARD.slice(0, 2).some(([pattern]) => pattern.test(tokenize(spelled).join(' ')));
    for (const clause of steering ? [spelled] : split(spelled)) {
      const next = route(clause, current);
      // A refusal or a contact detail doesn't change what "it" refers to.
      if (['private', 'offtopic', 'unknown', 'contact', 'greeting', 'help', 'meta', 'quote'].includes(next.intent) && next.context.kind === null) next.context = current;
      else if (next.context.kind === null && current.index >= 0) next.context = { ...current, ...next.context, kind: current.kind, ids: current.ids, index: current.index, aside: true };
      if (replies.some(previous => previous.text === next.text)) continue;
      replies.push(next);
      current = next.context;
    }
    const last = replies[replies.length - 1];
    return {
      parts: replies.map(({ text, blocks }) => ({ text, blocks })),
      intent: replies.map(r => r.intent).join('+'),
      suggestions: unique(last.suggestions).filter(prompt => keyOf(prompt) !== keyOf(query)).slice(0, 4),
      context: last.context,
    };
  }

  return { answer, starters, moreStarters };
}

function hasAny(set: Set<string>, wanted: Set<string>): boolean {
  for (const word of set) if (wanted.has(word)) return true;
  return false;
}
