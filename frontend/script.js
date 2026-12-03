'use strict';

// ==========================================
// 1. ELEMENTS AND APP STATE
// ==========================================

const $ = (id) => document.getElementById(id);

const views = ['chat', 'vision', 'camera', 'settings'];

const state = {
  history: [],
  lastUserMessage: '',
  imageData: null,
  cameraStream: null,
  recognition: null,
  voiceRecognition: null,
  wakeListening: false,
  busy: false,
  lastVision: '',
  lastCamera: '',
  speechLanguage: localStorage.getItem('ani-speech-language') || 'en-IN',
  activeSpeechButton: null
};

// ==========================================
// 2. HELPERS
// ==========================================

function toast(message) {
  const el = $('toast');
  if (!el) return;

  el.textContent = message;
  el.classList.add('show');

  clearTimeout(toast.timer);

  toast.timer = setTimeout(() => {
    el.classList.remove('show');
  }, 3200);
}

function cleanAssistantText(value) {
  return String(value ?? '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cleanSpeechText(value) {
  return cleanAssistantText(value)
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/[^\p{L}\p{N}\s.,?!।:;'-]/gu, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

// ==========================================
// 3. NAVIGATION
// ==========================================

function setView(name) {
  if (!views.includes(name)) return;

  views.forEach((view) => {
    const section = $('view-' + view);
    if (section) {
      section.classList.toggle('active', view === name);
    }
  });

  document.querySelectorAll('.nav-btn').forEach((button) => {
    button.classList.toggle('active', button.dataset.view === name);
  });

  if ($('pageTitle')) {
    $('pageTitle').textContent = {
      chat: 'AI Chat',
      vision: 'Image Analysis',
      camera: 'Live Camera',
      settings: 'Settings'
    }[name];
  }
}

document.querySelectorAll('.nav-btn').forEach((button) => {
  button.addEventListener('click', () => {
    setView(button.dataset.view);
  });
});

document.querySelectorAll('.suggestion').forEach((button) => {
  button.addEventListener('click', () => {
    if (!$('chatInput')) return;

    $('chatInput').value = button.dataset.prompt || '';
    sendMessage();
  });
});

// ==========================================
// 4. THEME SETTINGS
// ==========================================

if ($('themeBtn')) {
  $('themeBtn').addEventListener('click', () => {
    document.body.classList.toggle('light');

    localStorage.setItem(
      'ani-theme',
      document.body.classList.contains('light') ? 'light' : 'dark'
    );
  });
}

if (localStorage.getItem('ani-theme') === 'light') {
  document.body.classList.add('light');
}

// ==========================================
// 5. SPEECH LANGUAGE
// ==========================================

if ($('speechLanguage')) {
  $('speechLanguage').value = state.speechLanguage;

  $('speechLanguage').addEventListener('change', (event) => {
    state.speechLanguage = event.target.value;

    localStorage.setItem(
      'ani-speech-language',
      state.speechLanguage
    );

    if (state.wakeListening) {
      stopWake();
      startWake();
    }
  });
}

// ==========================================
// 6. BACKEND API
// ==========================================

// ==========================================
// 6. BACKEND API
// ==========================================

const API_BASE_URL = 'https://ani-vision.onrender.com';

async function api(path, body) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: body ? 'POST' : 'GET',

    headers: body
      ? { 'Content-Type': 'application/json' }
      : {},

    body: body ? JSON.stringify(body) : undefined
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error('The server returned an unreadable response.');
  }

  if (!response.ok) {
    throw new Error(
      data.error || `Request failed (${response.status})`
    );
  }

  return data;
}

// ==========================================
// 7. BACKEND STATUS
// ==========================================

async function refreshStatus() {
  try {
    const health = await api('/api/health');
    const config = await api('/api/config');

    const configured = Boolean(config.geminiConfigured);

    if ($('apiDot')) {
      $('apiDot').classList.toggle('online', configured);
    }

    if ($('apiLabel')) {
      $('apiLabel').textContent = configured
        ? 'ANIVISION connected'
        : 'AI API not configured';
    }

    if ($('topStatus')) {
      $('topStatus').textContent = configured
        ? 'ANIVISION ready'
        : 'API key required';

      if ($('topStatus').previousElementSibling) {
        $('topStatus').previousElementSibling.classList.toggle(
          'online',
          configured
        );
      }
    }

    if ($('backendState')) {
      $('backendState').textContent = health.ok
        ? 'Online'
        : 'Offline';
    }

    if ($('aiState')) {
      $('aiState').textContent = configured
        ? 'Configured'
        : 'Not configured';

      $('aiState').style.color = configured
        ? '#55d8a4'
        : '#e5b45d';
    }
  } catch {
    if ($('apiLabel')) $('apiLabel').textContent = 'Backend unavailable';
    if ($('topStatus')) $('topStatus').textContent = 'Offline';
    if ($('backendState')) $('backendState').textContent = 'Offline';
    if ($('aiState')) $('aiState').textContent = 'Unavailable';
  }

  if ($('recognitionState')) {
    $('recognitionState').textContent =
      ('SpeechRecognition' in window ||
       'webkitSpeechRecognition' in window)
        ? 'Supported'
        : 'Not supported';
  }

  if ($('speechState')) {
    $('speechState').textContent =
      'speechSynthesis' in window
        ? 'Supported'
        : 'Not supported';
  }
}

// ==========================================
// 8. TEXT TO SPEECH
// ==========================================

function resetSpeechButton(button) {
  if (!button) return;

  button.classList.remove('is-speaking');
  button.textContent = button.dataset.defaultLabel || '🔊 Listen';
  button.setAttribute('aria-pressed', 'false');

  if (state.activeSpeechButton === button) {
    state.activeSpeechButton = null;
  }
}

function stopSpeech() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }

  resetSpeechButton(state.activeSpeechButton);
}

