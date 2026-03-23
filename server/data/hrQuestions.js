/**
 * HR Interview Questions Database
 * Categorized by question type for different interview scenarios
 */

const hrQuestions = {
  behavioral: [
    { id: 'b1', question: "Tell me about yourself and your background.", difficulty: 'easy', tags: ['introduction', 'background'] },
    { id: 'b2', question: "What are your greatest strengths?", difficulty: 'easy', tags: ['self-awareness', 'strengths'] },
    { id: 'b3', question: "What are your biggest weaknesses?", difficulty: 'medium', tags: ['self-awareness', 'improvement'] },
    { id: 'b4', question: "Why do you want to work for our company?", difficulty: 'medium', tags: ['motivation', 'research'] },
    { id: 'b5', question: "Why should we hire you?", difficulty: 'medium', tags: ['value-proposition', 'confidence'] },
    { id: 'b6', question: "Tell me about a time you faced a conflict at work. How did you resolve it?", difficulty: 'medium', tags: ['conflict-resolution', 'teamwork'] },
    { id: 'b7', question: "Describe a situation where you had to work under pressure.", difficulty: 'medium', tags: ['stress-management', 'deadlines'] },
    { id: 'b8', question: "Give an example of when you showed leadership skills.", difficulty: 'hard', tags: ['leadership', 'initiative'] },
    { id: 'b9', question: "Tell me about a time you failed and what you learned from it.", difficulty: 'hard', tags: ['failure', 'growth-mindset'] },
    { id: 'b10', question: "Describe a situation where you disagreed with your manager.", difficulty: 'hard', tags: ['disagreement', 'professionalism'] },
    { id: 'b11', question: "How do you handle criticism or negative feedback?", difficulty: 'medium', tags: ['feedback', 'self-improvement'] },
    { id: 'b12', question: "Tell me about a time you had to adapt to a significant change at work.", difficulty: 'medium', tags: ['adaptability', 'change'] }
  ],

  technical: [
    { id: 't1', question: "Walk me through your technical expertise and relevant projects.", difficulty: 'easy', tags: ['technical-background', 'projects'] },
    { id: 't2', question: "What programming languages and frameworks are you proficient in?", difficulty: 'easy', tags: ['skills', 'languages'] },
    { id: 't3', question: "Explain a complex technical concept to a non-technical person.", difficulty: 'medium', tags: ['communication', 'technical-knowledge'] },
    { id: 't4', question: "How do you stay updated with the latest technology trends?", difficulty: 'medium', tags: ['learning', 'industry-knowledge'] },
    { id: 't5', question: "Describe your approach to debugging and problem-solving.", difficulty: 'medium', tags: ['problem-solving', 'debugging'] },
    { id: 't6', question: "Tell me about a challenging technical problem you solved.", difficulty: 'hard', tags: ['problem-solving', 'technical-depth'] },
    { id: 't7', question: "How do you ensure code quality and maintainability?", difficulty: 'medium', tags: ['code-quality', 'best-practices'] },
    { id: 't8', question: "Explain the difference between REST and GraphQL.", difficulty: 'medium', tags: ['api-design', 'architecture'] },
    { id: 't9', question: "How would you design a scalable system for high traffic?", difficulty: 'hard', tags: ['system-design', 'scalability'] },
    { id: 't10', question: "What is your experience with cloud platforms like AWS/Azure/GCP?", difficulty: 'medium', tags: ['cloud', 'infrastructure'] }
  ],

  situational: [
    { id: 's1', question: "You notice a colleague is struggling with their workload. What do you do?", difficulty: 'medium', tags: ['empathy', 'teamwork'] },
    { id: 's2', question: "Your project deadline is moved up by a week. How do you handle it?", difficulty: 'hard', tags: ['time-management', 'prioritization'] },
    { id: 's3', question: "A client is unhappy with the delivered work. How do you respond?", difficulty: 'hard', tags: ['client-management', 'conflict-resolution'] },
    { id: 's4', question: "You disagree with a team member's approach to a problem. What do you do?", difficulty: 'medium', tags: ['collaboration', 'disagreement'] },
    { id: 's5', question: "How would you handle a situation where you're asked to do something unethical?", difficulty: 'hard', tags: ['ethics', 'integrity'] },
    { id: 's6', question: "Your manager assigns you a task outside your job description. How do you respond?", difficulty: 'medium', tags: ['flexibility', 'initiative'] },
    { id: 's7', question: "You made a mistake that could impact the project. What do you do?", difficulty: 'medium', tags: ['accountability', 'problem-solving'] },
    { id: 's8', question: "How would you handle working with a difficult team member?", difficulty: 'medium', tags: ['interpersonal-skills', 'teamwork'] }
  ],

  roleSpecific: [
    { id: 'r1', question: "What interests you most about this specific role?", difficulty: 'easy', tags: ['motivation', 'role-fit'] },
    { id: 'r2', question: "How does this position align with your career goals?", difficulty: 'medium', tags: ['career-goals', 'long-term'] },
    { id: 'r3', question: "What relevant experience do you have for this position?", difficulty: 'easy', tags: ['experience', 'qualifications'] },
    { id: 'r4', question: "What do you know about the day-to-day responsibilities of this role?", difficulty: 'medium', tags: ['role-understanding', 'research'] },
    { id: 'r5', question: "What salary expectations do you have for this position?", difficulty: 'hard', tags: ['compensation', 'negotiation'] },
    { id: 'r6', question: "When would you be available to start if selected?", difficulty: 'easy', tags: ['availability', 'notice-period'] },
    { id: 'r7', question: "Are you interviewing with other companies right now?", difficulty: 'medium', tags: ['job-search', 'competition'] },
    { id: 'r8', question: "What is your preferred work arrangement (remote/hybrid/on-site)?", difficulty: 'easy', tags: ['work-style', 'preferences'] }
  ],

  cultureFit: [
    { id: 'c1', question: "How would you describe your ideal work environment?", difficulty: 'easy', tags: ['work-environment', 'preferences'] },
    { id: 'c2', question: "What type of management style do you work best with?", difficulty: 'medium', tags: ['management', 'work-style'] },
    { id: 'c3', question: "How do you prefer to receive feedback?", difficulty: 'easy', tags: ['feedback', 'communication'] },
    { id: 'c4', question: "What motivates you to do your best work?", difficulty: 'medium', tags: ['motivation', 'drive'] },
    { id: 'c5', question: "How do you contribute to a positive team culture?", difficulty: 'medium', tags: ['team-culture', 'collaboration'] },
    { id: 'c6', question: "Tell me about a time you went above and beyond at work.", difficulty: 'medium', tags: ['initiative', 'dedication'] },
    { id: 'c7', question: "How do you balance work and personal life?", difficulty: 'medium', tags: ['work-life-balance', 'wellness'] },
    { id: 'c8', question: "What are you passionate about outside of work?", difficulty: 'easy', tags: ['personality', 'interests'] }
  ]
};

