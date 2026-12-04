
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
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

const MAX_IMAGE_CHARS = 12 * 1024 * 1024;
const TIME_ZONE = 'Asia/Kolkata';

// --------------------------------------------------
// 1. BASIC MIDDLEWARE
// --------------------------------------------------

const allowedOrigins = [
  'https://anivision.pages.dev',
  'https://ani-vision.onrender.com',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'http://localhost:3000',
  'http://127.0.0.1:3000'
];

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests without an Origin header, such as local tools.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error('CORS: Origin not allowed'));
    }
  })
);

app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

app.use(express.static(FRONTEND));

// --------------------------------------------------
// 2. ANIVISION PROJECT KNOWLEDGE
// --------------------------------------------------

const PROJECT_INFO = {
  name: 'ANIVISION',
  tagline: 'SEE · SPEAK · UNDERSTAND',

  developer: 'Aniket Singh',

  team: ['Aniket Singh', 'Gaurav', 'Ashwini'],

  school: 'Gyan Bharati School, Naveen Nagar, Nawada, Bihar, India',

  description:
    'ANIVISION is an AI-powered voice and vision assistant developed as a school science exhibition project. It helps users interact with artificial intelligence through text, voice, images and a camera.',

  purpose: [
    'To make AI easier and more interactive for people.',
    'To demonstrate how artificial intelligence can understand text, voice and images.',
    'To combine frontend development, backend development and an AI API in one project.'
  ],

  features: [
    'Text-based AI chat',
    'Voice-based interaction',
    'Image upload and image understanding',
    'Camera capture and image analysis',
    'AI-generated answers',
    'A custom knowledge system',
    'Responsive user interface'
  ],

  technologies: [
    'HTML',
    'CSS',
    'JavaScript',
    'Node.js',
    'Express.js',
    'Gemini API'
  ],

  working:
    'The frontend is developed using HTML, CSS and JavaScript. When a user sends a message, the frontend sends the input to the backend through an API request. The backend processes the request and communicates with the AI API. The AI generates a response, which the backend sends back to the frontend. JavaScript then displays the response to the user. For image analysis, the image is sent to the backend and processed through the AI vision API.',

  frontend:
    'The frontend is the user-facing part of ANIVISION. It displays the chat interface, accepts text and voice input, allows image uploads and camera interaction, and displays AI responses.',

  backend:
    'The backend is built with Node.js and Express.js. It handles API requests, processes user input, manages project knowledge and communicates securely with the AI API.',

  api:
    'An API acts as a communication bridge between the frontend, backend and AI service. The API key is kept on the backend rather than exposed in frontend JavaScript.',

  vision:
    'The vision feature allows users to upload an image or capture one using a camera. The backend sends the image and the user question to the AI vision model, which analyzes the image and returns a description or answer.',

  voice:
    'The voice feature allows users to interact with ANIVISION through speech. Browser speech recognition can convert spoken input into text, and speech synthesis or audio playback can be used to speak responses.'
};

// --------------------------------------------------
// 3. TEACHER KNOWLEDGE
// --------------------------------------------------

const TEACHERS = {
  yogendra: {
    name: 'Yogendra Sir',
    aliases: ['yogendra', 'yogendra sir', 'योगेंद्र सर'],
    role: 'Science Teacher',
    description:
      'Yogendra Sir is a very good and experienced Science teacher at Gyan Bharati School. He is known for his knowledge of Science and his experience in teaching.'
  },

  rajiv: {
    name: 'Rajiv Kumar Sir',
    aliases: [
      'rajiv',
      'rajiv kumar',
      'rajiv sir',
      'rajiv kumar sir',
      'राजीव सर'
    ],
    role: 'Vice Principal and Science Teacher',
    description:
      'Rajiv Kumar Sir is the Vice Principal of Gyan Bharati School. He is also a good Science teacher and teaches the three major branches of Science: Physics, Chemistry and Biology.'
  },

  umesh: {
    name: 'Umesh Sir',
    aliases: ['umesh', 'umesh sir', 'उमेश सर'],
    role: 'Physics Teacher',
    description:
      'Umesh Sir teaches Physics at Gyan Bharati School.'
  },

  manoj: {
    name: 'Manoj Sir',
    aliases: ['manoj', 'manoj sir', 'मनोज सर'],
    role: 'Science Teacher',
    description:
      'Manoj Sir is a Science teacher at Gyan Bharati School.'
  },

  ravi: {
    name: 'Ravi Shankar Sir',
    aliases: [
      'ravi',
      'ravi shankar',
      'ravi sir',
      'ravi shankar sir',
      'रवि शंकर सर'
    ],
    role: 'Principal and Social Science Teacher',
    description:
      'Ravi Shankar Sir is the Principal of Gyan Bharati School. He previously served as Vice Principal and is also a very good Social Science teacher.'
  },

  rakesh: {
    name: 'Rakesh Sir',
    aliases: ['rakesh', 'rakesh sir', 'राकेश सर'],
    role: 'Management',
    description:
      'Rakesh Sir is associated with the management of Gyan Bharati School.'
  }
};