function speakText(text, button) {
  if (!('speechSynthesis' in window)) {
    toast('Speech output is not supported in this browser.');
    return;
  }

  const speechText = cleanSpeechText(text);

  if (!speechText) {
    toast('There is no text available to read.');
    return;
  }

  if (
    state.activeSpeechButton === button &&
    window.speechSynthesis.speaking
  ) {
    stopSpeech();
    return;
  }

  stopSpeech();

  const utterance = new SpeechSynthesisUtterance(speechText);

  utterance.lang = state.speechLanguage;
  utterance.rate = 1;
  utterance.pitch = 1;

  state.activeSpeechButton = button;

  if (button) {
    button.dataset.defaultLabel ||= button.textContent;
    button.textContent = '■ Stop';
    button.classList.add('is-speaking');
    button.setAttribute('aria-pressed', 'true');
  }

  utterance.onend = () => resetSpeechButton(button);

  utterance.onerror = () => {
    resetSpeechButton(button);
    toast('Could not play speech. Please try again.');
  };

  window.speechSynthesis.speak(utterance);
}

// ==========================================
// 9. CHAT MESSAGE DISPLAY
// ==========================================

function getSchoolImageForMessage(message) {
  const text = String(message || '').toLocaleLowerCase('en-IN');
  const hasGyan = /gyan|ज्ञान/.test(text);
  if (!hasGyan) return null;

  if (/gyan\s*one|ज्ञान\s*वन/.test(text) ||
      (/science\s*exhibition|साइंस\s*एग्जिबिशन|विज्ञान\s*प्रदर्शनी/.test(text) && hasGyan)) {
    return { src: './Gyan1.png', alt: 'Gyan Bharati science exhibition' };
  }
  return { src: './G.png', alt: 'Gyan Bharati School' };
}

function appendSchoolImage(container, message) {
  const imageInfo = getSchoolImageForMessage(message);
  if (!imageInfo) return;

  const image = document.createElement('img');
  image.className = 'school-chat-image';
  image.src = imageInfo.src;
  image.alt = imageInfo.alt;
  image.loading = 'lazy';
  image.addEventListener('error', () => image.remove(), { once: true });
  container.appendChild(image);
}

function addMessage(role, value) {
  const messages = $('chatMessages');
  if (!messages) return;

  if ($('welcomePanel')) {
    $('welcomePanel').hidden = true;
  }

  const text = role === 'assistant'
    ? cleanAssistantText(value)
    : String(value ?? '');

  const row = document.createElement('div');
  row.className = 'message ' + role;

  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  avatar.textContent = role === 'assistant' ? 'AI' : 'YOU';

  const content = document.createElement('div');

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = text;

  content.appendChild(bubble);

  if (role === 'assistant') {
    appendSchoolImage(content, state.lastUserMessage || text);
  }

  if (role === 'assistant') {
    const tools = document.createElement('div');
    tools.className = 'message-tools';

    const speak = document.createElement('button');
    speak.className = 'speak-btn';
    speak.textContent = '🔊 Listen';
    speak.dataset.defaultLabel = '🔊 Listen';

    speak.addEventListener('click', () => {
      speakText(text, speak);
    });

    tools.appendChild(speak);
    content.appendChild(tools);
  }

  row.append(avatar, content);
  messages.appendChild(row);

  messages.scrollTop = messages.scrollHeight;
}

// ==========================================
// 10. CHAT LOADING STATE
// ==========================================

function setBusy(value) {
  state.busy = value;

  if ($('sendBtn')) {
    $('sendBtn').disabled = value;
    $('sendBtn').textContent = value ? '…' : '➤';
  }
}

// ==========================================
// 11. SEND CHAT MESSAGE
// ==========================================

async function sendMessage(text) {
  if (state.busy) return;

  const input = $('chatInput');

  const message = (
    text !== undefined
      ? text
      : input?.value || ''
  ).trim();

  if (!message) return;
  state.lastUserMessage = message;

  stopSpeech();

  if (input) {
    input.value = '';
    input.style.height = 'auto';
  }

  addMessage('user', message);

  state.history.push({
    role: 'user',
    content: message
  });

  setBusy(true);

  const pending = document.createElement('div');
  pending.className = 'message assistant';

  const pendingAvatar = document.createElement('div');
  pendingAvatar.className = 'avatar';
  pendingAvatar.textContent = 'AI';

  const pendingBubble = document.createElement('div');
  pendingBubble.className = 'bubble';
  pendingBubble.textContent = 'Thinking…';

  pending.append(pendingAvatar, pendingBubble);

  $('chatMessages').appendChild(pending);
  $('chatMessages').scrollTop = $('chatMessages').scrollHeight;

  try {
    const result = await api('/api/chat', {
      message,
      history: state.history.slice(-12, -1)
    });

    pending.remove();

    const answer = cleanAssistantText(result.text);

    addMessage('assistant', answer);

    state.history.push({
      role: 'assistant',
      content: answer
    });

    if (state.history.length > 40) {
      state.history = state.history.slice(-40);
    }
  } catch (error) {
    pending.remove();

    addMessage(
      'assistant',
      `I couldn't complete that request. ${error.message}`
    );

    toast(error.message);
  } finally {
    setBusy(false);
  }
}