const questionCategories = [
  { id: 'behavioral', name: 'Behavioral', description: 'Questions about past experiences and behavior', icon: 'users' },
  { id: 'technical', name: 'Technical', description: 'Questions about technical skills and knowledge', icon: 'code' },
  { id: 'situational', name: 'Situational', description: 'Hypothetical scenario-based questions', icon: 'briefcase' },
  { id: 'roleSpecific', name: 'Role Specific', description: 'Questions about the role and expectations', icon: 'target' },
  { id: 'cultureFit', name: 'Culture Fit', description: 'Questions about values and work style', icon: 'heart' }
];

/**
 * Get all questions or questions by category
 */
function getQuestions(category = null, difficulty = null) {
  let questions = [];
  
  if (category && hrQuestions[category]) {
    questions = hrQuestions[category];
  } else {
    questions = Object.values(hrQuestions).flat();
  }
  
  if (difficulty) {
    questions = questions.filter(q => q.difficulty === difficulty);
  }
  
  return questions;
}

/**
 * Get random questions
 */
function getRandomQuestions(count = 5, category = null, difficulty = null) {
  const questions = getQuestions(category, difficulty);
  const shuffled = [...questions].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

/**
 * Get a random interview question set
 */
function getInterviewSet(count = 10) {
  const set = [];
  
  // Always include some behavioral
  set.push(...getRandomQuestions(3, 'behavioral'));
  
  // Add technical
  set.push(...getRandomQuestions(2, 'technical'));
  
  // Add situational
  set.push(...getRandomQuestions(2, 'situational'));
  
  // Add role specific and culture fit
  set.push(...getRandomQuestions(2, 'roleSpecific'));
  set.push(...getRandomQuestions(1, 'cultureFit'));
  
  return set.slice(0, count);
}

/**
 * Search questions by tag or keyword
 */
function searchQuestions(keyword) {
  const allQuestions = Object.values(hrQuestions).flat();
  const lowerKeyword = keyword.toLowerCase();
  
  return allQuestions.filter(q => 
    q.question.toLowerCase().includes(lowerKeyword) ||
    q.tags.some(tag => tag.toLowerCase().includes(lowerKeyword))
  );
}

/**
 * Get all available categories
 */
function getCategories() {
  return questionCategories;
}

module.exports = {
  hrQuestions,
  questionCategories,
  getQuestions,
  getRandomQuestions,
  getInterviewSet,
  searchQuestions,
  getCategories
};
