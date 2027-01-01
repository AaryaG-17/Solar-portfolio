// Single source of truth for the solar system and the resume content.

export interface Place { x?: number; y?: number; w?: number } // x and w in vw, y in vh
export interface Extra extends Place { id: string; text: string }
export type Block = 'top' | 'left' | 'right';

// Text fields accept: **bold**, __italic__, [label](https://url) and {20:sized text}.
export interface Body {
  id: string;
  name: string;
  section: string;          // resume section this body represents
  parent: string | null;    // id of the body it orbits; null for the Sun
  radius: number;
  orbitRadius: number;      // distance from parent
  orbitSpeed: number;       // radians per second
  phase: number;            // starting angle in the parent's orbit plane
  color: string;
  tilt?: number;            // axial tilt in radians
  rings?: boolean;
  emissive?: boolean;
  focusDistance: number;    // camera distance when focused
  content: {
    summary: string;
    items: string[];
    extras?: Extra[];
    place?: Partial<Record<Block, Place>>;
  };
}

export const bodies: Body[] = [
  {
    id: 'sun', name: "Sun", section: "Introduction", parent: null,
    radius: 3, orbitRadius: 0, orbitSpeed: 0, phase: 0,
    color: '#ffcc66', emissive: true, focusDistance: 12,
    content: {
      summary: "Computer Science (Software Engineering) student and AI-assisted software developer, finding problems and building solutions.",
      items: [
        "He/Him, Vishwakarma Institute of Technology, Pune Division, Maharashtra, India",
      ],
    },
  },
  {
    id: 'mercury', name: "Mercury", section: "Education", parent: "sun",
    radius: 0.4, orbitRadius: 7, orbitSpeed: 1.2, phase: 0,
    color: '#b5b5b5', focusDistance: 4,
    content: {
      summary: "Vishwakarma Institute of Technology",
      items: [
        "Computer Science (Software Engineering), Computer Software Engineering",
        "2024 – Jun 2028",
        "Skills: Database Management System (DBMS), Iterative Development and 2 more",
      ],
    },
  },
  {
    id: 'venus', name: "Venus", section: "Experience", parent: "sun",
    radius: 0.7, orbitRadius: 10, orbitSpeed: 0.9, phase: 0.8,
    color: '#e8c48a', focusDistance: 5.5,
    content: {
      summary: "Summer Intern at Kale Logistics Solutions. Jun 2026, 1 month, Pune Division (hybrid).",
      items: [
        "Developed a FastAPI-based vessel search backend through an iterative AI-assisted development workflow, defining the requirements and architecture while reviewing, testing and redefining at each stage.",
        "Internship certificate issued by Kale Logistics Solutions for work as an intern in the Artificial Intelligence Department.",
        "Skills: Python, FastAPI and 2 more",
      ],
    },
  },
  {
    id: 'earth', name: "Earth", section: "About", parent: "sun",
    radius: 0.75, orbitRadius: 14, orbitSpeed: 0.7, phase: 1.6,
    color: '#3b7bd4', tilt: 0.41, focusDistance: 5.5,
    content: {
      summary: "I'm a Computer Science (Software Engineering) undergraduate at VIT Pune, interested in building practical software and understanding how systems work.",
      items: [
      ],
    },
  },
  {
    id: 'moon', name: "Moon", section: "AI in my workflow", parent: "earth",
    radius: 0.2, orbitRadius: 2, orbitSpeed: 2.5, phase: 0,
    color: '#cccccc', focusDistance: 2.5,
    content: {
      summary: "I use AI tools as part of my development workflow: defining requirements, exploring approaches, directing implementation, and reviewing, testing, debugging and refining the results.",
      items: [
        "I see AI not as a replacement for my own thinking, but as a helper that offers suggestions, helps me explore alternatives and supports me in my work.",
        "The core responsibilities remain with me.",
      ],
    },
  },
  {
    id: 'mars', name: "Mars", section: "Skills", parent: "sun",
    radius: 0.55, orbitRadius: 18, orbitSpeed: 0.55, phase: 2.4,
    color: '#c1582f', focusDistance: 4.5,
    content: {
      summary: "Skills, split across two moons.",
      items: [
        "Phobos: Software skills, Deimos: Concepts and methods",
      ],
    },
  },
  {
    id: 'phobos', name: "Phobos", section: "Software skills", parent: "mars",
    radius: 0.12, orbitRadius: 1.5, orbitSpeed: 2.0, phase: 0,
    color: '#8a7d72', focusDistance: 1.6,
    content: {
      summary: "Languages, libraries and tools.",
      items: [
        "Python, SQL, MySQL, FastAPI, RapidFuzz, Astropy, pytest, Git, GitHub",
      ],
    },
  },
  {
    id: 'deimos', name: "Deimos", section: "Concepts and methods", parent: "mars",
    radius: 0.09, orbitRadius: 2.2, orbitSpeed: 1.2, phase: 2.0,
    color: '#9a8c7e', focusDistance: 1.4,
    content: {
      summary: "Ways of working and areas of knowledge.",
      items: [
        "Database Management System (DBMS), Scientific Computing, Monte Carlo Simulation, Iterative Development, Prompt Writing",
      ],
    },
  },
  {
    id: 'jupiter', name: "Jupiter", section: "Projects", parent: "sun",
    radius: 1.8, orbitRadius: 26, orbitSpeed: 0.3, phase: 3.2,
    color: '#d8b58a', focusDistance: 9,
    content: {
      summary: "Three projects, one on each moon.",
      items: [
        "Io: Physics Constraint Engine",
        "Europa: Advanced Inventory Management System",
        "Ganymede: GestureOS",
      ],
    },
  },
  {
    id: 'io', name: "Io", section: "Physics Constraint Engine (PCE)", parent: "jupiter",
    radius: 0.25, orbitRadius: 3.2, orbitSpeed: 1.5, phase: 0,
    color: '#e8d56a', focusDistance: 2.5,
    content: {
      summary: "A physics-based companion tool to the Transit Least Squares (TLS) exoplanet search algorithm.",
      items: [
        "Uses a star's catalog mass and radius with orbital mechanics (Kepler's third law, Roche limit, transit geometry) to compute which orbital periods, transit durations and transit depths are physically possible for that star.",
        "Propagates stellar measurement uncertainty through 10,000 Monte Carlo samples to produce two confidence zones rather than a single cutoff.",
        "An independent pipeline runs PCE and TLS separately on the same star and automatically verdicts whether TLS's detected signal falls within PCE's physical bounds.",
        "513 automated tests passing.",
        "Currently investigating why PCE's zones aren't yet narrow enough to reduce TLS's search cost, and running injection tests to measure true/false positive behavior on synthetic planets.",
      ],
    },
  },
  {
    id: 'europa', name: "Europa", section: "Advanced Inventory Management System", parent: "jupiter",
    radius: 0.22, orbitRadius: 4.2, orbitSpeed: 1.1, phase: 2.2,
    color: '#d9d2c3', focusDistance: 2.5,
    content: {
      summary: "A full-stack system built with Python, Flask and MySQL through an iterative AI-assisted workflow. I defined the requirements and structure, directed the implementation, and reviewed, tested, debugged and refined the software.",
      items: [
        "Designed and implemented a relational database for inventory and related entities",
        "Implemented CRUD operations and SQL queries for managing application data",
        "Used SQL views, joins, subqueries, aggregation and HAVING clauses for data retrieval and analysis",
        "Implemented database triggers, indexes and audit logging",
        "Added user authentication and real-time application updates",
        "Applied parameterized queries and connection pooling for database interaction",
        "Containerized the application using Docker",
      ],
    },
  },
  {
    id: 'ganymede', name: "Ganymede", section: "GestureOS", parent: "jupiter",
    radius: 0.3, orbitRadius: 5.3, orbitSpeed: 0.8, phase: 4.1,
    color: '#a89f94', focusDistance: 2.5,
    content: {
      summary: "A modular hand gesture recognition framework, in development through an iterative AI-assisted workflow. I define the requirements and architecture while directing, reviewing, testing, debugging and refining the implementation.",
      items: [
        "Built real-time hand tracking and gesture recognition using Python, OpenCV and the MediaPipe Tasks API",
        "Designed a modular architecture separating gesture detection from action execution",
        "Designed the gesture system to minimize conflicts and allow new gestures and actions to be added independently",
      ],
    },
  },
  {
    id: 'saturn', name: "Saturn", section: "Certifications", parent: "sun",
    radius: 1.5, orbitRadius: 34, orbitSpeed: 0.2, phase: 4.0,
    color: '#e3cf9d', rings: true, focusDistance: 9,
    content: {
      summary: "Five certifications, one on each moon.",
      items: [
        "Titan: AI Fluency, Rhea: Python Logic & Flow, Iapetus: Python Fundamentals, Dione: AI Foundations, Tethys: Claude 101",
      ],
    },
  },
  {
    id: 'titan', name: "Titan", section: "AI Fluency: Framework and Foundations", parent: "saturn",
    radius: 0.3, orbitRadius: 3.7, orbitSpeed: 0.9, phase: 1.0,
    color: '#e0a84e', focusDistance: 2.5,
    content: {
      summary: "Claude Academy, Anthropic. Issued Dec 2026.",
      items: [
        "Credential ID: b5ceae81edec7a29f4712dc3f16e5f55",
      ],
    },
  },
  {
    id: 'rhea', name: "Rhea", section: "Python Section 2/3: Logic & Flow", parent: "saturn",
    radius: 0.2, orbitRadius: 4.3, orbitSpeed: 0.75, phase: 3.0,
    color: '#bdb8b0', focusDistance: 2.2,
    content: {
      summary: "Coddy. Issued Nov 2026.",
      items: [
        "Strengthened Python skills with dictionaries and sets, data aggregation, list comprehensions, lambda functions, recursion and error handling.",
        "Built a Contact Book Application, Student Records Manager and Inventory Management System, developing more efficient problem-solving and data-processing techniques.",
        "Credential ID: tEr78Q-python-C8r1xh",
      ],
    },
  },
  {
    id: 'iapetus', name: "Iapetus", section: "Python Section 1/3: Python Fundamentals", parent: "saturn",
    radius: 0.19, orbitRadius: 4.9, orbitSpeed: 0.62, phase: 5.0,
    color: '#9d9488', focusDistance: 2.2,
    content: {
      summary: "Coddy. Issued Oct 2026.",
      items: [
        "Covered variables, data types, operators, conditional logic, loops and functions.",
        "Gained hands-on experience with lists and tuples, applied in a Bill Split Calculator, a customized FizzBuzz program and a dynamic Daily Expense Tracker.",
        "Credential ID: tEr78Q-python-ZP9neU",
      ],
    },
  },
  {
    id: 'dione', name: "Dione", section: "AI Foundations", parent: "saturn",
    radius: 0.17, orbitRadius: 5.5, orbitSpeed: 0.5, phase: 0.4,
    color: '#c9c4bc', focusDistance: 2,
    content: {
      summary: "OpenAI. Issued Oct 2026, expires Apr 2027.",
      items: [
        "Skill: Prompt Writing, Credential ID: 196647460",
      ],
    },
  },
  {
    id: 'tethys', name: "Tethys", section: "Claude 101", parent: "saturn",
    radius: 0.16, orbitRadius: 6.1, orbitSpeed: 0.42, phase: 2.1,
    color: '#d6d3cd', focusDistance: 2,
    content: {
      summary: "Claude Academy, Anthropic. Issued Sep 2026.",
      items: [
        "Skill: Prompt Writing",
        "Credential ID: 33dec042e792e02a7f54745ead2d52bc",
      ],
    },
  },
  {
    id: 'uranus', name: "Uranus", section: "Interests", parent: "sun",
    radius: 1.1, orbitRadius: 41, orbitSpeed: 0.14, phase: 5.0,
    color: '#9fdde0', focusDistance: 6.5,
    content: {
      summary: "I'm particularly interested in problem-solving, software development and understanding how things work.",
      items: [
        "I enjoy questioning conventional approaches, exploring unconventional ideas and looking for alternative ways to tackle problems.",
      ],
    },
  },
  {
    id: 'neptune', name: "Neptune", section: "Contact", parent: "sun",
    radius: 1.05, orbitRadius: 47, orbitSpeed: 0.11, phase: 0.5,
    color: '#4166d5', focusDistance: 6.5,
    content: {
      summary: "Always open to connecting with developers, collaborators and people working on interesting problems.",
      items: [
        "linkedin.com/in/aarya-gore-905993345",
      ],
    },
  },
];

export const bodyById = (id: string) => bodies.find((b) => b.id === id);