// ==========================================
// 12. CHAT EVENTS
// ==========================================

if ($('sendBtn')) {
  $('sendBtn').addEventListener('click', () => {
    sendMessage();
  });
}

if ($('chatInput')) {
  $('chatInput').addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });

  $('chatInput').addEventListener('input', (event) => {
    event.target.style.height = 'auto';

    event.target.style.height =
      Math.min(event.target.scrollHeight, 130) + 'px';
  });
}

// ==========================================
// 13. SPEECH RECOGNITION
// ==========================================

function makeRecognition() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) return null;

  const recognition = new SpeechRecognition();

  recognition.lang = state.speechLanguage;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  return recognition;
}

// ==========================================
// 14. WAKE WORD LISTENER
// ==========================================

function startWake() {
  if (state.wakeListening) return;

  const recognition = makeRecognition();

  if (!recognition) {
    toast('Speech recognition is not supported. Try Chrome or Edge.');
    return;
  }

  recognition.continuous = true;

  state.recognition = recognition;
  state.wakeListening = true;

  if ($('wakeBtn')) {
    $('wakeBtn').classList.add('listening');

    $('wakeBtn').innerHTML =
      '<span class="pulse-dot"></span> Listening for “Hey Anyman” · Stop';
  }

  recognition.onresult = (event) => {
    for (
      let i = event.resultIndex;
      i < event.results.length;
      i++
    ) {
      if (!event.results[i].isFinal) continue;

      const heard = event.results[i][0].transcript.trim();

      const match = heard.match(
        /hey\s+(?:anyvision|anivision|anyman|aniket)/i
      );

      if (!match) continue;

      setView('chat');

      const rest = heard
        .slice(match[0].length)
        .trim()
        .replace(/^[,.:;\s]+/, '');

      toast('Hey Anyman is listening.');

      if (rest) {
        sendMessage(rest);
      } else if ($('chatInput')) {
        $('chatInput').focus();
      }
    }
  };

  recognition.onerror = (event) => {
    if (
      event.error === 'not-allowed' ||
      event.error === 'service-not-allowed'
    ) {
      stopWake();
      toast('Microphone permission was denied. Allow it in browser settings.');
    } else if (event.error !== 'no-speech') {
      toast(`Voice error: ${event.error}`);
    }
  };

  recognition.onend = () => {
    if (state.wakeListening && state.recognition === recognition) {
      try {
        recognition.start();
      } catch {
        // Browser may still be restarting recognition.
      }
    }
  };

  try {
    recognition.start();
  } catch {
    stopWake();
    toast('Could not start microphone. Please try again.');
  }
}

function stopWake() {
  state.wakeListening = false;

  if (state.recognition) {
    state.recognition.onend = null;

    try {
      state.recognition.stop();
    } catch {
      // Already stopped.
    }

    state.recognition = null;
  }

  if ($('wakeBtn')) {
    $('wakeBtn').classList.remove('listening');

    $('wakeBtn').innerHTML =
      '<span class="pulse-dot"></span> Enable “Hey Anyman”';
  }
}

// ==========================================
// 15. WAKE WORD BUTTON
// ==========================================

if ($('wakeBtn')) {
  $('wakeBtn').addEventListener('click', () => {
    if (state.wakeListening) {
      stopWake();
    } else {
      startWake();
    }
  });
}

// ==========================================
// 16. ONE-TIME VOICE INPUT
// ==========================================

if ($('voiceInputBtn')) {
  $('voiceInputBtn').addEventListener('click', () => {
    if (state.voiceRecognition) {
      try {
        state.voiceRecognition.stop();
      } catch {
        // Already stopped.
      }

      state.voiceRecognition = null;
    }

    const recognition = makeRecognition();

    if (!recognition) {
      toast('Speech recognition is not supported in this browser.');
      return;
    }

    state.voiceRecognition = recognition;

    recognition.onresult = (event) => {
      const spokenText = event.results[0][0].transcript.trim();

      if ($('chatInput')) {
        $('chatInput').value = spokenText;
      }

      state.voiceRecognition = null;
      sendMessage(spokenText);
    };

    recognition.onerror = (event) => {
      state.voiceRecognition = null;
      toast(`Microphone error: ${event.error}`);
    };

    recognition.onend = () => {
      state.voiceRecognition = null;
    };

    try {
      recognition.start();
      toast('Listening… speak now.');
    } catch {
      state.voiceRecognition = null;
      toast('Microphone is already active. Please try again.');
    }
  });
}

// ==========================================
// 17. IMAGE FILE TO DATA URL
// ==========================================

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);

    reader.onerror = () => reject(
      new Error('Could not read the selected image.')
    );

    reader.readAsDataURL(file);
  });
}

// ==========================================
// 18. IMAGE OPTIMIZATION
// ==========================================

