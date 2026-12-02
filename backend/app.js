
'use strict';

require('dotenv').config();

const express = require('express');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT || 5000);

const FRONTEND = path.join(__dirname, '..', 'frontend');
const MAX_IMAGE_CHARS = 9 * 1024 * 1024;

const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const GEMINI_API_URL = (process.env.GEMINI_API_URL || '').trim();

const REQUEST_TIMEOUT_MS = Math.max(
  10000,
  Number(process.env.AI_TIMEOUT_MS || 60000)
);

app.disable('x-powered-by');

// ==========================================
// 1. CORS CONFIGURATION
// ==========================================

const allowedOrigins = [
  'https://anivision.pages.dev'
];

app.use((req, res, next) => {
  const origin = req.headers.origin;

  if (allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');

    res.setHeader(
      'Access-Control-Allow-Methods',
      'GET, POST, OPTIONS'
    );

    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization'
    );
  }

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  next();
});

// ==========================================
// 2. SECURITY HEADERS
// ==========================================

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Referrer-Policy',
    'strict-origin-when-cross-origin'
  );
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');

  next();
});

app.use(express.json({ limit: '10mb' }));

// ==========================================
// 3. GEMINI CONFIGURATION
// ==========================================

function configured() {
  return Boolean(GEMINI_API_KEY && GEMINI_API_URL);
}

function geminiEndpoint() {
  if (!configured()) {
    throw Object.assign(
      new Error('Gemini API key or URL is missing in backend/.env'),
      { status: 503 }
    );
  }

  let endpoint;

  try {
    endpoint = new URL(GEMINI_API_URL);
  } catch {
    throw Object.assign(
      new Error('Invalid GEMINI_API_URL'),
      { status: 500 }
    );
  }

  if (endpoint.protocol !== 'https:') {
    throw Object.assign(
      new Error('Gemini API must use HTTPS'),
      { status: 500 }
    );
  }

  endpoint.searchParams.set('key', GEMINI_API_KEY);

  return endpoint;
}

// ==========================================
// 4. TEXT CLEANING SYSTEM
// ==========================================

