export type Kind = 'web' | 'mobile' | 'ai' | 'hardware' | 'games';
export type Color = 'yellow' | 'pink' | 'blue' | 'green' | 'purple' | 'orange' | 'red';

export interface Project {
  name: string;
  tagline: string;
  kinds: Kind[];
  color: Color;
  /** File name in public/Assets/images. */
  image?: string;
  problem: string;
  built: string;
  /** Set when I ran the project instead of coding it. */
  managed?: true;
  note?: string;
  stack: string[];
  links: { label: string; url: string }[];
  /** One of the six on the main page. */
  featured?: true;
}

/** Every project, in the order they are shown. Add a new one here and it appears on the site. */
export const PROJECTS: Project[] = [
  {
    name: 'JackarooArena',
    tagline: 'Online Jackaroo with friends, in a warm 3D majlis',
    kinds: ['web', 'games'],
    color: 'red',
    image: 'JackarooArena.webp',
    problem:
      'Jackaroo is a loud board game you play around a table. Playing online with friends far away should feel the same, without accounts or downloads.',
    built:
      'A 3D multiplayer board game in the browser. Make a room, send the link and play 2v2, 1v1v1 or 1v1, with bots filling empty seats. There are six places to play, each with its own sleeping cat, plus instant replays, quick chat and a spectator view with live win chances. Every hand and move is handled on the server, so nobody can cheat.',
    note: 'Live at jackarooarena.com.',
    stack: [
      'TypeScript',
      'Three.js',
      'Vite',
      'Cloudflare Workers',
      'Durable Objects',
      'WebSockets',
      'Vitest',
    ],
    links: [{ label: 'PLAY IT', url: 'https://jackarooarena.com' }],
    featured: true,
  },
  {
    name: 'QRscape',
    tagline: 'Turn any link into a tiny world you can scan',
    kinds: ['web'],
    color: 'green',
    image: 'QRscape.webp',
    problem: 'QR codes are ugly. They sit on posters and menus and nobody looks at them twice.',
    built:
      'Paste a link and it grows a calm voxel world: a bonsai, a koi pond, a Venice canal and 27 more. From the side it is a little world. From straight above it is a working QR code. The link itself decides every detail, so the same link always grows the same world. Download it as a GIF or put it on a website with one line of code.',
    note: 'Live, free and MIT licensed. Runs entirely in your browser.',
    stack: ['TypeScript', 'React', 'Three.js', 'Vite', 'Tailwind CSS', 'Vitest', 'GitHub Actions'],
    links: [
      { label: 'OPEN PROJECT', url: 'https://qrscape-ten.vercel.app' },
      { label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/qrscape' },
    ],
    featured: true,
  },
  {
    name: 'DocSanitize',
    tagline: '55 private PDF & image tools, zero uploads',
    kinds: ['web'],
    color: 'red',
    image: 'DocSanitize.webp',
    problem:
      "Every free PDF tool online wants you to upload your contract, passport scan or payslip to someone else's server, and photos quietly carry the GPS location they were taken at.",
    built:
      'A browser-only toolkit of 55 tools: strip hidden metadata from photos, PDFs, Office files and video, catch fake redactions and invisible text, find personal data, merge, split, redact, sign with a drawn signature or a certificate, OCR scans, and convert to and from Word, Excel and PowerPoint. FFmpeg, Tesseract and HEIC decoding run as WebAssembly in workers, so nothing ever leaves the device. Works offline, in five languages including right-to-left Arabic, with unit and Playwright tests in CI.',
    note: 'Live at docsanitize.vercel.app, v2.0, MIT licensed.',
    stack: [
      'TypeScript',
      'Next.js',
      'React',
      'Tailwind',
      'WebAssembly',
      'pdf.js',
      'FFmpeg.wasm',
      'Tesseract.js',
      'Zustand',
      'Playwright',
      'JavaScript',
      'Python',
      'Vitest',
      'GitHub Actions',
    ],
    links: [
      { label: 'OPEN PROJECT', url: 'https://docsanitize.vercel.app' },
      { label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/DocSanitize' },
    ],
    featured: true,
  },
  {
    name: 'Typencut',
    tagline: 'Type to weave a sports car through traffic',
    kinds: ['web', 'games'],
    color: 'pink',
    image: 'Typencut.webp',
    problem:
      'Typing trainers are boring drills, and browser racing games mean downloads, accounts or a pile of asset files.',
    built:
      'A 3D speed-typing game where every word steers the car: finish with a comma to go left, a full stop to go right, ALL CAPS for nitro and a double Enter to brake. Close passes chain into a 5× multiplier, and a Driving mode swaps typing for WASD and a seven-speed gearbox. Every car, tree, sign and sound effect, including fifteen drum & bass tracks, is generated in code, with a framework-free game engine tested in Node and a headless-Chrome playthrough in CI.',
    note: 'Live at typencut-two.vercel.app, v1.17.0, MIT licensed.',
    stack: [
      'TypeScript',
      'Next.js',
      'React',
      'Three.js',
      'React Three Fiber',
      'Tailwind',
      'Web Audio API',
      'Node test runner',
      'GitHub Actions',
      'Vercel',
    ],
    links: [
      { label: 'OPEN PROJECT', url: 'https://typencut-two.vercel.app' },
      { label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/typencut' },
    ],
    featured: true,
  },
  {
    name: 'HomingPigeon',
    tagline: 'Safe, compliant cold email for small businesses',
    kinds: ['web', 'ai'],
    color: 'green',
    image: 'HomingPigeon.webp',
    problem:
      "Small businesses burn their domain reputation on outreach they don't understand, and end up permanently in spam folders.",
    built:
      "A cross-platform desktop app that checks your SPF, DKIM and DMARC setup before you send a single message, then ramps volume gradually from ~20 a day with randomised delays, office-hours scheduling and holiday awareness. It scores messages for spam signals before they go, validates contacts on import, reads the inbox for bounces, handles unsubscribes with proper List-Unsubscribe headers and halts automatically if failures spike. Everything stays on the user's machine, with credentials encrypted through the OS keystore.",
    note: 'Currently in public beta, my most-starred repository.',
    stack: [
      'Python',
      'PyQt6',
      'SQLite',
      'Multi-threading',
      'SMTP/IMAP',
      'DNS',
      'PyInstaller',
      'pytest',
      'GitHub Actions',
      'Shell',
      'Batch',
    ],
    links: [{ label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/HomingPigeon' }],
    featured: true,
  },
  {
    name: 'Face-Tracking Laser Turret',
    tagline: 'Computer vision driving physical hardware',
    kinds: ['hardware', 'ai'],
    color: 'purple',
    image: 'FaceTracking.webp',
    problem: 'I wanted to find out where software stops and the physical world starts.',
    built:
      'A 3D-printed two-axis turret driven by two servos. A Python process reads the laptop camera, detects faces in real time with OpenCV, converts their position into servo angles and streams those over serial to an Arduino running the motor control firmware. The repository holds the CAD files, the firmware, the vision code and the wiring diagrams.',
    stack: ['Python', 'OpenCV', 'Arduino', 'C++', '3D Printing', 'Serial'],
    links: [{ label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/Face-Tracking-Laser' }],
    featured: true,
  },
  {
    name: 'Imbalance',
    tagline: 'Finds CS2 trade-ups and skins priced below usual',
    kinds: ['web', 'ai'],
    color: 'orange',
    image: 'Imbalance.webp',
    problem:
      'Working out whether a CS2 trade-up makes money means juggling prices, odds, wear values and marketplace fees by hand.',
    built:
      'A tool that runs on your own PC, pulls live prices from free sources and works out which trade-ups come out ahead after fees. It also spots skins listed below their usual price, tracks what you bought and sold, tells you when to come back for the next step, and has a box for asking an AI about it all.',
    note: 'No account and no server. Not financial advice.',
    stack: ['TypeScript', 'Next.js', 'React', 'SQLite', 'Zod', 'Vitest'],
    links: [{ label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/imbalance' }],
  },
  {
    name: 'ration',
    tagline: 'Makes Claude Code spend fewer tokens',
    kinds: ['ai'],
    color: 'orange',
    image: 'ration.webp',
    problem: 'AI coding tools use their most expensive model for everything, even for finding a file.',
    built:
      'A plugin for Claude Code. Type /ration and easy jobs such as searching, reading and running tests go to cheaper models, while hard thinking stays on the model you chose. Replies get shorter too. It needs nothing else installed and works on Windows, macOS and Linux.',
    note: 'Free and MIT licensed.',
    stack: ['Shell', 'Claude Code', 'AI Agents', 'GitHub Actions'],
    links: [{ label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/ration' }],
  },
  {
    name: 'SkillBridge',
    tagline: 'Where companies hire university students',
    kinds: ['web'],
    color: 'blue',
    image: 'SkillBridge.webp',
    problem:
      'Students have skills but no clients, and small companies want affordable help but do not know where to find students.',
    built:
      'I was the project manager and external relations manager, and a teammate wrote the code. The result is a marketplace where students list their skills, companies send hire requests, and career guides are for sale.',
    managed: true,
    stack: ['Project management', 'External relations', 'Node.js', 'Express', 'MongoDB'],
    links: [
      { label: 'OPEN PROJECT', url: 'https://skillbridge-web-app.vercel.app' },
      { label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/skillbridge-web-app' },
    ],
  },
  {
    name: 'Paperless',
    tagline: 'Free, private invoicing in the browser',
    kinds: ['web'],
    color: 'orange',
    image: 'Paperless.webp',
    problem:
      "Freelancers and small businesses either pay a monthly fee for invoicing software or hand-build invoices in Word that miss what their country's tax law requires.",
    built:
      'A local-first invoice builder with a live, exact A4 preview across six templates, generated by the same PDF you download. It sets itself up for 63 countries (currency, tax name and rate, TRN/GSTIN/VAT labels), checks invoices against local tax-invoice rules, and adds payment QR codes. All money maths is done as exact integers with no floating point, held at 100% test coverage. No account, no server: data lives in localStorage and IndexedDB, and it works offline as a PWA.',
    stack: [
      'TypeScript',
      'React',
      'Vite',
      'Tailwind',
      'Zustand',
      'Zod',
      'IndexedDB',
      'react-pdf',
      'Vitest',
      'PWA',
      'CSS3',
      'GitHub Actions',
    ],
    links: [
      { label: 'OPEN PROJECT', url: 'https://paperless-bay-zeta.vercel.app' },
      { label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/Paperless-Invoices-Web' },
    ],
  },
  {
    name: 'GeoHarvest',
    tagline: 'Google Maps lead finder with AI scoring, no API key',
    kinds: ['web', 'ai'],
    color: 'blue',
    image: 'GeoHarvest.webp',
    problem:
      'Lead databases are expensive, and the official Google Maps API charges per request and stops at about 120 results per search.',
    built:
      "A Windows desktop app that searches whole countries city by city, or a radius around any address, by talking to Google Maps directly over HTTPS instead of driving a browser. It found 1,377 dentists across three countries in 47 seconds. It then visits every website for emails, socials and the owner's name, estimates company age from RDAP and the Wayback Machine, and can score each lead against your ideal customer with Gemini, Claude or any OpenAI-compatible model. Exports to Excel, CRM CSVs or Google Sheets, with API keys encrypted through Windows DPAPI.",
    note: 'Free beta, v0.2.2, MIT licensed, with its own Python installer.',
    stack: [
      'Python',
      'PyQt6',
      'httpx',
      'SQLite',
      'Gemini / Claude API',
      'openpyxl',
      'Tkinter',
      'PyInstaller',
      'pytest',
      'GitHub Actions',
    ],
    links: [{ label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/GeoHarvest' }],
  },
  {
    name: 'Matrixii',
    tagline: 'Your webcam as Matrix digital rain',
    kinds: ['web'],
    color: 'green',
    image: 'Matrixii.webp',
    problem:
      "ASCII and Matrix video filters usually mean uploading your face or footage to someone else's server, or installing an editor.",
    built:
      'A browser filter that redraws every frame of your webcam or an uploaded video as falling characters in eight styles, from katakana rain to binary, hex, ASCII art, blocks and dots. Each column has its own falling drop, mid-tones are lifted so faces stay readable, and you can record the result with the original sound. Written in plain JavaScript with no framework and no dependencies, and nothing ever leaves the device.',
    note: 'Live at matrixii.vercel.app, MIT licensed.',
    stack: [
      'JavaScript',
      'HTML5',
      'CSS3',
      'Canvas 2D',
      'getUserMedia',
      'MediaRecorder',
      'Web Audio API',
      'Vercel',
    ],
    links: [
      { label: 'OPEN PROJECT', url: 'https://matrixii.vercel.app' },
      { label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/Matrixii' },
    ],
  },
  {
    name: 'Perfect Shades',
    tagline: 'Marketing site for a UAE shade-structure company',
    kinds: ['web'],
    color: 'orange',
    image: 'PerfectShades.webp',
    problem:
      'A UAE company building car park shades, pergolas and canopies, and doing home maintenance, needed a modern site that turns visitors into enquiries.',
    built:
      "A five-page site with services, a filterable project gallery with a keyboard-accessible lightbox, a WhatsApp quick-connect and enquiry forms, built to the client's own design system with its navy and gold tokens wired into Tailwind. Responsive down to phone width with a full-screen mobile menu. Currently a demo build for client review.",
    note: 'Live at perfect-shades-website.vercel.app, demo build for client review.',
    stack: [
      'TypeScript',
      'JavaScript',
      'React',
      'Vite',
      'React Router',
      'Tailwind',
      'HTML5',
      'CSS3',
      'Vercel',
    ],
    links: [
      { label: 'OPEN PROJECT', url: 'https://perfect-shades-website.vercel.app' },
      { label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/Perfect-Shades-Website' },
    ],
  },
  {
    name: 'Dekor',
    tagline: 'Swedish furniture storefront with a real payment wall',
    kinds: ['web'],
    color: 'red',
    image: 'Dekor.webp',
    problem:
      'A furniture brand needed to sell online without their catalogue looking like every other template store.',
    built:
      'A minimalist storefront backed by a MongoDB product database, an Express API for the catalogue and orders, and a working payment wall. Three.js handles the product visuals so pieces can be viewed properly before buying.',
    stack: ['JavaScript', 'Node.js', 'Express', 'MongoDB', 'Three.js', 'Tailwind', 'HTML5', 'CSS3', 'SCSS'],
    links: [{ label: 'OPEN PROJECT', url: 'https://dekorfurniture.vercel.app/' }],
  },
  {
    name: 'Hannah Morgan Homes',
    tagline: 'Real estate portfolio with a CRM and analytics behind it',
    kinds: ['web', 'ai'],
    color: 'blue',
    image: 'HannahMorgan.webp',
    problem: "An agent's portfolio site is useless if the leads it generates then die in an inbox.",
    built:
      'A luxury real estate site for a UAE coastline agent, built as a React single-page app on Base44 with Vite and Tailwind. An on-page AI assistant qualifies buyers conversationally (budget, emirate, beachfront or skyline) and routes them to the right listings or the enquiry form. Behind it sits a private CRM for tracking leads through the pipeline and an analytics dashboard showing where enquiries actually come from.',
    stack: [
      'React',
      'Vite',
      'Tailwind',
      'AI Assistant',
      'CRM',
      'Analytics',
      'JavaScript',
      'TypeScript',
      'React Router',
      'Radix UI',
      'Framer Motion',
      'Base44',
    ],
    links: [
      { label: 'OPEN PROJECT', url: 'https://morgan-horizon-homes.base44.app/' },
      { label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/Hannah-Morgan-Homes' },
    ],
  },
  {
    name: 'Prime Real Estate',
    tagline: 'Property marketing with 3D visuals',
    kinds: ['web'],
    color: 'blue',
    image: 'Prime.webp',
    problem: "Property listings are dull, and dull listings don't convert.",
    built:
      'A marketing site with GSAP-driven scroll animation, Three.js visuals and a MySQL-backed listings database, wrapped in a lead capture flow that actually gets used.',
    stack: ['JavaScript', 'Three.js', 'GSAP', 'MySQL', 'Tailwind', 'HTML5'],
    links: [{ label: 'OPEN PROJECT', url: 'https://prime-marketing-two.vercel.app/' }],
  },
  {
    name: 'Stroke Prediction Model',
    tagline: 'Machine learning on messy clinical data',
    kinds: ['ai'],
    color: 'green',
    image: 'stroke.webp',
    problem:
      'Predicting stroke risk from a real, imbalanced clinical dataset where the interesting cases are rare.',
    built:
      'A RandomForestClassifier trained in Python, with pandas handling cleaning and feature engineering, careful treatment of the class imbalance, and evaluation that goes past raw accuracy. Published as a public Kaggle notebook.',
    stack: ['Python', 'Pandas', 'Scikit-learn', 'RandomForest', 'Matplotlib', 'Kaggle'],
    links: [
      {
        label: 'OPEN PROJECT',
        url: 'https://www.kaggle.com/code/abood186/stroke-prediction-using-randomforestclassifier',
      },
    ],
  },
  {
    name: 'Uniformers',
    tagline: 'Bilingual B2B site for a Sharjah uniform maker',
    kinds: ['web'],
    color: 'pink',
    image: 'Uniformers.webp',
    problem: 'I was pitching a company whose online presence undercut every word of the pitch.',
    built:
      'The full company website for a uniform, workwear and merchandise manufacturer in Sharjah, product categories, services, a size guide and a request-a-quote flow, in English and Arabic. Designed and built while I was working their sales floor; the project that turned me from a salesperson who dabbled into a developer.',
    stack: ['HTML5', 'CSS3', 'JavaScript', 'English / Arabic', 'Responsive', 'SEO'],
    links: [{ label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/Uniformers' }],
  },
  {
    name: 'Abdullah.exe',
    tagline: 'This site, designed and built by hand',
    kinds: ['web'],
    color: 'green',
    image: 'Portfolio.webp',
    problem:
      'A template portfolio says nothing about how you build. I wanted the site itself to be the first project a visitor judges.',
    built:
      'A neo-brutalist 3D portfolio designed and coded by hand. You can smash the headline or throw its letters, wipe the page from light to dark, play notes on the skill keys and find a driving game hidden somewhere on the site. It works with a keyboard and a screen reader, and stays calm for people who prefer less motion.',
    stack: ['TypeScript', 'Vite', 'Tailwind', 'Three.js', 'HTML5', 'CSS3', 'Vitest', 'SEO', 'Vercel'],
    links: [
      { label: 'OPEN PROJECT', url: 'https://www.abdullahexe.online' },
      { label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/Abdullah.exe' },
    ],
  },
  {
    name: 'LeadPulse',
    tagline: 'Verify leads before you spend time on them',
    kinds: ['web', 'ai'],
    color: 'orange',
    image: 'LeadPulse.webp',
    problem:
      "Old lead lists rot. Cold calling or emailing contacts whose addresses and websites no longer exist wrecks your sender reputation and wastes a sales team's day.",
    built:
      "A desktop app for cold outreach teams: drag in an Excel or CSV file with an email and/or website column and it checks every lead concurrently, flagging what's dead before anyone picks up the phone. Safe, Normal and Fast scan speeds trade throughput against getting rate-limited, and it ships as a standalone Windows executable. Grew out of a one-off script I wrote to clean our own lists.",
    stack: [
      'Python',
      'asyncio',
      'Desktop GUI',
      'Excel / CSV',
      'PyInstaller',
      'Automation',
      'PyQt6',
      'aiohttp',
      'dnspython',
      'Beautiful Soup',
      'openpyxl',
      'SQLite',
      'pytest',
      'GitHub Actions',
    ],
    links: [{ label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/LeadPulse' }],
  },
  {
    name: 'Al Habibi Bakery',
    tagline: 'My first real client',
    kinds: ['web'],
    color: 'pink',
    image: 'Habibi.webp',
    problem: 'A local bakery with great products and no way for anyone to find them online.',
    built:
      "A responsive site built for my local bakery, the project that started my lead generation and taught me how to work with a client who doesn't speak in technical terms.",
    stack: ['HTML5', 'CSS3', 'JavaScript', 'WebGL', 'Three.js', 'Responsive', 'SCSS'],
    links: [{ label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/Al-Habibi-Bakery.github.io' }],
  },
  {
    name: 'SuperCar App',
    tagline: 'Android wiki for supercar manufacturers',
    kinds: ['mobile'],
    color: 'orange',
    image: 'SuperCar App.webp',
    problem: 'I wanted to learn Android properly, and I wanted to look at cars.',
    built:
      'A native Android wiki app covering the history and specs of the major supercar manufacturers, built with Material UI components and proper lifecycle handling.',
    stack: ['Java', 'Kotlin', 'Android SDK', 'XML', 'Material UI', 'Gradle'],
    links: [
      {
        label: 'OPEN PROJECT',
        url: 'https://drive.google.com/drive/folders/1AAui8mtSlI0Icuko635WuqXJL2-oai_4?usp=sharing',
      },
    ],
  },
  {
    name: 'Trivia App',
    tagline: 'Live API consumption on Android',
    kinds: ['mobile'],
    color: 'yellow',
    image: 'Trivia.webp',
    problem: 'Coursework that needed to prove I could talk to a real API, not a hardcoded array.',
    built:
      'A Kotlin app that pulls random trivia questions from a live REST API with selectable difficulty levels, handling loading states, errors and configuration changes properly.',
    stack: ['Kotlin', 'Android Studio', 'REST API', 'JSON', 'Gradle'],
    note: 'The code is in a private university repository.',
    links: [],
  },
  {
    name: 'Dragons & Knights',
    tagline: 'A solo indie game, start to finish',
    kinds: ['games'],
    color: 'purple',
    image: 'DndK.webp',
    problem: 'I wanted to know whether I could finish a game on my own rather than abandon it at 60%.',
    built:
      'A complete indie game built solo in Unity, gameplay scripting in C#, physics, animation and level design, then shipped publicly to itch.io.',
    stack: ['Unity', 'C#', 'Physics', 'Animation', 'Game Design'],
    links: [{ label: 'OPEN PROJECT', url: 'https://a6dullah.itch.io/dragons-knights' }],
  },
  {
    name: 'Hallways',
    tagline: 'Branching horror with multiple endings',
    kinds: ['games'],
    color: 'red',
    image: 'Twine.webp',
    problem:
      'Interactive fiction is the cheapest way to learn how choice and consequence actually feel to a player.',
    built:
      'A horror game written in Twine with Harlowe, built around branching choices that lead to genuinely different endings, with custom CSS and original artwork.',
    stack: ['Twine', 'Harlowe', 'HTML5', 'CSS3', 'Branching Narrative'],
    links: [
      {
        label: 'OPEN PROJECT',
        url: 'https://drive.google.com/drive/folders/1Ddc5JVyv-Wa_dSpraJdL7n838MO633_5?usp=sharing',
      },
    ],
  },
  {
    name: 'Bound',
    tagline: 'Real-time multiplayer card game',
    kinds: ['web', 'games'],
    color: 'purple',
    image: 'Bound.webp',
    problem:
      'Our uni friend group played a house-rules version of Hokm between every lecture, and we were tired of carrying a deck around (and being side-eyed by lecturers).',
    built:
      'An online multiplayer version of our custom Hokm: a 36-card deck with two Jokers, anti-clockwise play, Joker trap fouls, and the high-stakes “Bound” call to sweep all nine tricks. A Node.js and Socket.IO server runs the game state and lobbies in real time, with a React client built on Vite. After every trick a checker works out whether the round is already mathematically decided and ends it early. It started as a Python prototype before moving to the web.',
    stack: ['JavaScript', 'React', 'Vite', 'Node.js', 'Express', 'Socket.IO', 'Python', 'HTML5', 'CSS3'],
    links: [
      { label: 'PLAY IT', url: 'https://theboundgame.vercel.app' },
      { label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/BoundWeb' },
      { label: 'PYTHON VERSION', url: 'https://github.com/4bdulllahh/Bound' },
    ],
  },
  {
    name: 'Creative Coding',
    tagline: 'Ten generative sketches in p5.js',
    kinds: ['web', 'games'],
    color: 'pink',
    image: 'CreativeCoding.webp',
    problem:
      'I wanted to get comfortable drawing with code (motion, pixels, sound and data), not just laying out boxes on a page.',
    built:
      'A series of ten p5.js sketches that build up from simple shapes to an asteroid shooter with a title screen, scoring and saved high scores. Along the way: pixel manipulation, pointillism and posterize filters, clipping masks, kinetic typography, mouse trails, an interactive galaxy, a live audio visualiser and pie-chart data visualisation.',
    stack: ['JavaScript', 'p5.js', 'p5.sound', 'HTML5', 'CSS3', 'Generative Art'],
    links: [{ label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/Creative-Coding' }],
  },
  {
    name: 'Arduino Projects',
    tagline: 'Sensors, circuits and firmware',
    kinds: ['hardware'],
    color: 'blue',
    problem:
      "Before the laser turret I needed the fundamentals: reading sensors, driving outputs and wiring circuits that don't fry the board.",
    built:
      'Six Arduino builds written in C++: a traffic light sequence, an ultrasonic distance sensor, a rain sensor, a sound sensor, a potentiometer-controlled output and a keypad input. The set finishes with the first version of the face-tracking laser, where a Python script talks to the board over serial.',
    stack: ['C++', 'Arduino', 'Python', 'Sensors', 'Electronics', 'Serial'],
    links: [{ label: 'VIEW CODE', url: 'https://github.com/4bdulllahh/Ardiono-Projects' }],
  },
];