async function optimizeImage(file) {
  const data = await fileToDataUrl(file);

  const image = new Image();
  image.src = data;

  await new Promise((resolve, reject) => {
    image.onload = resolve;

    image.onerror = () => reject(
      new Error('Could not load this image.')
    );
  });

  const scale = Math.min(
    1,
    1600 / Math.max(image.width, image.height)
  );

  const canvas = document.createElement('canvas');

  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);

  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('Image processing is not supported.');
  }

  context.drawImage(
    image,
    0,
    0,
    canvas.width,
    canvas.height
  );

  return canvas.toDataURL('image/jpeg', 0.82);
}

// ==========================================
// 19. IMAGE FILE SELECTION
// ==========================================

if ($('imageInput')) {
  $('imageInput').addEventListener('change', async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) {
      toast('Please choose a JPG, PNG or WebP image.');
      event.target.value = '';
      return;
    }

    if (file.size > 7 * 1024 * 1024) {
      toast('Image must be smaller than 7 MB.');
      event.target.value = '';
      return;
    }

    try {
      state.imageData = await optimizeImage(file);

      $('imagePreview').src = state.imageData;
      $('previewWrap').hidden = false;
      $('dropZone').hidden = true;
      $('analyzeBtn').disabled = false;

      $('visionResult').textContent =
        'Image ready for analysis. Select Analyze image.';

      $('visionTag').textContent = 'READY';
    } catch (error) {
      state.imageData = null;
      toast(error.message || 'Could not read this image.');
    }
  });
}

// ==========================================
// 20. CLEAR SELECTED IMAGE
// ==========================================

function clearImage() {
  if ($('imageInput')) {
    $('imageInput').value = '';
  }

  state.imageData = null;

  if ($('previewWrap')) {
    $('previewWrap').hidden = true;
  }

  if ($('dropZone')) {
    $('dropZone').hidden = false;
  }

  if ($('analyzeBtn')) {
    $('analyzeBtn').disabled = true;
  }

  if ($('visionTag')) {
    $('visionTag').textContent = 'WAITING';
  }

  if ($('visionResult')) {
    $('visionResult').textContent = '';
  }

  state.lastVision = '';
}

if ($('removeImageBtn')) {
  $('removeImageBtn').addEventListener('click', clearImage);
}

// ==========================================
// 21. IMAGE ANALYSIS
// ==========================================

async function analyzeImage(data, prompt, target, tag, speakButton) {
  if (!data) {
    toast('Please select an image first.');
    return '';
  }

  target.textContent = 'ANIVISION is examining the image…';
  tag.textContent = 'ANALYZING';

  if (speakButton) {
    speakButton.disabled = true;
  }

  try {
    const result = await api('/api/vision', {
      image: data,

      prompt: prompt ||
        'Identify the main objects visible in this image. ' +
        'Start with a short line: Detected: followed by the object names. ' +
        'Then describe visible details.'
    });

    const answer = cleanAssistantText(result.text || '');

    target.textContent = answer || 'No analysis result was returned.';
    tag.textContent = 'COMPLETE';

    if (speakButton) {
      speakButton.disabled = !answer;
    }

    return answer;
  } catch (error) {
    target.textContent = error.message;
    tag.textContent = 'ERROR';

    if (speakButton) {
      speakButton.disabled = true;
    }

    toast(error.message);
    return '';
  }
}

// ==========================================
// 22. ANALYZE UPLOADED IMAGE
// ==========================================

if ($('analyzeBtn')) {
  $('analyzeBtn').addEventListener('click', async () => {
    if (!state.imageData) {
      toast('Please select an image first.');
      return;
    }

    stopSpeech();

    $('analyzeBtn').disabled = true;

    try {
      state.lastVision = await analyzeImage(
        state.imageData,
        $('visionPrompt')?.value || '',
        $('visionResult'),
        $('visionTag'),
        $('speakVisionBtn')
      );
    } finally {
      $('analyzeBtn').disabled = false;
    }
  });
}

// ==========================================
// 23. SPEAK IMAGE RESULT
// ==========================================

if ($('speakVisionBtn')) {
  $('speakVisionBtn').dataset.defaultLabel =
    '🔊 Listen to result';

  $('speakVisionBtn').addEventListener('click', () => {
    speakText(state.lastVision, $('speakVisionBtn'));
  });
}

// ==========================================
// 24. START LIVE CAMERA
// ==========================================

async function startCamera() {
  if (state.cameraStream) return;

  const video = $('cameraVideo');

  if (!video) {
    toast('Camera video element was not found.');
    return;
  }

  if ($('cameraError')) {
    $('cameraError').textContent = '';
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    const message =
      'Camera needs HTTPS or localhost, and a supported browser.';

    if ($('cameraError')) {
      $('cameraError').textContent = message;
    }

    toast(message);
    return;
  }

  $('startCameraBtn').disabled = true;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: 'user' },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      }
    });

    state.cameraStream = stream;

    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;

    await new Promise((resolve, reject) => {
      if (video.readyState >= 2) {
        resolve();
        return;
      }

      video.onloadedmetadata = resolve;

      video.onerror = () => {
        reject(new Error('Could not load camera video.'));
      };
    });

    await video.play();

    $('cameraPlaceholder').hidden = true;
    $('cameraLive').hidden = false;

    $('captureBtn').disabled = false;
    $('stopCameraBtn').disabled = false;

    toast('Camera started.');
  } catch (error) {
    if (state.cameraStream) {
      state.cameraStream.getTracks().forEach((track) => {
        track.stop();
      });

      state.cameraStream = null;
    }

    video.srcObject = null;

    $('cameraPlaceholder').hidden = false;
    $('cameraLive').hidden = true;
    $('startCameraBtn').disabled = false;

    const messages = {
      NotAllowedError:
        'Camera permission was blocked. Allow camera access for this site.',

      NotFoundError:
        'No camera was found on this device.',

      NotReadableError:
        'The camera may be in use by another app. Close other apps using it.',

      OverconstrainedError:
        'The selected camera settings are not supported by this device.',

      SecurityError:
        'Camera access is blocked by the browser security settings.'
    };

    const message =
      messages[error.name] ||
      `Camera error: ${error.message}`;

    if ($('cameraError')) {
      $('cameraError').textContent = message;
    }

    toast(message);
  }
}