function cleanAssistantText(value) {
  if (typeof value !== 'string') return '';

  return value
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/^\s*>\s*/gm, '')
    .replace(/^\s*[-+*]\s+/gm, '')
    .replace(/^\s*\d+[.)]\s+/gm, '')
    .replace(/[*_`~]/g, '')
    .replace(/[^\p{L}\p{N}\s.,?!।]/gu, ' ')
    .replace(/[.,?!।]{2,}/g, '.')
    .replace(/\s+/g, ' ')
    .trim();
}

// ==========================================
// 5. ANIVISION PROJECT INFORMATION
// ==========================================

const PROJECT_INFO = {

  founder:
    'Aniket Singh is the founder, maker and developer of ANIVISION. He developed this project with his team as a school science exhibition project.',

  biography:
    'Aniket Singh is the founder and developer of ANIVISION. He is associated with Gyan Bharati School, Naveen Nagar, Nawada, Bihar. He developed ANIVISION with his team members Gaurav and Ashwini. The project reflects his interest in artificial intelligence, software development, computer vision and interactive technology.',

  team:
    'The ANIKET GROUP consists of three members: Aniket Singh, Gaurav and Ashwini. They worked together on the ANIVISION science exhibition project.',

  members:
    'The two other members of the Aniket Group are Gaurav and Ashwini. Aniket Singh is the founder and developer of ANIVISION.',

  purpose:
    'ANIVISION was developed by Aniket Singh and his team members Gaurav and Ashwini as a science exhibition project associated with Gyan Bharati School, Naveen Nagar, Nawada, Bihar. Its purpose is to demonstrate how artificial intelligence can be used in everyday life through an interactive personal assistant. It brings AI-powered conversations, voice interaction and image understanding together in one application.',

  identity:
    'ANIVISION is a personal AI voice and vision assistant developed by Aniket Singh with his team members Gaurav and Ashwini. It is a science exhibition project that combines AI conversations, voice interaction and image analysis.',

  school:
    'ANIVISION was developed as a science exhibition project associated with Gyan Bharati School, Naveen Nagar, Nawada, Bihar.',

  features:
    'ANIVISION includes AI-powered conversations, voice input, speech output, image analysis and camera-based visual understanding. Its goal is to demonstrate how AI can understand questions and help users interact with visual information.'
};

const SCHOOL_INFO =
  'Gyan Bharati School is located in Naveen Nagar, Nawada, Bihar. It is a well-known school with many students and several branches in Naveen Nagar, Nawada.';

// ==========================================
// 6. TEAM MEMBER INFORMATION
// ==========================================

const TEAM_INFO = {

  aniket: {
    name: 'Aniket Singh',
    description:
      'Aniket Singh is the founder and developer of ANIVISION. He leads the project and works on its software development and AI integration.'
  },

  gaurav: {
    name: 'Gaurav',
    description:
      'Gaurav is a member of the Aniket Group and contributed to the team working on the ANIVISION science exhibition project.'
  },

  ashwini: {
    name: 'Ashwini',
    description:
      'Ashwini is a member of the Aniket Group and contributed to the team working on the ANIVISION science exhibition project.'
  }
};

// ==========================================
// 7. GYAN BHARTI SCHOOL STAFF KNOWLEDGE
// ==========================================

const TEACHER_INFO = {

  rajiv: {
    name: 'Rajiv Kumar Sir',

    aliases: [
      'rajiv kumar',
      'rajiv sir',
      'rajiv kumar sir',
      'राजीव कुमार',
      'राजीव सर',
      'राजीव कुमार सर'
    ],

    description:
      'Rajiv Kumar Sir is the Vice Principal of Gyan Bharati School. He is a highly respected and excellent science teacher. He teaches Chemistry to Aniket Singh and his classmates. He is known for his dedication to teaching and helping students understand scientific concepts.'
  },

  umesh: {
    name: 'Umesh Sir',

    aliases: [
      'umesh sir',
      'umesh',
      'उमेश सर',
      'उमेश'
    ],

    description:
      'Umesh Sir is one of the excellent science teachers at Gyan Bharati School. He teaches Physics to Aniket Singh and his classmates. He plays an important role in helping students understand physics and scientific concepts.'
  },

  manoj: {
    name: 'Manoj Sir',

    aliases: [
      'manoj sir',
      'manoj',
      'mr manoj',
      'manoj teacher',
      'science teacher manoj',
      'मनोज सर',
      'मनोज'
    ],

    description:
      'Manoj Sir is one of the dedicated science teachers at Gyan Bharati School. He is appreciated for his teaching and contribution to students academic learning.'
  },

  ravi: {
    name: 'Ravi Shankar Sir',

    aliases: [
      'ravi shankar',
      'ravi shankar sir',
      'ravi sir',
      'रवि शंकर',
      'रवि शंकर सर',
      'रवि सर'
    ],

    description:
      'Ravi Shankar Sir is the Principal of Gyan Bharati School. He is also an excellent Social Science teacher. He contributes to the academic development and overall management of the school.'
  },

  rakesh: {
    name: 'Rakesh Sir',

    aliases: [
      'rakesh sir',
      'rakesh',
      'mr rakesh',
      'rakesh teacher',
      'राकेश सर',
      'राकेश'
    ],

    description:
      'Rakesh Sir is associated with the management of Gyan Bharati School. He helps manage and oversee the overall functioning of the school and plays an important role in its administration.'
  }
};

// ==========================================
// 8. CUSTOM KEYWORD RESPONSE SYSTEM
// ==========================================

// Add your own keyword rules here. Each rule can have multiple keywords.
// Matching ignores letter case and common punctuation.
// Example: { keywords: ['school timing', 'school kab khulta hai'], response: '...' }

const CUSTOM_KEYWORD_RULES = [
  // Example rule (uncomment and edit):
  // {
  //   keywords: ['my keyword', 'another phrase'],
  //   response: 'This is the custom response.'
  // }
];

function getCustomKeywordAnswer(message) {
  const question = normalizeQuestion(message);

  for (const rule of CUSTOM_KEYWORD_RULES) {
    if (!rule || typeof rule.response !== 'string' || !rule.response.trim()) {
      continue;
    }

    const keywords = Array.isArray(rule.keywords)
      ? rule.keywords
      : [rule.keyword];

    const matched = keywords.some((item) => {
      if (typeof item !== 'string' || !item.trim()) return false;
      const keyword = normalizeQuestion(item);
      if (!keyword) return false;

      // English/Roman words use word boundaries; Hindi phrases use includes.
      if (/^[\x00-\x7F]+$/.test(keyword)) {
        const escaped = keyword
          .split(' ')
          .map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
          .join('\\s+');
        return new RegExp(`(^|\\s)${escaped}($|\\s)`, 'i').test(question);
      }

      return question.includes(keyword);
    });

    if (matched) return cleanAssistantText(rule.response);
  }

  return null;
}

// ==========================================
// 9. QUESTION NORMALIZATION
// ==========================================

function normalizeQuestion(message) {

  return message
    .toLocaleLowerCase('en-IN')
    .replace(/[?!.,;:'"()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasAny(q, patterns) {
  return patterns.some(pattern => pattern.test(q));
}

function includesAny(q, words) {
  return words.some(word => q.includes(word));
}

// ==========================================
// 10. TEAM RECOGNITION
// ==========================================

function getTeamAnswer(q) {

  // Complete group name and group members.

  if (hasAny(q, [
    /\baniket group\b/,
    /\bgroup name\b/,
    /\bname of your group\b/,
    /\baniket team\b/,
    /\bteam name\b/,
    /\bname of the team\b/,
    /\bwho are the members of the aniket group\b/,
    /\bmembers of aniket group\b/,
    /\bwho is in your group\b/,
    /\bteam members\b/
  ]) || includesAny(q, [
    'अनिकेत ग्रुप',
    'अनिकेत ग्रुप का नाम',
    'ग्रुप के सदस्य',
    'टीम के सदस्य',
    'टीम का नाम',
    'ग्रुप में कौन',
    'तुम्हारी टीम'
  ]) || hasAny(q, [
    /aniket group ka naam/,
    /aniket group ke member/,
    /group ke member/,
    /team ke member/,
    /group mein kaun/,
    /team mein kaun/
  ])) {

    return PROJECT_INFO.team;
  }

  // Other two members.

  if (hasAny(q, [
    /\bother group members\b/,
    /\bother team members\b/,
    /\btwo other members\b/,
    /\bother members of aniket group\b/,
    /\bwho are the other members\b/,
    /\bwho worked with aniket\b/
  ]) || includesAny(q, [
    'बाकी सदस्य',
    'दो अन्य सदस्य',
    'अनिकेत के साथ कौन',
    'अनिकेत के साथी'
  ]) || hasAny(q, [
    /aniket ke sath kaun/,
    /aniket ke sath kaun kaam/,
    /baaki members/,
    /doosre members/
  ])) {

    return PROJECT_INFO.members;
  }

  // Individual team member profiles.

  if (
    q.includes('gaurav') ||
    q.includes('गौरव')
  ) {
    return `${TEAM_INFO.gaurav.name} is a member of the Aniket Group. ${TEAM_INFO.gaurav.description}`;
  }

  if (
    q.includes('ashwini') ||
    q.includes('अश्विनी') ||
    q.includes('अश्वनी')
  ) {
    return `${TEAM_INFO.ashwini.name} is a member of the Aniket Group. ${TEAM_INFO.ashwini.description}`;
  }

  if (
    q.includes('aniket singh') ||
    q.includes('अनिकेत सिंह')
  ) {
    return TEAM_INFO.aniket.description;
  }

  return null;
}

// ==========================================
// 11. TEACHER RECOGNITION
// ==========================================

function getTeacherAnswer(q) {

  // Principal question must be checked separately.

  if (hasAny(q, [
    /\bwho is the principal\b/,
    /\bprincipal of gyan bharati\b/,
    /\bgyan bharati principal\b/,
    /\bname of the principal\b/,
    /\bwho is your principal\b/
  ]) || includesAny(q, [
    'प्रधानाचार्य कौन',
    'प्रिंसिपल कौन',
    'ज्ञान भारती के प्रिंसिपल',
    'विद्यालय के प्रिंसिपल'
  ]) || hasAny(q, [
    /principal kaun hai/,
    /principal ka naam/,
    /gyan bharati ka principal/
  ])) {

    return TEACHER_INFO.ravi.description;
  }

  // Vice Principal question.

  if (hasAny(q, [
    /\bwho is the vice principal\b/,
    /\bvice principal of gyan bharati\b/,
    /\bgyan bharati vice principal\b/,
    /\bname of the vice principal\b/
  ]) || includesAny(q, [
    'उप प्रधानाचार्य',
    'वाइस प्रिंसिपल कौन',
    'ज्ञान भारती के वाइस प्रिंसिपल'
  ]) || hasAny(q, [
    /vice principal kaun/,
    /vice principal ka naam/
  ])) {

    return TEACHER_INFO.rajiv.description;
  }

  // Chemistry teacher of Aniket.

  if (hasAny(q, [
    /\bwho teaches aniket chemistry\b/,
    /\bwho is aniket chemistry teacher\b/,
    /\baniket chemistry teacher\b/,
    /\bchemistry teacher of aniket\b/,
    /\bwho teaches chemistry to aniket\b/,
    /\bwho teaches us chemistry\b/
  ]) || includesAny(q, [
    'अनिकेत को केमिस्ट्री',
    'अनिकेत के केमिस्ट्री टीचर',
    'अनिकेत को रसायन विज्ञान',
    'केमिस्ट्री कौन पढ़ाते',
    'केमिस्ट्री कौन पढ़ाते'
  ]) || hasAny(q, [
    /aniket ko chemistry kaun/,
    /aniket ko chemistry kaun padhata/,
    /aniket ki chemistry teacher/,
    /chemistry ka teacher kaun/
  ])) {

    return TEACHER_INFO.rajiv.description;
  }

  // Physics teacher of Aniket.

  if (hasAny(q, [
    /\bwho teaches aniket physics\b/,
    /\baniket physics teacher\b/,
    /\bphysics teacher of aniket\b/,
    /\bwho teaches physics to aniket\b/
  ]) || includesAny(q, [
    'अनिकेत को फिजिक्स',
    'अनिकेत के फिजिक्स टीचर',
    'फिजिक्स कौन पढ़ाते',
    'भौतिक विज्ञान कौन पढ़ाते'
  ]) || hasAny(q, [
    /aniket ko physics kaun/,
    /physics ka teacher kaun/
  ])) {

    return TEACHER_INFO.umesh.description;
  }

  // Individual teacher information.

  const teacherEntries = Object.values(TEACHER_INFO);

  for (const teacher of teacherEntries) {

    if (
      teacher.aliases.some(alias => q.includes(alias))
    ) {
      return teacher.description;
    }
  }

  return null;
}

// ==========================================
// 12. PROJECT KNOWLEDGE RECOGNITION
// ==========================================

function getProjectAnswer(message) {

  const q = normalizeQuestion(message);

  // Team questions first.

  const teamAnswer = getTeamAnswer(q);

  if (teamAnswer) return teamAnswer;

  // Teacher questions.

  const teacherAnswer = getTeacherAnswer(q);

  if (teacherAnswer) return teacherAnswer;

  // Gyan Bharati School questions. Keep this specific so unrelated questions
  // that merely mention the school are not incorrectly answered here.
  const asksAboutSchool =
    /\b(about|tell me about|describe|what is|which is|who is)\b.*\b(gyan bharati|gyan)\b/.test(q) ||
    /\b(gyan bharati|gyan)\b.*\b(school|about|tell me|details|located|location)\b/.test(q) ||
    includesAny(q, [
      'ज्ञान भारती स्कूल के बारे में',
      'ज्ञान भारती के बारे में',
      'ज्ञान भारती स्कूल क्या है',
      'ज्ञान भारती स्कूल कहां है',
      'ज्ञान भारती स्कूल कहाँ है',
      'ज्ञान भारती के बारे में बताओ',
      'ज्ञान भारती स्कूल बताओ'
    ]) ||
    /gyan bharati ke bare mein|gyan bharati ke baare mein|gyan bharati school kaisa hai|gyan bharati school kahan hai/.test(q);

  if (asksAboutSchool) return SCHOOL_INFO;


  // Founder questions.

  if (hasAny(q, [
    /\bfounder\b/,
    /\bcreator\b/,
    /\bmaker\b/,
    /\bdeveloper\b/,
    /\bwho made anivision\b/,
    /\bwho created anivision\b/,
    /\bwho built anivision\b/,
    /\bwho developed anivision\b/,
    /\bfounder of anivision\b/,
    /\bcreator of anivision\b/,
    /\bwho owns anivision\b/,
    /\bowner of anivision\b/
  ]) || includesAny(q, [
    'किसने बनाया',
    'किसने विकसित किया',
    'संस्थापक कौन',
    'डेवलपर कौन',
    'निर्माता कौन',
    'किसने बनाया तुम्हें',
    'तुम्हें किसने बनाया'
  ]) || hasAny(q, [
    /founder kaun/,
    /developer kaun/,
    /kisne banaya/,
    /kisne develop kiya/,
    /kaun banaya/,
    /banane wala kaun/
  ])) {

    return PROJECT_INFO.biography;
  }

  // Founder biography.

  if (hasAny(q, [
    /\babout the founder\b/,
    /\btell me about the founder\b/,
    /\bfounder biography\b/,
    /\bfounder profile\b/,
    /\btell me about aniket\b/,
    /\baniket singh biography\b/,
    /\baniket singh profile\b/
  ]) || includesAny(q, [
    'संस्थापक के बारे में',
    'अनिकेत सिंह के बारे में',
    'अनिकेत के बारे में'
  ]) || hasAny(q, [
    /founder ke bare mein/,
    /aniket ke bare mein/
  ])) {

    return PROJECT_INFO.biography;
  }

  // Project purpose.

  if (hasAny(q, [
    /\bwhy was this project made\b/,
    /\bwhy was anivision made\b/,
    /\bwhy was anivision created\b/,
    /\bwhat is the purpose\b/,
    /\bwhat is the main purpose\b/,
    /\bwhat is the aim\b/,
    /\bwhat is the objective\b/,
    /\bproject purpose\b/,
    /\bscience exhibition\b/,
    /\bschool exhibition\b/,
    /\bwhy anivision\b/
  ]) || includesAny(q, [
    'क्यों बनाया',
    'क्यों बनाई',
    'क्यों बनाया गया',
    'किस उद्देश्य से',
    'क्या उद्देश्य है',
    'मुख्य उद्देश्य',
    'बनाने का कारण',
    'विज्ञान प्रदर्शनी',
    'साइंस एग्जिबिशन'
  ]) || hasAny(q, [
    /project kyun banaya/,
    /project kyu banaya/,
    /anivision kyun banaya/,
    /project ka maksad/,
    /kisliye banaya/
  ])) {

    return PROJECT_INFO.purpose;
  }

  // Founder school.

  if (hasAny(q, [
    /\bwhere does the founder study\b/,
    /\bwhich school does the founder attend\b/,
    /\bwhich school does aniket attend\b/,
    /\bfounder school\b/,
    /\baniket school\b/
  ]) || includesAny(q, [
    'किस स्कूल में',
    'कौन से स्कूल',
    'कौन सा स्कूल',
    'अनिकेत कहां पढ़ता'
  ]) || hasAny(q, [
    /aniket kahan padhta/,
    /aniket kaha padhta/,
    /founder ki education/
  ])) {

    return PROJECT_INFO.school;
  }

  // Project location.

  if (hasAny(q, [
    /\bwhere is anivision from\b/,
    /\bwhere was anivision developed\b/,
    /\bwhere is the project located\b/,
    /\bwhere is the school located\b/,
    /\bproject location\b/,
    /\bwhere is nawada\b/
  ]) || includesAny(q, [
    'कहां स्थित',
    'कहाँ स्थित',
    'कहां बना',
    'कहाँ बना',
    'किस जिले',
    'नवादा कहां',
    'नवीन नगर कहां'
  ]) || hasAny(q, [
    /project kahan ka hai/,
    /anivision kahan ka hai/,
    /nawada kahan hai/,
    /school kahan hai/
  ])) {

    return PROJECT_INFO.school;
  }

  // Project identity.

  if (hasAny(q, [
    /\bwhat is anivision\b/,
    /\bwhat is ani vision\b/,
    /\babout anivision\b/,
    /\babout this project\b/,
    /\bdescribe anivision\b/,
    /\bintroduce anivision\b/,
    /\bexplain this project\b/,
    /\bwho are you\b/,
    /\bintroduce yourself\b/
  ]) || includesAny(q, [
    'अनिविजन क्या है',
    'अनिविज़न क्या है',
    'यह प्रोजेक्ट क्या है',
    'तुम कौन हो',
    'अपना परिचय'
  ]) || hasAny(q, [
    /anivision kya hai/,
    /anivision kya hota hai/,
    /ye project kya hai/
  ])) {

    return PROJECT_INFO.identity;
  }

  // Features.

  if (hasAny(q, [
    /\bfeatures\b/,
    /\bwhat can anivision do\b/,
    /\bwhat does anivision do\b/,
    /\bcapabilities\b/,
    /\bfunctions of anivision\b/,
    /\bwhat can you do\b/
  ]) || includesAny(q, [
    'क्या कर सकते हो',
    'क्या कर सकता है',
    'फीचर्स बताओ',
    'क्या विशेषताएं'
  ]) || hasAny(q, [
    /anivision ke features/,
    /anivision kya kar sakta/
  ])) {

    return PROJECT_INFO.features;
  }

  // Founder name.

  if (hasAny(q, [
    /\bfounder name\b/,
    /\byour founder name\b/,
    /\bwho is aniket singh\b/
  ]) || includesAny(q, [
    'संस्थापक का नाम',
    'डेवलपर का नाम'
  ])) {

    return PROJECT_INFO.founder;
  }

  return null;
}

// ==========================================
// 13. GEMINI API REQUEST
// ==========================================

async function callGemini(contents, systemInstruction) {

  const endpoint = geminiEndpoint();

  const MAX_ATTEMPTS = 4;
  const RETRY_DELAYS = [1500, 3000, 6000];

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {

    const controller = new AbortController();

    const timer = setTimeout(
      () => controller.abort(),
      REQUEST_TIMEOUT_MS
    );

    try {

      const response = await fetch(endpoint, {

        method: 'POST',

        headers: {
          'Content-Type': 'application/json'
        },

        body: JSON.stringify({

          systemInstruction: {
            parts: [{ text: systemInstruction }]
          },

          contents,

          generationConfig: {
            maxOutputTokens: 1400,
            temperature: 0.5
          }

        }),

        signal: controller.signal

      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {

        const message =
          payload?.error?.message || response.statusText;

        console.error(
          `[GEMINI] Attempt ${attempt}/${MAX_ATTEMPTS}`,
          response.status,
          message
        );

        if (
          (response.status === 503 || response.status === 429) &&
          attempt < MAX_ATTEMPTS
        ) {

          await new Promise(resolve =>
            setTimeout(resolve, RETRY_DELAYS[attempt - 1])
          );

          continue;
        }

        throw Object.assign(
          new Error(`Gemini HTTP ${response.status}: ${message}`),
          {
            status:
              response.status === 503 ? 503 :
              response.status === 429 ? 429 : 502
          }
        );
      }

      const rawText = (
        payload?.candidates?.[0]?.content?.parts || []
      )
        .map(part => part.text || '')
        .join('\n')
        .trim();

      if (!rawText) {

        throw Object.assign(
          new Error('Gemini returned an empty response.'),
          { status: 502 }
        );
      }

      console.log('[GEMINI SUCCESS] Response received.');

      return cleanAssistantText(rawText);

    } catch (error) {

      if (error.name === 'AbortError') {

        throw Object.assign(
          new Error('Gemini request timed out.'),
          { status: 504 }
        );
      }

      throw error;

    } finally {

      clearTimeout(timer);

    }
  }
}

// ==========================================
// 14. HEALTH CHECK
// ==========================================

app.get('/api/health', (req, res) => {

  res.json({
    ok: true,
    service: 'ANIVISION backend'
  });

});

// ==========================================
// 15. CONFIGURATION CHECK
// ==========================================

app.get('/api/config', (req, res) => {

  res.json({
    geminiConfigured: configured()
  });

});

// ==========================================
// 16. AI CHAT + CUSTOM KNOWLEDGE
// ==========================================

app.post('/api/chat', async (req, res, next) => {

  try {

    const message =
      typeof req.body?.message === 'string'
        ? req.body.message.trim().slice(0, 5000)
        : '';

    if (!message) {

      return res.status(400).json({
        error: 'Please enter a message.'
      });

    }

    // Custom keyword system.

    const customAnswer = getCustomKeywordAnswer(message);

    if (customAnswer !== null) {

      console.log('[CUSTOM KEYWORD] Response found.');

      return res.json({
        text: customAnswer,
        source: 'custom_keyword'
      });

    }

    // ANIVISION project knowledge.

    const projectAnswer = getProjectAnswer(message);

    if (projectAnswer) {

      console.log('[ANIVISION KNOWLEDGE] Custom answer found.');

      return res.json({
        text: cleanAssistantText(projectAnswer),
        source: 'anivision_knowledge'
      });

    }

    // Gemini fallback.

    const history = Array.isArray(req.body.history)
      ? req.body.history.slice(-10)
      : [];

    const contents = history

      .filter(item =>
        item &&
        ['user', 'assistant', 'model'].includes(item.role) &&
        typeof item.content === 'string'
      )

      .map(item => ({

        role: item.role === 'assistant' ? 'model' : item.role,

        parts: [
          { text: item.content.slice(0, 2500) }
        ]

      }));

    contents.push({

      role: 'user',

      parts: [
        { text: message }
      ]

    });

    const instruction =

      'You are ANIVISION, a helpful personal AI assistant. ' +

      'Reply in the same language as the user, including Hindi, Hinglish or English. ' +

      'Use normal capitalization, including correct names such as ANIVISION, Aniket Singh, Gaurav and Ashwini. ' +

      'Do not force all text to lowercase. ' +

      'Do not use markdown formatting, headings, hashtags, asterisks, decorative symbols or emojis unless the user asks. ' +

      'Use simple natural sentences and normal spaces. ' +

      'Make answers clear and suitable for text-to-speech. ' +

      'Never invent personal information about the founder, team members, teachers or school staff. ' +

      'The ANIVISION team members are Aniket Singh, Gaurav and Ashwini. Keep these names exactly as written. ' +

      'The founder and developer of ANIVISION is Aniket Singh. ' +

      'ANIVISION is a school science exhibition project associated with Gyan Bharati School, Naveen Nagar, Nawada, Bihar. ' +

      'Gyan Bharati School is described in the project knowledge as a well-known school with many students and several branches in Naveen Nagar, Nawada, Bihar. ' +

      'For teacher questions, use only the following established information: Rajiv Kumar Sir is Vice Principal and teaches Chemistry; Umesh Sir teaches Physics; Manoj Sir is a dedicated Science teacher; Ravi Shankar Sir is Principal and teaches Social Science; Rakesh Sir is associated with school management. ' +

      'If you do not know something, clearly say you do not know.';

    const text = await callGemini(contents, instruction);

    res.json({
      text: cleanAssistantText(text),
      source: 'gemini'
    });

  } catch (error) {

    next(error);

  }

});

// ==========================================
// 17. IMAGE VISION
// ==========================================

app.post('/api/vision', async (req, res, next) => {

  try {

    const image = req.body?.image;

    if (
      typeof image !== 'string' ||
      image.length > MAX_IMAGE_CHARS
    ) {

      return res.status(413).json({
        error: 'Image is missing or too large. Choose an image under 7 MB.'
      });

    }

    const match = image.match(
      /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/i
    );

    if (!match) {

      return res.status(400).json({
        error: 'Please provide a valid JPG, PNG or WebP image.'
      });

    }

    const mimeType = `image/${match[1].toLowerCase()}`;

    const prompt =
      typeof req.body.prompt === 'string'
        ? req.body.prompt.trim().slice(0, 1000)
        : '';

    const instruction =

      'You are ANIVISION, a careful visual AI assistant. ' +

      'Identify visible objects accurately. ' +

      'Explain visible details and answer the user prompt. ' +

      'Never guess when an object is unclear. ' +

      'Only describe what is visible. ' +

      'Do not use markdown, asterisks, hashtags, emojis or unnecessary symbols. ' +

      'Use simple sentences suitable for text-to-speech. ' +

      'Use minimum punctuation.';

    const contents = [

      {
        role: 'user',

        parts: [

          {
            text: prompt ||
              'Identify the main objects in this image and describe them.'
          },

          {
            inlineData: {
              mimeType,
              data: match[2]
            }
          }

        ]

      }

    ];

    const text = await callGemini(contents, instruction);

    res.json({
      text: cleanAssistantText(text)
    });

  } catch (error) {

    next(error);

  }

});

// ==========================================
// 18. FRONTEND
// ==========================================

app.use(
  express.static(FRONTEND, {
    extensions: ['html']
  })
);

app.get('*', (req, res) => {

  res.sendFile(
    path.join(FRONTEND, 'index.html')
  );

});

// ==========================================
// 19. GLOBAL ERROR HANDLER
// ==========================================

app.use((error, req, res, next) => {

  const status =
    Number(error.status) ||
    (error.type === 'entity.too.large' ? 413 : 500);

  if (res.headersSent) {
    return next(error);
  }

  console.error('[SERVER ERROR]', error.message);

  res.status(status).json({

    error:
      status === 500 && !error.status
        ? 'Unexpected server error. Check backend terminal.'
        : error.message

  });

});

// ==========================================
// 20. START SERVER
// ==========================================

app.listen(PORT, '0.0.0.0', () => {

  console.log('\n================================');
  console.log('ANIVISION SERVER STARTED');

  console.log(`URL: http://localhost:${PORT}`);

  console.log(
    `Gemini configured: ${configured() ? 'YES' : 'NO'}`
  );

  console.log('Custom Knowledge System: ACTIVE');
  console.log('Team Recognition System: ACTIVE');
  console.log('Teacher Knowledge System: ACTIVE');
  console.log('Principal Recognition: ACTIVE');
  console.log('Custom Keyword System: ACTIVE');
  console.log('Name Case Preservation: ACTIVE');
  console.log('Clean Response System: ACTIVE');
  console.log('Image Vision System: ACTIVE');

  console.log('================================\n');

});
