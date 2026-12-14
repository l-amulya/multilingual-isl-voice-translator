import base64
from collections import deque
import cv2
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import numpy as np
import tensorflow as tf
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import io
from fastapi.responses import StreamingResponse
from gtts import gTTS

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# 1. Load your trained .keras model
model = tf.keras.models.load_model("model.keras")

# 2. Exact label order from your Colab notebook (Page 12 & 18)
ACTIONS = ["Namaste", "good", "morning", "you", "me", "how", "fine"]

# 3. Exact FACEMESH_CONTOURS connection pairs from MediaPipe Holistic (Page 13 & 14)
FACEMESH_CONTOURS = [
    (0, 267), (267, 269), (269, 270), (270, 409), (409, 291),
    (0, 37), (37, 39), (39, 40), (40, 185), (185, 61),
    (61, 146), (146, 91), (91, 181), (181, 84), (84, 17),
    (17, 314), (314, 405), (405, 321), (321, 375), (375, 291),
    (78, 191), (191, 80), (80, 81), (81, 82), (82, 13),
    (13, 312), (312, 311), (311, 310), (310, 415), (415, 308),
    (78, 95), (95, 88), (88, 178), (178, 87), (87, 14),
    (14, 317), (317, 402), (402, 318), (318, 324), (324, 308),
    (263, 249), (249, 390), (390, 373), (373, 374), (374, 380),
    (380, 381), (381, 382), (382, 362), (263, 466), (466, 388),
    (388, 387), (387, 386), (386, 385), (385, 384), (384, 398),
    (398, 362), (276, 283), (283, 282), (282, 295), (295, 285),
    (300, 293), (293, 334), (334, 296), (296, 336), (33, 7),
    (7, 163), (163, 144), (144, 145), (145, 153), (153, 154),
    (154, 155), (155, 133), (33, 246), (246, 161), (161, 160),
    (160, 159), (159, 158), (158, 157), (157, 173), (173, 133),
    (46, 53), (53, 52), (52, 65), (65, 55), (70, 63),
    (63, 105), (105, 66), (66, 107), (10, 338), (338, 297),
    (297, 332), (332, 284), (284, 251), (251, 389), (389, 356),
    (356, 454), (454, 323), (323, 361), (361, 288), (288, 397),
    (397, 365), (365, 379), (379, 378), (378, 400), (400, 377),
    (377, 152), (152, 148), (148, 176), (176, 149), (149, 150),
    (150, 136), (136, 172), (172, 58), (58, 132), (132, 93),
    (93, 234), (234, 127), (127, 162), (162, 21), (21, 54),
    (54, 103), (103, 67), (67, 109), (109, 10),
]

# 4. Initialize MediaPipe HolisticLandmarker
base_options = python.BaseOptions(model_asset_path="holistic_landmarker.task")
options = vision.HolisticLandmarkerOptions(
    base_options=base_options,
    running_mode=vision.RunningMode.IMAGE,
    min_face_detection_confidence=0.5,
    min_pose_detection_confidence=0.5,
)
landmarker = vision.HolisticLandmarker.create_from_options(options)

sequence_buffer = deque(maxlen=30)
prediction_history = deque(maxlen=10)  # Mode smoothing from Page 19


class SpeakRequest(BaseModel):
    text: str
    lang: str  # e.g., "hi", "te", "ta", "kn", "ml", "mr", "bn", "gu", "pa", "ur", "en"

@app.post("/speak")
def speak_text(req: SpeakRequest):
    tts = gTTS(text=req.text, lang=req.lang)
    audio_fp = io.BytesIO()
    tts.write_to_fp(audio_fp)
    audio_fp.seek(0)
    return StreamingResponse(audio_fp, media_type="audio/mpeg")


class FramePayload(BaseModel):
    image: str

def decode_image(base64_str: str):
    encoded = base64_str.split(",")[1]
    img_bytes = base64.b64decode(encoded)
    np_arr = np.frombuffer(img_bytes, np.uint8)
    return cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

def extract_keypoints(frame) -> np.ndarray:
    rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
    results = landmarker.detect(mp_image)

    # Pose: 33 * 4 = 132
    pose = (
        np.array([[res.x, res.y, res.z, res.visibility] for res in results.pose_landmarks]).flatten()
        if results.pose_landmarks
        else np.zeros(33 * 4)
    )

    # Face: exact FACEMESH_CONTOURS extraction from Page 14 (128 * 2 * 3 = 768)
    if results.face_landmarks:
        face = np.array([
            [results.face_landmarks[i].x, results.face_landmarks[i].y, results.face_landmarks[i].z]
            for conn in FACEMESH_CONTOURS
            for i in conn
        ]).flatten()
    else:
        face = np.zeros((len(FACEMESH_CONTOURS) * 2, 3)).flatten()

    # Left & Right Hands: 21 * 3 = 63 each
    lh = (
        np.array([[res.x, res.y, res.z] for res in results.left_hand_landmarks]).flatten()
        if results.left_hand_landmarks
        else np.zeros(21 * 3)
    )
    rh = (
        np.array([[res.x, res.y, res.z] for res in results.right_hand_landmarks]).flatten()
        if results.right_hand_landmarks
        else np.zeros(21 * 3)
    )

    keypoints = np.concatenate([pose, face, lh, rh])

    # Slice/pad to exact 1002 shape from Page 18
    if keypoints.shape[0] > 1002:
        keypoints = keypoints[:1002]
    elif keypoints.shape[0] < 1002:
        padded = np.zeros(1002)
        padded[: keypoints.shape[0]] = keypoints
        keypoints = padded

    return keypoints

@app.post("/predict-frame")
def predict_frame(payload: FramePayload):
    frame = decode_image(payload.image)
    keypoints = extract_keypoints(frame)
    sequence_buffer.append(keypoints)

    if len(sequence_buffer) < 30:
        return {"gesture": f"Collecting ({len(sequence_buffer)}/30)...", "confidence": 0.0}

    input_data = np.expand_dims(list(sequence_buffer), axis=0)
    res = model.predict(input_data, verbose=0)[0]

    best_idx = int(np.argmax(res))
    prediction_history.append(best_idx)

    # Majority-vote smoothing over last 10 predictions (matching Page 19)
    values, counts = np.unique(list(prediction_history), return_counts=True)
    smoothed_idx = int(values[np.argmax(counts)])

    return {
        "gesture": ACTIONS[smoothed_idx],
        "confidence": float(res[smoothed_idx]),
    }
