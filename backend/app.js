
'use strict';

require('dotenv').config();

const express = require('express');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = Number(process.env.PORT || 5000);

const FRONTEND = path.join(__dirname, '..', 'frontend');

const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const GEMINI_API_URL =
  process.env.GEMINI_API_URL ||
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

const REQUEST_TIMEOUT = Number(process.env.REQUEST_TIMEOUT || 30000);
const MAX_IMAGE_CHARS = 9 * 1024 * 1024;

// ==========================================
// 1. MIDDLEWARE
// ==========================================

app.use(cors({
  origin: [
    'https://anivision.pages.dev',
    'http://localhost:5500',
    'http://127.0.0.1:5500'
  ],
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type']
}));

app.use(express.json({ limit: '10mb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ==========================================
// 2. PROJECT KNOWLEDGE BASE
// ==========================================

const PROJECT_INFO = {
  name: 'ANIVISION',
  tagline: 'SEE · SPEAK · UNDERSTAND',

  description:
    'ANIVISION is an AI-powered voice and vision assistant. It can understand text, respond to questions, and analyze images using artificial intelligence.',

  purpose:
    'The purpose of ANIVISION is to make AI interaction easier through voice, text, and image understanding.',

  features: [
    'AI Chat Assistant',
    'Image Understanding',
    'Voice Interaction',
    'Speech Recognition',
    'Text-to-Speech',
    'Camera Support',
    'Gemini AI Integration'
  ],

  technology: [
    'HTML',
    'CSS',
    'JavaScript',
    'Node.js',
    'Express.js',
    'Google Gemini API'
  ],

  team:
    'ANIVISION is developed by a team consisting of Aniket Singh, Gaurav, and Ashwini.',

  members:
    'The team members are Aniket Singh, Gaurav, and Ashwini.',

  founder:
    'Aniket Singh is the developer of ANIVISION.',

  biography:
    'Aniket Singh is a student developer who created ANIVISION as an AI voice and vision assistant project.'
};

// ==========================================
// 3. TEAM INFORMATION
// ==========================================

const TEAM_INFO = {
  aniket: {
    name: 'Aniket Singh',
    aliases: ['aniket', 'aniket singh', 'अनिकेत', 'अनिकेत सिंह'],
    description:
      'Aniket Singh is the developer of ANIVISION. He works on the project development, frontend, backend, and AI integration.'
  },

  gaurav: {
    name: 'Gaurav',
    aliases: ['gaurav', 'गौरव'],
    description:
      'Gaurav is a member of the ANIVISION project team.'
  },

  ashwini: {
    name: 'Ashwini',
    aliases: ['ashwini', 'अश्विनी', 'अश्विनी'],
    description:
      'Ashwini is a member of the ANIVISION project team.'
  }
};

// ==========================================
// 4. SCHOOL INFORMATION
// ==========================================

const SCHOOL_INFO = {
  name: 'YOUR SCHOOL NAME',
  location: 'YOUR SCHOOL LOCATION',
  description:
    'ANIVISION is presented as a school science exhibition project.'
};

// ==========================================
// 5. TEACHER INFORMATION
// ==========================================

const TEACHER_INFO = {
  rajiv: {
    name: 'Rajiv Kumar Sir',
    role: 'Vice Principal',
    subject: 'Chemistry',
    aliases: [
      'rajiv',
      'rajiv sir',
      'rajiv kumar',
      'vice principal',
      'रजीव सर',
      'राजीव सर',
      'उप प्रधानाचार्य'
    ],
    description:
      'Rajiv Kumar Sir is the Vice Principal and Science teacher.'
  },

  umesh: {
    name: 'Umesh Sir',
    role: 'Science Teacher',
    subject: 'Science',
    aliases: [
      'umesh',
      'umesh sir',
      'science teacher',
      'उमेश सर',
      'विज्ञान'
    ],
    description:
      'Umesh Sir teaches Science.'
  },

  manoj: {
    name: 'Manoj Sir',
    role: 'Science Teacher',
    subject: 'Science',
    aliases: [
      'manoj',
      'manoj sir',
      'science teacher',
      'मनोज सर'
    ],
    description:
      'Manoj Sir is a Science teacher.'
  },

  ravi: {
    name: 'Ravi Shankar Sir',
    role: 'Principal',
    subject: 'Social Science',
    aliases: [
      'ravi',
      'ravi sir',
      'ravi shankar',
      'principal',
      'रवि सर',
      'प्रधानाचार्य'
    ],
    description:
      'Ravi Shankar Sir is the Principal and Social Science teacher.'
  },

  rakesh: {
    name: 'Rakesh Sir',
    role: 'Management',
    subject: 'Management',
    aliases: [
      'rakesh',
      'rakesh sir',
      'राकेश सर'
    ],
    description:
      'Rakesh Sir is associated with school management.'
  }
};

// ==========================================
// 6. CUSTOM KEYWORD RULES
// ==========================================

const CUSTOM_KEYWORD_RULES = [
  {
    keywords: ['who are you', 'what are you', 'तुम कौन हो'],
    answer:
      'I am ANIVISION, an AI-powered voice and vision assistant.'
  },
  {
    keywords: ['what is anivision', 'about anivision', 'anivision kya hai'],
    answer: PROJECT_INFO.description
  },
  {
    keywords: ['your features', 'features of anivision', 'anivision features'],
    answer:
      'ANIVISION features include: ' + PROJECT_INFO.features.join(', ') + '.'
  },
  {
    keywords: ['your technology', 'technologies used', 'tech stack'],
    answer:
      'ANIVISION uses: ' + PROJECT_INFO.technology.join(', ') + '.'
  },
  {
    keywords: ['your purpose', 'purpose of anivision'],
    answer: PROJECT_INFO.purpose
  }
];

// ==========================================
// 7. TEXT NORMALIZATION
// ==========================================

function normalizeQuestion(value = '') {
  return String(value)
    .toLowerCase()
    .replace(/[?!.,।]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasAny(text, patterns) {
  return patterns.some(pattern => pattern.test(text));
}

function containsAlias(question, aliases = []) {
  return aliases.some(alias => {
    const normalizedAlias = normalizeQuestion(alias);

    if (!normalizedAlias) return false;

    return question.includes(normalizedAlias);
  });
}

// ==========================================
// 8. CUSTOM KEYWORD ANSWER
// ==========================================

function getCustomKeywordAnswer(message) {
  const question = normalizeQuestion(message);

  for (const rule of CUSTOM_KEYWORD_RULES) {
    if (rule.keywords.some(keyword =>
      question.includes(normalizeQuestion(keyword))
    )) {
      return rule.answer;
    }
  }

  return null;
}

// ==========================================
// 9. TEAM ANSWER SYSTEM
// ==========================================

function getTeamAnswer(message) {
  const q = normalizeQuestion(message);

  const groupQuestion = hasAny(q, [
    /team/,
    /team members/,
    /all members/,
    /members of anivision/,
    /who developed/,
    /who made anivision/,
    /project group/,
    /टीम/,
    /टीम के सदस्य/,
    /सभी सदस्य/,
    /किसने बनाया/
  ]);

  if (groupQuestion) {
    return PROJECT_INFO.team;
  }

  const otherMembersQuestion = hasAny(q, [
    /other members/,
    /remaining members/,
    /besides aniket/,
    /except aniket/,
    /बाकी सदस्य/,
    /अन्य सदस्य/
  ]);

  if (otherMembersQuestion) {
    return PROJECT_INFO.members;
  }

  for (const [key, member] of Object.entries(TEAM_INFO)) {
    if (containsAlias(q, member.aliases)) {
      return member.description;
    }
  }

  return null;
}

// ==========================================
// 10. TEACHER ANSWER SYSTEM
// ==========================================

function getTeacherAnswer(message) {
  const q = normalizeQuestion(message);

  const teachers = Object.values(TEACHER_INFO);

  const allTeachersQuestion = hasAny(q, [
    /all teachers/,
    /list of teachers/,
    /teacher list/,
    /teachers names/,
    /names of teachers/,
    /all teacher/,
    /सभी शिक्षक/,
    /सभी टीचर/,
    /शिक्षकों के नाम/,
    /टीचर के नाम/
  ]);

  if (allTeachersQuestion) {
    return teachers.map(teacher => teacher.description).join('\n');
  }

  const bothPrincipalsQuestion = hasAny(q, [
    /principal and vice principal/,
    /vice principal and principal/,
    /both principals/,
    /दोनों प्रिंसिपल/,
    /प्रधानाचार्य और उप प्रधानाचार्य/
  ]);

  if (bothPrincipalsQuestion) {
    return [
      TEACHER_INFO.ravi.description,
      TEACHER_INFO.rajiv.description
    ].join('\n');
  }

  for (const teacher of teachers) {
    if (containsAlias(q, teacher.aliases)) {
      return teacher.description;
    }
  }

  const subjectPatterns = [
    {
      patterns: [/chemistry/, /केमिस्ट्री/, /रसायन विज्ञान/],
      answer: TEACHER_INFO.rajiv.description
    },
    {
      patterns: [/physics/, /फिजिक्स/, /भौतिक विज्ञान/],
      answer: TEACHER_INFO.umesh.description
    },
    {
      patterns: [/social science/, /सामाजिक विज्ञान/],
      answer: TEACHER_INFO.ravi.description
    },
    {
      patterns: [/science teacher/, /विज्ञान शिक्षक/],
      answer: TEACHER_INFO.manoj.description
    }
  ];

  for (const item of subjectPatterns) {
    if (hasAny(q, item.patterns)) {
      return item.answer;
    }
  }

  return null;
}

// ==========================================
// 11. PROJECT ANSWER SYSTEM
// ==========================================

function getProjectAnswer(message) {
  const q = normalizeQuestion(message);

  const teamAnswer = getTeamAnswer(q);

  if (teamAnswer) {
    return teamAnswer;
  }

  const teacherAnswer = getTeacherAnswer(q);

  if (teacherAnswer) {
    return teacherAnswer;
  }

  if (hasAny(q, [
    /who is aniket/,
    /about aniket/,
    /founder/,
    /developer/,
    /अनिकेत कौन/,
    /डेवलपर कौन/
  ])) {
    return PROJECT_INFO.biography;
  }

  if (hasAny(q, [
    /school/,
    /school name/,
    /which school/,
    /स्कूल/,
    /विद्यालय/
  ])) {
    return `${SCHOOL_INFO.name}, ${SCHOOL_INFO.location}. ${SCHOOL_INFO.description}`;
  }

  if (hasAny(q, [
    /project purpose/,
    /why anivision/,
    /aim of anivision/,
    /परियोजना का उद्देश्य/
  ])) {
    return PROJECT_INFO.purpose;
  }

  if (hasAny(q, [
    /features/,
    /what can you do/,
    /capabilities/
  ])) {
    return 'ANIVISION features: ' + PROJECT_INFO.features.join(', ');
  }

  if (hasAny(q, [
    /technology/,
    /tech stack/,
    /which language/,
    /built using/
  ])) {
    return 'Technologies used: ' + PROJECT_INFO.technology.join(', ');
  }

  return null;
}

// ==========================================
// 12. GEMINI API
// ==========================================

function cleanAssistantText(text = '') {
  return String(text)
    .replace(/\*\*/g, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function callGemini(message, history = []) {
  if (!GEMINI_API_KEY) {
    throw new Error('Gemini API key is missing.');
  }

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT
  );

  try {
    const contents = [];

    for (const item of history.slice(-10)) {
      if (!item || !item.text) continue;

      contents.push({
        role: item.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(item.text) }]
      });
    }

    contents.push({
      role: 'user',
      parts: [{ text: String(message) }]
    });

    const response = await fetch(
      `${GEMINI_API_URL}?key=${encodeURIComponent(GEMINI_API_KEY)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text:
                'You are ANIVISION, a helpful AI voice and vision assistant. ' +
                'Answer clearly and naturally. Use the same language as the user. ' +
                'Do not invent personal information about ANIVISION, its school, ' +
                'team members, or teachers. If you do not know a specific fact, ' +
                'say that you do not have that information.'
            }]
          },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1024
          }
        }),
        signal: controller.signal
      }
    );

    const data = await response.json();

    if (!response.ok) {
      const errorMessage =
        data?.error?.message || 'Gemini API request failed.';

      throw new Error(errorMessage);
    }

    const answer =
      data?.candidates?.[0]?.content?.parts
        ?.map(part => part.text || '')
        .join('')
        .trim();

    if (!answer) {
      throw new Error('Gemini returned an empty response.');
    }

    return cleanAssistantText(answer);

  } finally {
    clearTimeout(timeout);
  }
}

// ==========================================
// 13. CHAT API
// ==========================================

app.post('/api/chat', async (req, res) => {
  try {
    const { message, history = [] } = req.body || {};

    if (!message || typeof message !== 'string') {
      return res.status(400).json({
        success: false,
        text: 'Please enter a valid message.',
        source: 'error'
      });
    }

    const cleanMessage = message.trim();

    if (!cleanMessage) {
      return res.status(400).json({
        success: false,
        text: 'Message cannot be empty.',
        source: 'error'
      });
    }

    // STEP 1: Custom keyword knowledge
    const customAnswer = getCustomKeywordAnswer(cleanMessage);

    if (customAnswer) {
      return res.json({
        success: true,
        text: customAnswer,
        source: 'knowledge'
      });
    }

    // STEP 2: Project knowledge base
    const projectAnswer = getProjectAnswer(cleanMessage);

    if (projectAnswer) {
      return res.json({
        success: true,
        text: projectAnswer,
        source: 'knowledge'
      });
    }

    // STEP 3: Gemini fallback
    const geminiAnswer = await callGemini(
      cleanMessage,
      Array.isArray(history) ? history : []
    );

    return res.json({
      success: true,
      text: geminiAnswer,
      source: 'gemini'
    });

  } catch (error) {
    console.error('CHAT ERROR:', error.message);

    return res.status(500).json({
      success: false,
      text: 'Sorry, I could not process your request right now.',
      source: 'error'
    });
  }
});

// ==========================================
// 14. VISION API
// ==========================================

app.post('/api/vision', async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({
        success: false,
        text: 'Gemini API key is missing.'
      });
    }

    const { image, prompt = 'Describe this image.' } = req.body || {};

    if (!image || typeof image !== 'string') {
      return res.status(400).json({
        success: false,
        text: 'Please provide an image.'
      });
    }

    let mimeType = 'image/jpeg';
    let base64Image = image;

    const match = image.match(
      /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/
    );

    if (match) {
      mimeType = match[1];
      base64Image = match[2];
    }

    if (base64Image.length > MAX_IMAGE_CHARS) {
      return res.status(413).json({
        success: false,
        text: 'Image is too large.'
      });
    }

    const response = await fetch(
      `${GEMINI_API_URL}?key=${encodeURIComponent(GEMINI_API_KEY)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text:
                'You are ANIVISION Vision Assistant. ' +
                'Analyze the provided image and answer clearly. ' +
                'Do not claim to identify a person from an image.'
            }]
          },
          contents: [{
            role: 'user',
            parts: [
              { text: String(prompt) },
              {
                inlineData: {
                  mimeType,
                  data: base64Image
                }
              }
            ]
          }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1024
          }
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data?.error?.message || 'Vision API request failed.'
      );
    }

    const answer =
      data?.candidates?.[0]?.content?.parts
        ?.map(part => part.text || '')
        .join('')
        .trim();

    if (!answer) {
      throw new Error('No vision response received.');
    }

    return res.json({
      success: true,
      text: cleanAssistantText(answer),
      source: 'gemini'
    });

  } catch (error) {
    console.error('VISION ERROR:', error.message);

    return res.status(500).json({
      success: false,
      text: 'Unable to analyze the image right now.',
      source: 'error'
    });
  }
});

