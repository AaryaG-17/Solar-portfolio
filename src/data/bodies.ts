// Single source of truth for the solar system and the resume content.
// Every field marked PLACEHOLDER should be replaced with real resume content.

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
  };
}

export const bodies: Body[] = [
  {
    id: 'sun', name: 'Sun', section: 'Introduction', parent: null,
    radius: 3, orbitRadius: 0, orbitSpeed: 0, phase: 0,
    color: '#ffcc66', emissive: true, focusDistance: 12,
    content: {
      summary: 'PLACEHOLDER: a short headline about who you are and what you build.',
      items: ['PLACEHOLDER: one-line positioning statement'],
    },
  },
  {
    id: 'mercury', name: 'Mercury', section: 'Education', parent: 'sun',
    radius: 0.4, orbitRadius: 7, orbitSpeed: 1.2, phase: 0,
    color: '#b5b5b5', focusDistance: 4,
    content: {
      summary: 'PLACEHOLDER: degree, institution, dates.',
      items: ['PLACEHOLDER: relevant coursework or honors'],
    },
  },
  {
    id: 'venus', name: 'Venus', section: 'Experience', parent: 'sun',
    radius: 0.7, orbitRadius: 10, orbitSpeed: 0.9, phase: 0.8,
    color: '#e8c48a', focusDistance: 5.5,
    content: {
      summary: 'PLACEHOLDER: roles and responsibilities.',
      items: ['PLACEHOLDER: role, organization, dates'],
    },
  },
  {
    id: 'earth', name: 'Earth', section: 'Skills', parent: 'sun',
    radius: 0.75, orbitRadius: 14, orbitSpeed: 0.7, phase: 1.6,
    color: '#3b7bd4', tilt: 0.41, focusDistance: 5.5,
    content: {
      summary: 'PLACEHOLDER: your technical skills grouped by area.',
      items: ['PLACEHOLDER: React, Python, FastAPI, ...'],
    },
  },
  {
    id: 'moon', name: 'Moon', section: 'Coursework', parent: 'earth',
    radius: 0.2, orbitRadius: 2, orbitSpeed: 2.5, phase: 0,
    color: '#cccccc', focusDistance: 2.5,
    content: {
      summary: 'PLACEHOLDER: notable coursework.',
      items: ['PLACEHOLDER: course name'],
    },
  },
  {
    id: 'mars', name: 'Mars', section: 'Projects', parent: 'sun',
    radius: 0.55, orbitRadius: 18, orbitSpeed: 0.55, phase: 2.4,
    color: '#c1440e', focusDistance: 4.5,
    content: {
      summary: 'PLACEHOLDER: overview of your project work.',
      items: [],
    },
  },
  {
    id: 'phobos', name: 'Phobos', section: 'Project', parent: 'mars',
    radius: 0.12, orbitRadius: 1.5, orbitSpeed: 2.0, phase: 0,
    color: '#8a7f75', focusDistance: 2,
    content: {
      summary: 'PLACEHOLDER: project description, your role, outcomes.',
      items: ['PLACEHOLDER: stack used', 'PLACEHOLDER: link'],
    },
  },
  {
    id: 'deimos', name: 'Deimos', section: 'Project', parent: 'mars',
    radius: 0.09, orbitRadius: 2.2, orbitSpeed: 1.2, phase: 2.0,
    color: '#a39a90', focusDistance: 2,
    content: {
      summary: 'PLACEHOLDER: project description, your role, outcomes.',
      items: ['PLACEHOLDER: stack used', 'PLACEHOLDER: link'],
    },
  },
  {
    id: 'jupiter', name: 'Jupiter', section: 'Research', parent: 'sun',
    radius: 1.8, orbitRadius: 26, orbitSpeed: 0.3, phase: 3.2,
    color: '#d8ca9d', focusDistance: 9,
    content: {
      summary: 'PLACEHOLDER: research interests and papers.',
      items: [],
    },
  },
  {
    id: 'io', name: 'Io', section: 'Publication', parent: 'jupiter',
    radius: 0.25, orbitRadius: 3.2, orbitSpeed: 1.5, phase: 0,
    color: '#e6d26c', focusDistance: 2.5,
    content: {
      summary: 'PLACEHOLDER: paper title, venue, year, summary.',
      items: ['PLACEHOLDER: link'],
    },
  },
  {
    id: 'europa', name: 'Europa', section: 'Project', parent: 'jupiter',
    radius: 0.22, orbitRadius: 4.2, orbitSpeed: 1.1, phase: 2.2,
    color: '#cfd8dc', focusDistance: 2.5,
    content: {
      summary: 'PLACEHOLDER: research project description.',
      items: ['PLACEHOLDER: stack used'],
    },
  },
  {
    id: 'saturn', name: 'Saturn', section: 'Achievements', parent: 'sun',
    radius: 1.5, orbitRadius: 34, orbitSpeed: 0.2, phase: 4.0,
    color: '#e3c88f', tilt: 0.47, rings: true, focusDistance: 8,
    content: {
      summary: 'PLACEHOLDER: awards, hackathons, recognitions.',
      items: [],
    },
  },
  {
    id: 'titan', name: 'Titan', section: 'Certifications', parent: 'saturn',
    radius: 0.3, orbitRadius: 3.6, orbitSpeed: 0.9, phase: 1.0,
    color: '#d9a441', focusDistance: 2.8,
    content: {
      summary: 'PLACEHOLDER: certifications and issuers.',
      items: ['PLACEHOLDER: certification name, year'],
    },
  },
  {
    id: 'uranus', name: 'Uranus', section: 'Interests', parent: 'sun',
    radius: 1.1, orbitRadius: 41, orbitSpeed: 0.14, phase: 5.0,
    color: '#9fd8df', tilt: 1.7, focusDistance: 6,
    content: {
      summary: 'PLACEHOLDER: technical and creative interests.',
      items: [],
    },
  },
  {
    id: 'neptune', name: 'Neptune', section: 'Contact', parent: 'sun',
    radius: 1.05, orbitRadius: 47, orbitSpeed: 0.11, phase: 0.5,
    color: '#3f54ba', focusDistance: 6,
    content: {
      summary: 'PLACEHOLDER: email, GitHub, LinkedIn.',
      items: ['PLACEHOLDER: email', 'PLACEHOLDER: GitHub', 'PLACEHOLDER: LinkedIn'],
    },
  },
];

export const bodyById = (id: string) => bodies.find((b) => b.id === id);
