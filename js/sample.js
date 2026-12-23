// A fictional example resume, shown on first visit so people can see what a
// finished resume looks like. All names, links and numbers are made up.

import { normalizeResume } from './model.js';

export function sampleResume() {
  return normalizeResume({
    basics: {
      name: 'Sara Malik',
      label: 'Full-Stack Developer',
      email: 'sara.malik@example.com',
      phone: '+1 555 0100',
      url: 'https://example.com',
      summary: 'Full-stack developer with 4 years of experience building fast, accessible web apps in TypeScript and Python. I enjoy turning slow, manual processes into simple tools, and I care about tests, clear code and measurable results.',
      location: { city: 'Toronto', region: 'Canada' },
      profiles: [
        { network: 'GitHub', username: 'saramalik-dev', url: 'https://github.com/saramalik-dev' },
        { network: 'LinkedIn', username: 'sara-malik-dev', url: 'https://www.linkedin.com/in/sara-malik-dev' },
      ],
    },
    work: [
      {
        name: 'Northwind Logistics',
        position: 'Software Engineer',
        location: 'Toronto, Canada',
        startDate: '2023-03',
        endDate: '',
        highlights: [
          'Rebuilt the shipment tracking dashboard in React and TypeScript, cutting page load time from 6.1s to 1.4s.',
          'Designed a REST API in FastAPI that serves 2M requests a day with 99.95% uptime.',
          'Automated invoice reconciliation with Python, saving the finance team 15 hours a week.',
          'Mentored 3 junior developers and introduced code review guidelines adopted by 4 teams.',
        ],
      },
      {
        name: 'Brightleaf Studio',
        position: 'Junior Web Developer',
        location: 'Remote',
        startDate: '2021-06',
        endDate: '2023-02',
        highlights: [
          'Delivered 12 client websites on time, with an average Lighthouse accessibility score of 98.',
          'Introduced automated testing with Jest and GitHub Actions, reducing production bugs by 35%.',
        ],
      },
    ],
    projects: [
      {
        name: 'BudgetBee',
        url: 'https://example.com/budgetbee',
        description: 'Open-source personal budgeting app used by 1,200 people.',
        highlights: ['Built offline sync with IndexedDB and a service worker.'],
        keywords: ['TypeScript', 'React', 'IndexedDB', 'PWA'],
      },
    ],
    education: [
      {
        institution: 'University of Toronto',
        studyType: 'BSc',
        area: 'Computer Science',
        location: 'Toronto, Canada',
        startDate: '2017-09',
        endDate: '2021-05',
        score: 'GPA 3.7 / 4.0',
        courses: ['Data Structures', 'Databases', 'Computer Networks'],
      },
    ],
    skills: [
      { name: 'Languages', keywords: ['TypeScript', 'JavaScript', 'Python', 'SQL'] },
      { name: 'Frameworks', keywords: ['React', 'Node.js', 'FastAPI', 'Express'] },
      { name: 'Tools', keywords: ['PostgreSQL', 'Docker', 'Git', 'GitHub Actions', 'AWS'] },
    ],
    certificates: [
      { name: 'AWS Certified Cloud Practitioner', issuer: 'Amazon Web Services', date: '2022-11' },
    ],
    languages: [
      { language: 'English', fluency: 'Fluent' },
      { language: 'Urdu', fluency: 'Native' },
    ],
  });
}