// ==========================================
// 25. STOP LIVE CAMERA
// ==========================================

function stopCamera() {
  if (state.cameraStream) {
    state.cameraStream.getTracks().forEach((track) => {
      track.stop();
    });

    state.cameraStream = null;
  }

  const video = $('cameraVideo');

  if (video) {
    video.pause();
    video.srcObject = null;
  }

  if ($('cameraPlaceholder')) {
    $('cameraPlaceholder').hidden = false;
  }

  if ($('cameraLive')) {
    $('cameraLive').hidden = true;
  }

  if ($('startCameraBtn')) {
    $('startCameraBtn').disabled = false;
  }

  if ($('captureBtn')) {
    $('captureBtn').disabled = true;
  }

  if ($('stopCameraBtn')) {
    $('stopCameraBtn').disabled = true;
  }
}

// ==========================================
// 26. CAMERA BUTTONS
// ==========================================

if ($('startCameraBtn')) {
  $('startCameraBtn').addEventListener('click', startCamera);
}

if ($('stopCameraBtn')) {
  $('stopCameraBtn').addEventListener('click', stopCamera);
}

// ==========================================
// 27. MIRRORED CAMERA CAPTURE
// ==========================================

if ($('captureBtn')) {
  $('captureBtn').addEventListener('click', async () => {
    const video = $('cameraVideo');

    if (
      !state.cameraStream ||
      !video ||
      video.readyState < 2 ||
      !video.videoWidth
    ) {
      toast('Camera is not ready yet.');
      return;
    }

    stopSpeech();

    const canvas = document.createElement('canvas');

    const scale = Math.min(
      1,
      1600 / video.videoWidth
    );

    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);

    const context = canvas.getContext('2d');

    if (!context) {
      toast('Could not capture the camera image.');
      return;
    }

    // Mirror the captured image horizontally.
    context.translate(canvas.width, 0);
    context.scale(-1, 1);

    context.drawImage(
      video,
      0,
      0,
      canvas.width,
      canvas.height
    );

    const imageData = canvas.toDataURL('image/jpeg', 0.82);

    $('captureBtn').disabled = true;

    try {
      state.lastCamera = await analyzeImage(
        imageData,

        'Identify the main objects visible in this camera image. ' +
        'Start with Detected: followed by the object names. ' +
        'Then describe the visible details.',

        $('cameraResult'),
        $('cameraTag'),
        $('speakCameraBtn')
      );
    } finally {
      $('captureBtn').disabled = !state.cameraStream;
    }
  });
}

// ==========================================
// 28. SPEAK CAMERA RESULT
// ==========================================

if ($('speakCameraBtn')) {
  $('speakCameraBtn').dataset.defaultLabel =
    '🔊 Listen to result';

  $('speakCameraBtn').addEventListener('click', () => {
    speakText(state.lastCamera, $('speakCameraBtn'));
  });
}

// ==========================================
// 29. REFRESH STATUS BUTTON
// ==========================================

if ($('refreshStatusBtn')) {
  $('refreshStatusBtn').addEventListener('click', refreshStatus);
}

// ==========================================
// 30. CLEANUP WHEN PAGE CLOSES
// ==========================================

window.addEventListener('pagehide', () => {
  stopSpeech();
  stopWake();
  stopCamera();

  if (state.voiceRecognition) {
    try {
      state.voiceRecognition.stop();
    } catch {
      // Recognition may already be stopped.
    }

    state.voiceRecognition = null;
  }
});


















/* =====================================================
   ANIVISION SMART VOICE ASSISTANT
   Floating Robot + Voice Recognition + Audio Controls
   HTML, CSS and JavaScript in one file
===================================================== */