// ==========================================
// 15. HEALTH CHECK
// ==========================================

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'online',
    name: 'ANIVISION',
    geminiConfigured: Boolean(GEMINI_API_KEY),
    knowledgeBase: 'active',
    timestamp: new Date().toISOString()
  });
});

// ==========================================
// 16. CONFIGURATION CHECK
// ==========================================

app.get('/api/config', (req, res) => {
  res.json({
    success: true,
    geminiConfigured: Boolean(GEMINI_API_KEY),
    project: 'ANIVISION'
  });
});

// ==========================================
// 17. FRONTEND
// ==========================================

app.use(express.static(FRONTEND));

app.get('/', (req, res) => {
  res.sendFile(path.join(FRONTEND, 'index.html'));
});

// ==========================================
// 18. ERROR HANDLER
// ==========================================

app.use((err, req, res, next) => {
  console.error('SERVER ERROR:', err.message);

  if (res.headersSent) {
    return next(err);
  }

  res.status(500).json({
    success: false,
    text: 'Internal server error.',
    source: 'error'
  });
});

// ==========================================
// 19. START SERVER
// ==========================================

app.listen(PORT, () => {
  console.log('================================');
  console.log('ANIVISION SERVER STARTED');
  console.log(`PORT: ${PORT}`);
  console.log(`GEMINI: ${GEMINI_API_KEY ? 'CONFIGURED' : 'MISSING'}`);
  console.log('KNOWLEDGE BASE: ACTIVE');
  console.log('GEMINI FALLBACK: ACTIVE');
  console.log('================================');
});