// --------------------------------------------------
// 4. TEAM KNOWLEDGE
// --------------------------------------------------

const TEAM_INFO = {
  groupName: 'ANIKET GROUP',

  members: [
    {
      name: 'Aniket Singh',
      role: 'Founder and Developer'
    },
    {
      name: 'Gaurav',
      role: 'Team Member'
    },
    {
      name: 'Ashwini',
      role: 'Team Member'
    }
  ]
};

// --------------------------------------------------
// 5. CURRENT DATE AND TIME - INDIA
// --------------------------------------------------

function getIndiaDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);

  const values = {};

  for (const part of parts) {
    if (part.type !== 'literal') {
      values[part.type] = part.value;
    }
  }

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day)
  };
}

function getDateWithOffset(offsetDays = 0) {
  const today = getIndiaDateParts();

  // Use UTC calendar arithmetic to avoid server timezone differences.
  const date = new Date(
    Date.UTC(today.year, today.month - 1, today.day + offsetDays)
  );

  return date;
}

function formatIndiaDate(date, language = 'en') {
  return new Intl.DateTimeFormat(
    language === 'hi' ? 'hi-IN' : 'en-IN',
    {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC'
    }
  ).format(date);
}

function getCurrentIndiaDateTime() {
  const now = new Date();

  const date = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: TIME_ZONE
  }).format(now);

  const time = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
    timeZone: TIME_ZONE
  }).format(now);

  const year = new Intl.DateTimeFormat('en-IN', {
    year: 'numeric',
    timeZone: TIME_ZONE
  }).format(now);

  return { date, time, year };
}

function getDateTimeAnswer(message) {
  const q = String(message || '').toLowerCase().trim();

  const isHindi = /[\u0900-\u097F]/.test(q);
  const today = getCurrentIndiaDateTime();

  const asksTime =
    /\b(time|clock)\b/.test(q) ||
    /अभी कितना बजा|अभी का समय|वर्तमान समय|समय क्या है/.test(q);

  const asksTomorrow =
    /\btomorrow\b/.test(q) ||
    /कल की तारीख|आने वाला कल|कल कौन सा दिन/.test(q);

  const asksYesterday =
    /\byesterday\b/.test(q) ||
    /बीते कल|कल की बीती तारीख/.test(q);

  const asksDate =
    /\b(date|today|day|weekday)\b/.test(q) ||
    /आज की तारीख|आज कौन सा दिन|आज क्या तारीख|वर्तमान तारीख/.test(q);

  const asksYear =
    /\b(current year|which year|what year|this year)\b/.test(q) ||
    /वर्तमान वर्ष|अभी कौन सा साल|अभी कौन सा वर्ष/.test(q);

  if (asksTime) {
    if (isHindi) {
      return `भारत में अभी समय ${today.time} है। आज ${today.date} है।`;
    }

    return `The current time in India is ${today.time}. Today is ${today.date}.`;
  }

  if (asksTomorrow) {
    const tomorrow = formatIndiaDate(getDateWithOffset(1), isHindi ? 'hi' : 'en');

    return isHindi
      ? `आने वाला कल ${tomorrow} है।`
      : `Tomorrow is ${tomorrow}.`;
  }

  if (asksYesterday) {
    const yesterday = formatIndiaDate(getDateWithOffset(-1), isHindi ? 'hi' : 'en');

    return isHindi
      ? `बीता हुआ कल ${yesterday} था।`
      : `Yesterday was ${yesterday}.`;
  }

  if (asksYear) {
    return isHindi
      ? `अभी वर्ष ${today.year} चल रहा है।`
      : `The current year is ${today.year}.`;
  }

  if (asksDate) {
    return isHindi
      ? `आज ${today.date} है।`
      : `Today is ${today.date}.`;
  }

  return null;
}

// --------------------------------------------------
// 6. KNOWLEDGE CONTEXT FOR AI
// --------------------------------------------------

