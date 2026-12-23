import type { Color } from './projects';

export interface Skill {
  name: string;
  /** My own honest read, from 0 to 100. */
  level: number;
  /** Where I used it. */
  note: string;
}
export interface Branch {
  name: string;
  icon: string;
  color: Color;
  skills: Skill[];
}

/** Every skill on the tree. The branches grow in this order, from left to right. */
export const BRANCHES: Branch[] = [
  {
    name: 'Frontend',
    icon: 'ri-layout-masonry-line',
    color: 'blue',
    skills: [
      { name: 'HTML5', level: 95, note: 'Every site here, hand-written, semantic and accessible.' },
      { name: 'CSS3', level: 92, note: "This portfolio's neo-brutalist system, top to bottom." },
      { name: 'JavaScript', level: 90, note: 'Interaction layer on Dekor, Prime, Bound and this site.' },
      { name: 'TypeScript', level: 82, note: 'DocSanitize and Paperless, both written in strict mode.' },
      {
        name: 'Tailwind CSS',
        level: 90,
        note: 'The design system behind DocSanitize, Paperless, Dekor and Prime.',
      },
      { name: 'React', level: 82, note: "DocSanitize, Paperless and Bound's multiplayer client." },
      { name: 'Vue 3', level: 75, note: 'Hannah Morgan Homes: CRM views and analytics dashboard.' },
      { name: 'Next.js', level: 74, note: 'DocSanitize: App Router with a fully static export.' },
      { name: 'Three.js', level: 72, note: '3D product and property visuals on Dekor and Prime.' },
      { name: 'GSAP', level: 68, note: 'Scroll and timeline animation on client marketing sites.' },
      { name: 'SCSS', level: 78, note: 'Dekor, the Al Habibi Bakery site and my web dev coursework.' },
      { name: 'React Router', level: 78, note: 'Page routing on Perfect Shades and Hannah Morgan Homes.' },
      { name: 'React Three Fiber', level: 70, note: 'The low-poly highway, cars and lighting in Typencut.' },
      { name: 'Canvas 2D', level: 76, note: 'Matrixii redraws every video frame as falling characters.' },
      {
        name: 'Web Audio API',
        level: 74,
        note: "Typencut's engine sounds and fifteen music tracks, all synthesised in code.",
      },
      {
        name: 'MediaRecorder & getUserMedia',
        level: 72,
        note: 'Live webcam input and video export with sound in Matrixii.',
      },
    ],
  },
  {
    name: 'Backend & Data',
    icon: 'ri-server-line',
    color: 'green',
    skills: [
      { name: 'Python', level: 90, note: 'HomingPigeon, LeadPulse, the stroke prediction model.' },
      { name: 'Node.js', level: 80, note: "Dekor's payment flow and Bound's real-time game server." },
      { name: 'Express', level: 76, note: 'REST routing and middleware on Dekor.' },
      { name: 'Socket.IO', level: 72, note: 'Real-time lobbies and game state for Bound.' },
      { name: 'REST APIs', level: 85, note: 'Certified by LinkedIn Learning; consumed in the Trivia app.' },
      { name: 'MongoDB', level: 78, note: "Dekor's product catalogue and order store." },
      { name: 'MySQL', level: 74, note: 'Relational listings data for Prime Real Estate.' },
      {
        name: 'IndexedDB & Local-First',
        level: 75,
        note: 'Paperless keeps every invoice on-device, with no server at all.',
      },
      { name: 'SQLite', level: 80, note: "HomingPigeon's local campaign and contact database." },
      {
        name: 'PDF Engineering',
        level: 78,
        note: 'pdf-lib and pdf.js: redaction, signing and rendering in DocSanitize; invoices in Paperless.',
      },
      { name: 'SQL', level: 76, note: 'Schema design and querying across coursework and projects.' },
      {
        name: 'httpx, aiohttp & asyncio',
        level: 80,
        note: 'Thousands of concurrent requests in GeoHarvest and LeadPulse.',
      },
      {
        name: 'Beautiful Soup',
        level: 75,
        note: 'Pulling company names, phones and LinkedIn links off home pages in LeadPulse.',
      },
      { name: 'openpyxl', level: 78, note: 'Excel import and export across GeoHarvest and LeadPulse.' },
      { name: 'Tkinter', level: 70, note: 'The custom installers for GeoHarvest and LeadPulse.' },
      {
        name: 'PyInstaller',
        level: 80,
        note: 'Ships HomingPigeon, GeoHarvest and LeadPulse as Windows apps.',
      },
    ],
  },
  {
    name: 'Data & AI',
    icon: 'ri-brain-line',
    color: 'purple',
    skills: [
      { name: 'Pandas', level: 80, note: 'Cleaning and feature engineering for the stroke dataset.' },
      { name: 'Scikit-learn', level: 76, note: 'RandomForestClassifier trained and tuned on Kaggle.' },
      { name: 'Google Agent Dev Kit', level: 70, note: 'Certified at the GDG Bath Spa UAE agents workshop.' },
      {
        name: 'LLM Training & Prompting',
        level: 75,
        note: 'Agent workflows and prompt design in day-to-day builds.',
      },
      { name: 'OpenCV', level: 72, note: 'Real-time face detection driving the laser turret.' },
      { name: 'Data Visualisation', level: 70, note: 'Matplotlib model reports and p5.js chart sketches.' },
      {
        name: 'LLM APIs (Gemini, Claude, OpenAI)',
        level: 78,
        note: 'GeoHarvest scores every lead against your ideal customer.',
      },
    ],
  },
  {
    name: 'Mobile',
    icon: 'ri-smartphone-line',
    color: 'orange',
    skills: [
      { name: 'Kotlin', level: 82, note: 'Trivia app and the SuperCar wiki app.' },
      { name: 'Java', level: 78, note: "Android fundamentals and the SuperCar app's core." },
      { name: 'Android SDK', level: 80, note: 'Activities, fragments, lifecycle and Material UI.' },
      { name: 'Android Studio', level: 82, note: 'Primary mobile environment.' },
      { name: 'Gradle', level: 70, note: 'Build configuration and dependency management.' },
    ],
  },
  {
    name: 'Hardware & Systems',
    icon: 'ri-cpu-line',
    color: 'red',
    skills: [
      { name: 'C++', level: 74, note: 'Arduino firmware for servo control and sensor reads.' },
      {
        name: 'WebAssembly',
        level: 68,
        note: 'FFmpeg, Tesseract OCR and HEIC decoding in the browser for DocSanitize.',
      },
      { name: 'Arduino', level: 80, note: 'Face-tracking turret plus six sensor and circuit builds.' },
      { name: 'PyQt6', level: 78, note: "HomingPigeon's multi-threaded desktop interface." },
      { name: '3D Modelling & Printing', level: 65, note: 'CAD and printed parts for the turret housing.' },
      {
        name: 'Email Infrastructure',
        level: 72,
        note: 'SPF, DKIM and DMARC checking built into HomingPigeon.',
      },
    ],
  },
  {
    name: 'Game & Interactive',
    icon: 'ri-gamepad-line',
    color: 'pink',
    skills: [
      { name: 'Unity', level: 75, note: 'Dragons & Knights, built and shipped solo to itch.io.' },
      { name: 'C#', level: 72, note: 'Gameplay, physics and animation scripting in Unity.' },
      { name: 'Twine / Harlowe', level: 80, note: 'Hallways: branching horror with multiple endings.' },
      {
        name: 'p5.js',
        level: 74,
        note: 'Ten Creative Coding sketches, from pixel filters to an asteroid shooter.',
      },
      { name: 'Game & Level Design', level: 70, note: 'Pacing, feedback loops and difficulty curves.' },
    ],
  },
  {
    name: 'Design & Tooling',
    icon: 'ri-palette-line',
    color: 'yellow',
    skills: [
      { name: 'Figma', level: 75, note: 'Layout and flow before any code gets written.' },
      { name: 'Adobe Creative Suite', level: 78, note: 'Asset production, retouching and brand work.' },
      { name: 'Git & GitHub', level: 85, note: 'Version control across every project listed here.' },
      { name: 'Vite', level: 72, note: 'Build tooling for Paperless, Bound and Hannah Morgan Homes.' },
      {
        name: 'Testing (Vitest & Playwright)',
        level: 72,
        note: 'Unit and browser tests running in CI on DocSanitize and Paperless.',
      },
      { name: 'Vercel', level: 80, note: 'Hosting for DocSanitize, Paperless, Dekor, Prime and this site.' },
      { name: 'UI / UX Design', level: 80, note: 'The whole visual language of this site.' },
      { name: 'pytest', level: 76, note: 'Offline test suites for HomingPigeon, GeoHarvest and LeadPulse.' },
      {
        name: 'GitHub Actions CI',
        level: 78,
        note: 'Tests and release builds on every push across my recent repos.',
      },
    ],
  },
];
