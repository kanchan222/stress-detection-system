from collections import deque, Counter
import cv2
import numpy as np
import time
import csv
import json
import os
from datetime import datetime
from tensorflow.keras.models import load_model

# ================= USER INFO =================
USER_ID = "002"
USER_NAME = "Nabina"

# ================= LOAD MODEL =================
model = load_model("model/stress_model.h5")

emotions = [
    "angry",
    "disgust",
    "fear",
    "happy",
    "neutral",
    "sad",
    "surprise"
]

face_cascade = cv2.CascadeClassifier(
    cv2.data.haarcascades +
    "haarcascade_frontalface_default.xml"
)

cap = cv2.VideoCapture(0)

if not cap.isOpened():
    print("Camera not opened")
    exit()

# ================= VARIABLES =================
prediction_history = deque(maxlen=10)
session_start = time.time()
last_saved_time = 0

# ================= CSV =================
csv_file = "stress_records.csv"

if not os.path.exists(csv_file):
    with open(csv_file, "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow([
            "User_ID",
            "Name",
            "Date",
            "Time_IN",
            "Time_OUT",
            "Emotion",
            "Confidence",
            "Stress_Status"

        ])

time_in = datetime.now().strftime("%H:%M:%S")


# ================= RECOMMENDATION =================
def get_recommendation(stress, emotion):

    if stress == "NOT STRESSED":
        return "Maintain your healthy routine."

    if emotion == "sad":
        return "Talk to friends, listen to music, and take a short walk."

    elif emotion == "fear":
        return "Practice deep breathing and relaxation exercises."

    elif emotion == "angry":
        return "Take a break and perform breathing exercises."

    return "Take adequate rest and stay hydrated."




# ================= MAIN LOOP =================
while True:

    ret, frame = cap.read()

    if not ret:
        break

    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

    faces = face_cascade.detectMultiScale(
        gray,
        scaleFactor=1.3,
        minNeighbors=5
    )

    display_emotion = "No Face"
    confidence = 0
    stress_status = "NOT STRESSED"
    recommendation = "Show your face for analysis"
  
    for (x, y, w, h) in faces:

        roi = gray[y:y+h, x:x+w]
        roi = cv2.resize(roi, (48, 48))
        roi = roi.astype("float32") / 255.0

        roi = np.expand_dims(roi, axis=-1)  
        roi = np.expand_dims(roi, axis=0)

        prediction = model.predict(roi, verbose=0)

        idx = np.argmax(prediction)

        emotion = emotions[idx]
        confidence = float(prediction[0][idx])

        if confidence > 0.70:
            prediction_history.append(emotion)

        if len(prediction_history) > 0:
            display_emotion = Counter(
                prediction_history
            ).most_common(1)[0][0]
        else:
            display_emotion = emotion

        stress_status = (
            "STRESSED"
            if display_emotion in ["angry", "fear", "sad"]
            else "NOT STRESSED"
        )


        recommendation = get_recommendation(
            stress_status,
            display_emotion
        )


        cv2.rectangle(
            frame,
            (x, y),
            (x+w, y+h),
            (0, 255, 0),       
            2
        )

        cv2.putText(
            frame,
            f"{display_emotion} ({confidence:.2f})",
            (x, y-10),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.8,
            (0, 255, 0),
            2
        )

    # ================= JSON UPDATE =================
    status = {
        "emotion": display_emotion,
        "stress": stress_status,
        "confidence": round(confidence * 100, 2),
        "recommendation":recommendation
    }

    with open("current_status.json", "w") as file:
        json.dump(status, file)

    # ================= DASHBOARD =================
    frame = cv2.resize(frame, (1280, 720))

    cv2.rectangle(
        frame,
        (10, 500),
        (400, 760),
        (40, 40, 40),
        -1
    )

    cv2.putText(
        frame,
        f"ID: {USER_ID}",
        (20, 540),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.7,
        (255, 255, 255),
        2
    )

    cv2.putText(
        frame,
        f"Name: {USER_NAME}",
        (20, 580),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.7,
        (255, 255, 255),
        2
    )

    cv2.putText(
        frame,
        f"Emotion: {display_emotion}",
        (20, 620),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.7,
        (255, 255, 255),
        2
    )

    cv2.putText(
        frame,
        f"Confidence: {confidence*100:.1f}%",
        (20, 660),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.7,
        (255, 255, 255),
        2
    )

    cv2.putText(
        frame,
        f"Status: {stress_status}",
        (20, 700),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.7,
        (0,255,0) if stress_status == "NOT STRESSED" else (0,0,255),
        2
        )
    

    #reccomendation dash
    cv2.putText(
    frame,
    f"Advice: {recommendation}",
    (20, 740),
    cv2.FONT_HERSHEY_SIMPLEX,
    0.6,
    (0, 255, 255),
    2
)
    
    cv2.imshow(
        "Stress Detection Dashboard",
        frame
    )

    # ================= SAVE CSV EVERY 10 SEC =================
    current_time = time.time()

    if (
        current_time - last_saved_time >= 10
        and display_emotion != "None"
    ):
        last_saved_time = current_time

        with open(csv_file, "a", newline="") as f:
            writer = csv.writer(f)

            writer.writerow([
                USER_ID,
                USER_NAME,
                datetime.now().strftime("%Y-%m-%d"),
                time_in,
                datetime.now().strftime("%H:%M:%S"),
                display_emotion,
                round(confidence * 100, 2),
                stress_status,
                recommendation
            ])

    if cv2.waitKey(1) & 0xFF == ord("q"):
        break

# ================= CLEANUP =================
cap.release()
cv2.destroyAllWindows()