function getKnowledgeContext() {
  return `
ANIVISION PROJECT INFORMATION:
${JSON.stringify(PROJECT_INFO, null, 2)}

SCHOOL TEACHER INFORMATION:
${JSON.stringify(TEACHERS, null, 2)}

TEAM INFORMATION:
${JSON.stringify(TEAM_INFO, null, 2)}

IMPORTANT RULES:
1. Answer naturally, like a helpful AI assistant.
2. Use the information above when questions are about ANIVISION, its team, school or teachers.
3. Do not simply copy the entire information block into the answer.
4. Explain things in your own natural words.
5. Never invent teacher qualifications, degrees, awards or years of experience.
6. Do not change the names or roles provided above.
7. The current date and time must be answered by the server, not guessed by the AI.
8. If information is not available, clearly say that you do not have that information.
9. Reply in the same language as the user's question when possible.
10. Keep normal answers clear and easy to understand.
`;
}

// --------------------------------------------------
// 7. GEMINI API HELPER
// --------------------------------------------------

function getGeminiEndpoint() {
  const endpoint = new URL(GEMINI_API_URL);

  if (GEMINI_API_KEY && !endpoint.searchParams.has('key')) {
    endpoint.searchParams.set('key', GEMINI_API_KEY);
  }

  return endpoint.toString();
}

async function callGemini(contents, options = {}) {
  if (!GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is missing in the environment variables.');
  }

  const endpoint = getGeminiEndpoint();

  const requestBody = {
    systemInstruction: {
      parts: [
        {
          text: `
You are ANIVISION, an AI voice and vision assistant.

${getKnowledgeContext()}

Be friendly, informative and natural.
Do not claim to be a human.
Do not invent facts.
`
        }
      ]
    },

    contents,

    generationConfig: {
      temperature: 0.7,
      topP: 0.9,
      maxOutputTokens: 2048
    }
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal
    });

    const data = await response.json();

    if (!response.ok) {
      const message =
        data?.error?.message ||
        `Gemini API request failed with status ${response.status}`;

      throw new Error(message);
    }

    const answer = data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || '')
      .join('')
      .trim();

    if (!answer) {
      throw new Error('The AI returned an empty response.');
    }

    return answer;
  } finally {
    clearTimeout(timeout);
  }
}

// --------------------------------------------------
// 8. CHAT HISTORY HELPER
// --------------------------------------------------

function prepareHistory(history) {
  if (!Array.isArray(history)) {
    return [];
  }

  return history
    .slice(-12)
    .map((item) => {
      const text =
        typeof item === 'string'
          ? item
          : item?.text || item?.message || item?.content || '';

      const role =
        item?.role === 'model' || item?.role === 'assistant'
          ? 'model'
          : 'user';

      return {
        role,
        parts: [{ text: String(text).slice(0, 10000) }]
      };
    })
    .filter((item) => item.parts[0].text.trim().length > 0);
}

// --------------------------------------------------
// 9. CHAT API
// --------------------------------------------------

app.post('/api/chat', async (req, res) => {
  try {
    const message = String(
      req.body?.message ||
      req.body?.prompt ||
      req.body?.text ||
      ''
    ).trim();

    const history = prepareHistory(req.body?.history);

    if (!message) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a message.'
      });
    }

    // Exact current date/time is generated locally.
    const dateTimeAnswer = getDateTimeAnswer(message);

    if (dateTimeAnswer) {
      return res.json({
        success: true,
        text: dateTimeAnswer,
        answer: dateTimeAnswer,
        source: 'server-time'
      });
    }

    const contents = [
      ...history,
      {
        role: 'user',
        parts: [{ text: message }]
      }
    ];

    const answer = await callGemini(contents);

    return res.json({
      success: true,
      text: answer,
      answer,
      source: 'gemini'
    });
  } catch (error) {
    console.error('CHAT ERROR:', error.message);

    return res.status(500).json({
      success: false,
      error: 'Unable to generate a response right now.',
      details:
        process.env.NODE_ENV === 'development'
          ? error.message
          : undefined
    });
  }
});

// --------------------------------------------------
// 10. IMAGE VISION API
// --------------------------------------------------

function extractImageData(imageValue) {
  if (!imageValue || typeof imageValue !== 'string') {
    throw new Error('Image data is missing.');
  }

  let mimeType = 'image/jpeg';
  let base64Data = imageValue;

  const dataUrlMatch = imageValue.match(
    /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/
  );

  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1];
    base64Data = dataUrlMatch[2];
  }

  base64Data = base64Data.replace(/\s/g, '');

  if (!base64Data) {
    throw new Error('Image data is empty.');
  }

  if (base64Data.length > MAX_IMAGE_CHARS) {
    throw new Error('Image is too large. Please upload a smaller image.');
  }

  return {
    mimeType,
    base64Data
  };
}

