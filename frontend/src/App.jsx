import { useState, useRef, useEffect } from "react";

const TRANSLATIONS = {
  en: {
    label: "English (India)",
    ttsCode: "en",
    words: { Namaste: "Namaste", good: "Good", morning: "Morning", you: "You", me: "Me", how: "How", fine: "Fine" },
  },
  hi: {
    label: "हिन्दी (Hindi)",
    ttsCode: "hi",
    words: { Namaste: "नमस्ते", good: "अच्छा", morning: "सुप्रभात", you: "आप", me: "मैं", how: "कैसे", fine: "ठीक" },
  },
  te: {
    label: "తెలుగు (Telugu)",
    ttsCode: "te",
    words: { Namaste: "నమస్తే", good: "మంచి", morning: "శుభోదయం", you: "మీరు", me: "నేను", how: "ఎలా", fine: "బాగున్నాను" },
  },
  ta: {
    label: "தமிழ் (Tamil)",
    ttsCode: "ta",
    words: { Namaste: "வணக்கம்", good: "நல்ல", morning: "காலை", you: "நீங்கள்", me: "நான்", how: "எப்படி", fine: "நலம்" },
  },
  kn: {
    label: "ಕನ್ನಡ (Kannada)",
    ttsCode: "kn",
    words: { Namaste: "ನಮಸ್ಕಾರ", good: "ಒಳ್ಳೆಯ", morning: "ಶುಭೋದಯ", you: "ನೀವು", me: "ನಾನು", how: "ಹೇಗೆ", fine: "ಚೆನ್ನಾಗಿದ್ದೇನೆ" },
  },
  ml: {
    label: "മലയാളം (Malayalam)",
    ttsCode: "ml",
    words: { Namaste: "നമസ്കാരം", good: "നല്ല", morning: "സുപ്രഭാതം", you: "നിങ്ങൾ", me: "ഞാൻ", how: "എങ്ങനെ", fine: "സുഖം" },
  },
  mr: {
    label: "मराठी (Marathi)",
    ttsCode: "mr",
    words: { Namaste: "नमस्कार", good: "चांगले", morning: "सुप्रभात", you: "तुम्ही", me: "मी", how: "कसे", fine: "ठीक" },
  },
  bn: {
    label: "বাংলা (Bengali)",
    ttsCode: "bn",
    words: { Namaste: "নমস্কার", good: "ভালো", morning: "সুপ্রভাত", you: "আপনি", me: "আমি", how: "কেমন", fine: "ভালো আছি" },
  },
  gu: {
    label: "ગુજરાતી (Gujarati)",
    ttsCode: "gu",
    words: { Namaste: "નમસ્તે", good: "સારું", morning: "સુપ્રભાત", you: "તમે", me: "હું", how: "કેમ", fine: "મજામાં" },
  },
  pa: {
    label: "ਪੰਜਾਬੀ (Punjabi)",
    ttsCode: "pa",
    words: { Namaste: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ", good: "ਚੰਗਾ", morning: "ਸਵੇਰ", you: "ਤੁਸੀਂ", me: "ਮੈਂ", how: "ਕਿਵੇਂ", fine: "ਠੀਕ" },
  },
  or: {
    label: "ଓଡ଼ିଆ (Odia)",
    ttsCode: "or",
    words: { Namaste: "ନମସ୍କାର", good: "ଭଲ", morning: "ସୁପ୍ରଭାତ", you: "ଆପଣ", me: "ମୁଁ", how: "କେମିତି", fine: "ଭଲ ଅଛି" },
  },
  ur: {
    label: "اردو (Urdu)",
    ttsCode: "ur",
    words: { Namaste: "آداب", good: "اچھا", morning: "صبح بخیر", you: "آپ", me: "میں", how: "کیسے", fine: "ٹھیک" },
  },
};

export default function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const audioRef = useRef(null);
  const lastSpokenRef = useRef("");
  const lastSpokenTimeRef = useRef(0);
  const streakRef = useRef({ label: "", count: 0 });

  const [isRunning, setIsRunning] = useState(false);
  const [language, setLanguage] = useState("en");
  const [rawGesture, setRawGesture] = useState("Ready");
  const [confidence, setConfidence] = useState(0);
  const [sentence, setSentence] = useState([]);

  // Start webcam on page load
  useEffect(() => {
    navigator.mediaDevices
      .getUserMedia({ video: true })
      .then((stream) => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => setRawGesture("Camera blocked or not found"));
  }, []);

  const translateWord = (word) => {
    return TRANSLATIONS[language]?.words[word] || word;
  };

  // Speak via FastAPI gTTS endpoint with browser speechSynthesis fallback
  const speakText = async (textToSpeak, force = false) => {
    const now = Date.now();
    if (!force && textToSpeak === lastSpokenRef.current && now - lastSpokenTimeRef.current < 3000) {
      return;
    }
    lastSpokenRef.current = textToSpeak;
    lastSpokenTimeRef.current = now;

    if (audioRef.current) {
      audioRef.current.pause();
    }

    try {
      const res = await fetch("http://localhost:8000/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textToSpeak,
          lang: TRANSLATIONS[language].ttsCode,
        }),
      });
      if (!res.ok) throw new Error("TTS fallback");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.play();
    } catch {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.lang = `${TRANSLATIONS[language].ttsCode}-IN`;
      window.speechSynthesis.speak(utterance);
    }
  };

  // Stream webcam frames to FastAPI every 100ms while active
  useEffect(() => {
    if (!isRunning) {
      if (audioRef.current) audioRef.current.pause();
      window.speechSynthesis.cancel();
      return;
    }

    const interval = setInterval(async () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) return;

      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const base64Image = canvas.toDataURL("image/jpeg", 0.7);

      try {
        const res = await fetch("http://localhost:8000/predict-frame", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: base64Image }),
        });
        const data = await res.json();
        setRawGesture(data.gesture);
        setConfidence(Math.round(data.confidence * 100));

        if (data.confidence > 0.85 && !data.gesture.startsWith("Collecting")) {
          if (streakRef.current.label === data.gesture) {
            streakRef.current.count += 1;
          } else {
            streakRef.current = { label: data.gesture, count: 1 };
          }

          if (streakRef.current.count === 4) {
            const localizedWord = translateWord(data.gesture);
            speakText(localizedWord);
            setSentence((prev) =>
              prev[prev.length - 1] === data.gesture ? prev : [...prev, data.gesture]
            );
          }
        }
      } catch {
        setRawGesture("Cannot reach FastAPI server");
      }
    }, 100);

    return () => clearInterval(interval);
  }, [isRunning, language]);

  const displayedGesture =
    rawGesture === "Ready" || rawGesture.startsWith("Collecting") || rawGesture.startsWith("Cannot")
      ? rawGesture
      : `${translateWord(rawGesture)} (${rawGesture})`;

  const fullTranslatedSentence = sentence.map((w) => translateWord(w)).join(" ");

  return (
    <div style={{ maxWidth: "560px", margin: "30px auto", textAlign: "center", fontFamily: "sans-serif" }}>
      <h2>Multilingual ISL-to-Voice Translator</h2>

      {/* 12 Indian Languages Selector */}
      <div style={{ marginBottom: "16px" }}>
        <label style={{ marginRight: "8px", fontWeight: "bold" }}>Output Language:</label>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          style={{ padding: "8px 12px", fontSize: "15px", borderRadius: "6px" }}
        >
          {Object.entries(TRANSLATIONS).map(([code, info]) => (
            <option key={code} value={code}>
              {info.label}
            </option>
          ))}
        </select>
      </div>

      {/* Live Webcam Feed */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        width="480"
        height="360"
        style={{ borderRadius: "8px", background: "#000", transform: "scaleX(-1)" }}
      />
      <canvas ref={canvasRef} width="480" height="360" style={{ display: "none" }} />

      {/* Current Sign Box */}
      <div style={{ margin: "16px 0", padding: "14px", background: "#f4f4f4", borderRadius: "8px" }}>
        <div style={{ fontSize: "13px", color: "#666" }}>Detected Sign ({confidence}%)</div>
        <div style={{ fontSize: "26px", fontWeight: "bold", marginTop: "4px" }}>{displayedGesture}</div>
      </div>

      {/* Sentence Builder Bar */}
      <div style={{ margin: "16px 0", padding: "14px", border: "1px solid #ddd", borderRadius: "8px" }}>
        <div style={{ fontSize: "13px", color: "#666", marginBottom: "6px" }}>Sentence Builder</div>
        <div style={{ fontSize: "20px", minHeight: "28px", fontWeight: "500" }}>
          {fullTranslatedSentence || "Perform signs to build a sentence..."}
        </div>
        <div style={{ marginTop: "10px", display: "flex", gap: "8px", justifyContent: "center" }}>
          <button
            onClick={() => speakText(fullTranslatedSentence, true)}
            disabled={sentence.length === 0}
            style={{ padding: "6px 14px", cursor: "pointer" }}
          >
            🔊 Speak Sentence
          </button>
          <button
            onClick={() => setSentence([])}
            disabled={sentence.length === 0}
            style={{ padding: "6px 14px", cursor: "pointer" }}
          >
            Clear
          </button>
        </div>
      </div>

      {/* Start / Stop Button */}
      <button
        onClick={() => setIsRunning(!isRunning)}
        style={{
          padding: "12px 28px",
          fontSize: "16px",
          background: isRunning ? "#d9534f" : "#28a745",
          color: "#fff",
          border: "none",
          borderRadius: "6px",
          cursor: "pointer",
        }}
      >
        {isRunning ? "Stop Translating" : "Start Translating"}
      </button>
    </div>
  );
}