(() => {
  "use strict";

  // Prevent duplicate initialization
  if (document.getElementById("avIntroWidget")) return;

  /* ---------------- CONFIGURATION ---------------- */

  const AUDIO_FILES = {
    en: "./introen.mp3",
    hi: "./introhi.mp3"
  };

  const COLLAPSE_DELAY = 5000;

  /* ---------------- INJECT CSS ---------------- */

  const style = document.createElement("style");

  style.textContent = `
    #avIntroWidget {
      position: fixed;
      right: 24px;
      bottom: 24px;
      z-index: 999999;
      font-family: Arial, sans-serif;
    }

    #avRobotButton {
      width: 62px;
      height: 62px;
      border: 1px solid #475569;
      border-radius: 50%;
      background: #111827;
      color: white;
      font-size: 30px;
      cursor: pointer;
      box-shadow: 0 5px 25px #0007;
      transition: .25s;
    }

    #avRobotButton:hover {
      transform: scale(1.08);
    }

    #avIntroPanel {
      display: none;
      position: absolute;
      right: 0;
      bottom: 76px;
      width: 290px;
      padding: 20px;
      border: 1px solid #374151;
      border-radius: 18px;
      background: #111827;
      color: white;
      box-shadow: 0 10px 40px #0008;
    }

    #avIntroPanel.open {
      display: block;
      animation: avPopup .2s ease;
    }

    @keyframes avPopup {
      from {
        opacity: 0;
        transform: translateY(10px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    #avIntroWidget.av-expanded #avIntroPanel {
      display: block;
      position: fixed;
      top: 50%;
      left: 50%;
      right: auto;
      bottom: auto;
      transform: translate(-50%, -50%);
      width: 50vw;
      max-width: 620px;
      min-width: 300px;
      padding: 30px;
      text-align: center;
      border: 1px solid #60a5fa;
      box-shadow: 0 0 55px #2563eb66;
      animation: avCenter .3s ease;
    }

    @keyframes avCenter {
      from {
        opacity: 0;
        transform: translate(-50%, -46%);
      }
      to {
        opacity: 1;
        transform: translate(-50%, -50%);
      }
    }

    #avIntroWidget.av-expanded #avRobotButton {
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 1000001;
    }

    .avIntroHeader {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 18px;
    }

    .avIntroTitle {
      font-size: 18px;
      font-weight: 700;
    }

    #avIntroWidget.av-expanded .avIntroTitle {
      font-size: 26px;
    }

    #avIntroClose {
      border: 0;
      background: transparent;
      color: white;
      font-size: 25px;
      cursor: pointer;
    }

    .avIntroDescription {
      font-size: 13px;
      color: #9ca3af;
      margin-bottom: 16px;
    }

    .avIntroLanguages {
      display: flex;
      gap: 10px;
      margin-bottom: 18px;
    }

    .avIntroLang {
      flex: 1;
      padding: 11px;
      border: 1px solid #4b5563;
      border-radius: 10px;
      background: #1f2937;
      color: white;
      cursor: pointer;
    }

    .avIntroLang.active {
      background: #2563eb;
      border-color: #60a5fa;
    }

    .avIntroControls {
      display: flex;
      justify-content: center;
      gap: 10px;
    }

    .avIntroControl {
      width: 48px;
      height: 45px;
      border: 0;
      border-radius: 12px;
      background: #2563eb;
      color: white;
      font-size: 18px;
      cursor: pointer;
    }

    .avIntroControl.secondary {
      background: #374151;
    }

    #avIntroStatus {
      margin-top: 16px;
      text-align: center;
      color: #9ca3af;
      font-size: 12px;
      min-height: 18px;
      overflow-wrap: anywhere;
    }

    #avIntroWidget.av-expanded #avIntroStatus {
      font-size: 15px;
      color: #60a5fa;
    }

    #avMicIndicator {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 7px;
      margin: 12px 0;
      color: #9ca3af;
      font-size: 12px;
    }

    #avMicDot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: #64748b;
    }

    #avMicIndicator.listening #avMicDot {
      background: #22c55e;
      box-shadow: 0 0 10px #22c55e;
      animation: avPulse 1s infinite;
    }

    @keyframes avPulse {
      50% {
        opacity: .3;
        transform: scale(.8);
      }
    }

    @media(max-width: 600px) {
      #avIntroWidget {
        right: 15px;
        bottom: 15px;
      }

      #avIntroWidget.av-expanded #avIntroPanel {
        width: 88vw;
        min-width: 0;
        padding: 22px;
      }

      #avRobotButton {
        width: 56px;
        height: 56px;
      }
    }
  `;

  document.head.appendChild(style);

  /* ---------------- CREATE HTML ---------------- */

  const widget = document.createElement("div");
  widget.id = "avIntroWidget";

  widget.innerHTML = `
    <button id="avRobotButton" aria-label="Open ANIVISION voice assistant">
      🤖
    </button>

    <div id="avIntroPanel">

      <div class="avIntroHeader">
        <div class="avIntroTitle">ANIVISION</div>
        <button id="avIntroClose" aria-label="Close">×</button>
      </div>

      <div class="avIntroDescription">
        Your Voice & Vision Assistant
      </div>

      <div class="avIntroLanguages">
        <button class="avIntroLang active" data-lang="en">
          English
        </button>

        <button class="avIntroLang" data-lang="hi">
          हिंदी
        </button>
      </div>

      <div id="avMicIndicator">
        <span id="avMicDot"></span>
        <span id="avMicText">Microphone inactive</span>
      </div>

      <div class="avIntroControls">

        <button class="avIntroControl" id="avIntroPlay"
          title="Play">▶</button>

        <button class="avIntroControl secondary" id="avIntroPause"
          title="Pause / Resume">⏸</button>

        <button class="avIntroControl secondary" id="avIntroStop"
          title="Stop">■</button>

      </div>

      <div id="avIntroStatus">
        Tap the robot to activate voice recognition.
      </div>

    </div>
  `;

  document.body.appendChild(widget);

  /* ---------------- GET ELEMENTS ---------------- */

  const robotButton = document.getElementById("avRobotButton");
  const panel = document.getElementById("avIntroPanel");
  const closeButton = document.getElementById("avIntroClose");

  const playButton = document.getElementById("avIntroPlay");
  const pauseButton = document.getElementById("avIntroPause");
  const stopButton = document.getElementById("avIntroStop");

  const status = document.getElementById("avIntroStatus");
  const micIndicator = document.getElementById("avMicIndicator");
  const micText = document.getElementById("avMicText");

  const languageButtons =
    document.querySelectorAll(".avIntroLang");

  /* ---------------- VARIABLES ---------------- */

  let selectedLanguage = "en";
  let currentAudio = null;

  let recognition = null;
  let shouldListen = false;
  let isListening = false;
  let recognitionBlocked = false;

  let collapseTimer = null;
  let restartTimer = null;

  /* ---------------- VISUAL FUNCTIONS ---------------- */

  function activateRobot() {
    clearTimeout(collapseTimer);

    widget.classList.add("av-expanded");
    panel.classList.add("open");
  }

  function collapseRobot() {
    clearTimeout(collapseTimer);

    collapseTimer = setTimeout(() => {
      widget.classList.remove("av-expanded");
    }, COLLAPSE_DELAY);
  }

  function setMicState(active, message) {
    micIndicator.classList.toggle("listening", active);
    micText.textContent = message;
  }

  /* ---------------- LANGUAGE ---------------- */

  function selectLanguage(language) {
    selectedLanguage = language;

    languageButtons.forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.lang === language
      );
    });

    if (recognition) {
      recognition.lang =
        language === "en" ? "en-IN" : "hi-IN";
    }
  }

  languageButtons.forEach(button => {
    button.addEventListener("click", () => {
      selectLanguage(button.dataset.lang);

      if (currentAudio) {
        currentAudio.pause();
        currentAudio.currentTime = 0;
        currentAudio = null;
      }

      status.textContent =
        selectedLanguage === "en"
          ? "English selected"
          : "हिंदी चुनी गई";

      // Restart recognition in the selected language
      if (shouldListen) {
        stopRecognition();
        setTimeout(startRecognition, 400);
      }
    });
  });

  /* ---------------- AUDIO PLAY ---------------- */

  async function playIntro(language) {
    selectLanguage(language);
    activateRobot();

    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
      currentAudio = null;
    }

    const audio = new Audio(AUDIO_FILES[language]);
    currentAudio = audio;

    status.textContent =
      language === "en"
        ? "Playing English introduction..."
        : "हिंदी परिचय चल रहा है...";

    audio.addEventListener("ended", () => {
      if (currentAudio === audio) {
        currentAudio = null;
        status.textContent = "Introduction completed";
        collapseRobot();
      }
    });

    audio.addEventListener("error", () => {
      if (currentAudio === audio) {
        currentAudio = null;
        status.textContent = "Audio file not found. Check filenames.";
        collapseRobot();
      }
    });

    try {
      await audio.play();
    } catch (error) {
      console.error("ANIVISION AUDIO ERROR:", error);
      status.textContent = "Audio could not start";
    }
  }

  /* ---------------- AUDIO PAUSE ---------------- */

  function pauseIntro() {
    if (currentAudio && !currentAudio.paused) {
      currentAudio.pause();
      status.textContent = "Audio paused";
      collapseRobot();
    }
  }

  /* ---------------- AUDIO RESUME ---------------- */

  async function resumeIntro(language) {
    activateRobot();

    if (!currentAudio) {
      await playIntro(language);
      return;
    }

    if (currentAudio.paused) {
      try {
        await currentAudio.play();
        status.textContent = "Audio resumed";
      } catch (error) {
        console.error(error);
        status.textContent = "Unable to resume audio";
      }
    }
  }

  /* ---------------- AUDIO RESTART ---------------- */

  async function restartIntro(language) {
    activateRobot();

    if (!currentAudio) {
      await playIntro(language);
      return;
    }

    currentAudio.currentTime = 0;

    try {
      await currentAudio.play();
      status.textContent = "Restarting introduction...";
    } catch (error) {
      console.error(error);
      status.textContent = "Unable to restart audio";
    }
  }

  /* ---------------- MANUAL CONTROLS ---------------- */

  playButton.addEventListener("click", () => {
    playIntro(selectedLanguage);
  });

  pauseButton.addEventListener("click", () => {
    if (currentAudio && !currentAudio.paused) {
      pauseIntro();
    } else {
      resumeIntro(selectedLanguage);
    }
  });

  stopButton.addEventListener("click", () => {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
      currentAudio = null;
    }

    status.textContent = "Audio stopped";
    collapseRobot();
  });

  /* =================================================
     SPEECH RECOGNITION
  ================================================= */

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  function normalizeText(value) {
    return value
      .toLowerCase()
      .replace(/[.,!?।]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function handleVoiceCommand(rawText) {
    const transcript = normalizeText(rawText);

    const compact = transcript.replace(/[^a-z]/g, "");

    console.log("ANIVISION HEARD:", transcript);

    // ENGLISH WAKE WORD
    // "Hey Anivision" is enough to activate English intro.

    const englishWake =
      compact.includes("heyanivision") ||
      compact.includes("heyanyvision") ||
      compact.includes("heyanivisiontellmeaboutyourself");

    if (
      selectedLanguage === "en" &&
      englishWake
    ) {
      activateRobot();
      playIntro("en");
      return;
    }

    // HINDI WAKE WORD

    const hindiWake =
      (
        transcript.includes("अपने बारे में बताओ") ||
        transcript.includes("अपने बारे मे बताओ")
      ) &&
      (
        transcript.includes("anivision") ||
        transcript.includes("ani vision") ||
        transcript.includes("एनीविजन") ||
        transcript.includes("एनिविजन")
      );

    if (
      selectedLanguage === "hi" &&
      hindiWake
    ) {
      activateRobot();
      playIntro("hi");
      return;
    }

    // ENGLISH AUDIO COMMANDS

    if (selectedLanguage === "en") {

      if (compact.includes("pause")) {
        pauseIntro();
        return;
      }

      if (compact.includes("restart")) {
        restartIntro("en");
        return;
      }

      if (compact.includes("resume")) {
        resumeIntro("en");
        return;
      }
    }

    // HINDI AUDIO COMMANDS

    if (selectedLanguage === "hi") {

      if (
        transcript.includes("शुरू से बोलो") ||
        transcript.includes("शुरू से शुरू")
      ) {
        restartIntro("hi");
        return;
      }

      if (
        transcript.includes("दुबारा रुको") ||
        transcript.includes("दोबारा रुको") ||
        transcript.includes("रुको")
      ) {
        pauseIntro();
        return;
      }

      if (transcript.includes("बोलो")) {
        resumeIntro("hi");
        return;
      }
    }
  }

  /* ---------------- RECOGNITION SETUP ---------------- */

  function setupRecognition() {
    if (!SpeechRecognition) {
      status.textContent =
        "Speech Recognition is not supported in this browser.";

      setMicState(false, "Not supported");
      return false;
    }

    recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.maxAlternatives = 5;

    recognition.onstart = () => {
      isListening = true;

      setMicState(true, "Microphone listening");

      status.textContent =
        "Listening for ANIVISION commands...";
    };

    recognition.onresult = event => {
      for (
        let i = event.resultIndex;
        i < event.results.length;
        i++
      ) {
        const result = event.results[i];

        if (!result.isFinal) continue;

        const alternatives = Array.from(result)
          .map(item => item.transcript);

        alternatives.forEach(text => {
          handleVoiceCommand(text);
        });
      }
    };

    recognition.onerror = event => {
      console.error(
        "ANIVISION SPEECH ERROR:",
        event.error
      );

      if (
        event.error === "not-allowed" ||
        event.error === "service-not-allowed"
      ) {
        recognitionBlocked = true;
        shouldListen = false;

        setMicState(false, "Microphone permission denied");

        status.textContent =
          "Allow microphone permission in Chrome site settings.";

        return;
      }

      if (event.error === "audio-capture") {
        status.textContent =
          "No microphone detected by browser.";
      } else if (event.error === "network") {
        status.textContent =
          "Speech recognition network error.";
      } else if (event.error === "no-speech") {
        status.textContent =
          "No speech detected. Still listening...";
      } else {
        status.textContent =
          "Recognition error: " + event.error;
      }
    };

    recognition.onend = () => {
      isListening = false;

      if (shouldListen && !recognitionBlocked) {
        clearTimeout(restartTimer);

        restartTimer = setTimeout(() => {
          startRecognition();
        }, 700);
      } else {
        setMicState(false, "Microphone inactive");
      }
    };

    return true;
  }

  /* ---------------- START LISTENING ---------------- */

  function startRecognition() {
    if (!recognition || !shouldListen ||
        isListening || recognitionBlocked) {
      return;
    }

    recognition.lang =
      selectedLanguage === "en" ? "en-IN" : "hi-IN";

    try {
      recognition.start();
    } catch (error) {
      console.warn("Recognition start failed:", error);
    }
  }

  /* ---------------- STOP LISTENING ---------------- */

  function stopRecognition() {
    shouldListen = false;

    clearTimeout(restartTimer);

    if (recognition && isListening) {
      try {
        recognition.stop();
      } catch (error) {
        console.warn(error);
      }
    }

    isListening = false;
    setMicState(false, "Microphone inactive");
  }

  /* ---------------- OPEN ROBOT ---------------- */

  function openRobot() {
    panel.classList.add("open");

    if (!SpeechRecognition) {
      status.textContent =
        "Use a supported browser such as Chrome.";
      return;
    }

    if (!recognition) {
      setupRecognition();
    }

    if (recognition) {
      recognitionBlocked = false;
      shouldListen = true;

      // Start from this user click to allow permission request
      startRecognition();
    }
  }

  /* ---------------- CLOSE ROBOT ---------------- */

  function closeRobot() {
    panel.classList.remove("open");
    widget.classList.remove("av-expanded");

    stopRecognition();
  }

  robotButton.addEventListener("click", () => {
    if (panel.classList.contains("open")) {
      closeRobot();
    } else {
      openRobot();
    }
  });

  closeButton.addEventListener("click", closeRobot);

  /* ---------------- INITIAL STATE ---------------- */

  setMicState(false, "Microphone inactive");

  console.log("ANIVISION VOICE WIDGET INITIALIZED");

})();














// ==========================================
// 31. INITIALIZE APP
// ==========================================

refreshStatus();