app.post('/api/vision', async (req, res) => {
  try {
    const imageValue =
      req.body?.image ||
      req.body?.imageData ||
      req.body?.base64 ||
      '';

    const question = String(
      req.body?.question ||
      req.body?.prompt ||
      req.body?.message ||
      'Describe this image in detail.'
    ).trim();

    if (!imageValue) {
      return res.status(400).json({
        success: false,
        error: 'Please provide an image.'
      });
    }

    const { mimeType, base64Data } = extractImageData(imageValue);

    const contents = [
      {
        role: 'user',
        parts: [
          {
            text: `
You are ANIVISION, an AI vision assistant.

Analyze the provided image carefully.

User's question:
${question}

Instructions:
- Describe only what is reasonably visible.
- Answer the user's question directly.
- Do not invent details that cannot be seen.
- If the image is unclear, mention that.
- Use simple and natural language.
`
          },
          {
            inlineData: {
              mimeType,
              data: base64Data
            }
          }
        ]
      }
    ];

    const answer = await callGemini(contents);

    return res.json({
      success: true,
      text: answer,
      answer,
      source: 'gemini-vision'
    });
  } catch (error) {
    console.error('VISION ERROR:', error.message);

    return res.status(500).json({
      success: false,
      error: 'Unable to analyze this image right now.',
      details:
        process.env.NODE_ENV === 'development'
          ? error.message
          : undefined
    });
  }
});

// --------------------------------------------------
// 11. TEACHER INFORMATION API
// --------------------------------------------------

app.get('/api/teachers', (req, res) => {
  return res.json({
    success: true,
    teachers: Object.values(TEACHERS).map((teacher) => ({
      name: teacher.name,
      role: teacher.role,
      description: teacher.description
    }))
  });
});

// --------------------------------------------------
// 12. PROJECT INFORMATION API
// --------------------------------------------------

app.get('/api/project', (req, res) => {
  return res.json({
    success: true,
    project: PROJECT_INFO,
    team: TEAM_INFO
  });
});

// --------------------------------------------------
// 13. CURRENT DATE/TIME API
// --------------------------------------------------

app.get('/api/time', (req, res) => {
  const current = getCurrentIndiaDateTime();

  return res.json({
    success: true,
    timezone: TIME_ZONE,
    date: current.date,
    time: current.time,
    year: current.year
  });
});

// --------------------------------------------------
// 14. HEALTH CHECK
// --------------------------------------------------

app.get('/api/health', (req, res) => {
  return res.json({
    success: true,
    message: 'ANIVISION SERVER IS RUNNING',
    project: 'ANIVISION',
    status: 'online',
    geminiConfigured: Boolean(GEMINI_API_KEY),
    knowledgeSystem: 'ACTIVE',
    timezone: TIME_ZONE,
    currentDateTime: getCurrentIndiaDateTime()
  });
});

// --------------------------------------------------
// 15. CONFIGURATION CHECK
// --------------------------------------------------

app.get('/api/config', (req, res) => {
  return res.json({
    success: true,
    project: 'ANIVISION',
    features: {
      chat: true,
      vision: true,
      teacherKnowledge: true,
      projectKnowledge: true,
      currentDateTime: true
    }
  });
});

// --------------------------------------------------
// 16. ROOT ROUTE
// --------------------------------------------------

app.get('/', (req, res) => {
  const indexPath = path.join(FRONTEND, 'index.html');

  return res.sendFile(indexPath, (error) => {
    if (error) {
      res.status(200).send('ANIVISION backend is running.');
    }
  });
});

// --------------------------------------------------
// 17. 404 HANDLER
// --------------------------------------------------

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'API route not found.',
    path: req.originalUrl
  });
});

// --------------------------------------------------
// 18. ERROR HANDLER
// --------------------------------------------------

app.use((error, req, res, next) => {
  console.error('SERVER ERROR:', error.message);

  if (res.headersSent) {
    return next(error);
  }

  res.status(500).json({
    success: false,
    error: 'Internal server error.'
  });
});

// --------------------------------------------------
// 19. START SERVER
// --------------------------------------------------

app.listen(PORT, () => {
  console.log('');
  console.log('======================================');
  console.log('       ANIVISION SERVER STARTED');
  console.log('======================================');
  console.log(`PORT: ${PORT}`);
  console.log(`GEMINI CONFIGURED: ${GEMINI_API_KEY ? 'YES' : 'NO'}`);
  console.log('CUSTOM KNOWLEDGE SYSTEM: ACTIVE');
  console.log('TEACHER KNOWLEDGE: ACTIVE');
  console.log('PROJECT KNOWLEDGE: ACTIVE');
  console.log(`TIMEZONE: ${TIME_ZONE}`);
  console.log('CURRENT INDIA TIME:', getCurrentIndiaDateTime());
  console.log('======================================');
  console.log('');
});
