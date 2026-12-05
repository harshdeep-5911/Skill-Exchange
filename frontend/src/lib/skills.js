// Suggested skills for pickers and filters (people can also type their own).
const SKILLS = [
  "3D Modeling", "Accounting", "Animation", "Android Development", "API Development", "Arduino & IoT",
  "Audio Editing", "Blockchain", "Blog Writing", "Branding", "Business Plans", "C++",
  "Canva Design", "Career Coaching", "Cloud & DevOps", "Copywriting", "Customer Support", "Cybersecurity",
  "Data Analysis", "Data Entry", "Data Science", "Database Design", "Email Marketing", "Excel & Spreadsheets",
  "Figma", "Financial Modeling", "Flutter", "Game Development", "Ghostwriting", "Graphic Design",
  "Illustration", "Interior Design", "iOS Development", "Java", "JavaScript", "Language Tutoring",
  "Legal Writing", "Logo Design", "Machine Learning", "Math Tutoring", "Mobile Apps", "Motion Graphics",
  "Music Production", "Node.js", "Photo Editing", "Photography", "Podcast Editing", "Power BI",
  "Presentation Design", "Product Management", "Project Management", "Proofreading", "Python", "React",
  "Research", "Resume Writing", "Sales", "Script Writing", "SEO", "Social Media Marketing",
  "SQL", "Technical Writing", "Translation", "UI/UX Design", "Video Editing", "Virtual Assistant",
  "Voice Over", "Web Development", "WordPress", "YouTube Thumbnails",
];

export const SKILL_SUGGESTIONS = [...SKILLS].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
