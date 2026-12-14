# Multilingual Real-Time ISL-to-Voice Translator

A full-stack web application that translates Indian Sign Language (ISL) gestures into real-time text and speech across **12 Indian languages** using **React**, **FastAPI**, **MediaPipe Holistic**, and a **Bidirectional LSTM** model.

## Tech Stack
- **Frontend:** React (Vite), HTML5 Canvas, Web Speech API
- **Backend:** FastAPI, Uvicorn, Pydantic
- **AI / Computer Vision:** TensorFlow/Keras (Bi-LSTM), MediaPipe `HolisticLandmarker` (1,002 keypoints), OpenCV, gTTS

## Supported Languages
English, Hindi, Telugu, Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi, Odia, and Urdu.

## How to Run Locally

### 1. Start the FastAPI Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

### 2. Start the React Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser and click **Start Translating**.
