import json
import signal
import subprocess
import sys
from pathlib import Path
from subprocess import TimeoutExpired
from threading import Lock

from flask import Flask, jsonify, request
from flask_cors import CORS

from database import get_history, get_latest_record, init_db, save_record

app = Flask(__name__)
CORS(app)

BASE_DIR = Path(__file__).resolve().parent
CURRENT_STATUS_PATH = BASE_DIR / "current_status.json"
DETECT_SCRIPT_PATH = BASE_DIR / "detect.py"

init_db()

detector_process = None
detector_lock = Lock()


def reset_live_status():
    payload = {
        "emotion": "None",
        "stress": "NOT STRESSED",
        "confidence": 0,
    }
    with open(CURRENT_STATUS_PATH, "w", encoding="utf-8") as file:
        json.dump(payload, file)


def read_live_status():
    if CURRENT_STATUS_PATH.exists():
        try:
            with open(CURRENT_STATUS_PATH, "r", encoding="utf-8") as file:
                data = json.load(file)
            if isinstance(data, dict):
                return {
                    "emotion": data.get("emotion", "unknown"),
                    "stress": data.get("stress", "NOT STRESSED"),
                    "confidence": round(float(data.get("confidence", 0) or 0), 2),
                }
        except (json.JSONDecodeError, OSError, TypeError, ValueError):
            pass

    latest = get_latest_record()
    if latest:
        return {
            "emotion": latest.get("emotion", "unknown"),
            "stress": latest.get("stress_status", "NOT STRESSED"),
            "confidence": round(float(latest.get("confidence", 0) or 0), 2),
        }

    return {
        "emotion": "unknown",
        "stress": "NOT STRESSED",
        "confidence": 0,
    }


@app.route("/live")
def live():
    return jsonify(read_live_status())


@app.route("/history")
def history():
    rows = get_history(50)
    return jsonify(rows)


@app.route("/save", methods=["POST"])
def save():
    payload = request.get_json(silent=True) or {}
    save_record(payload)
    return jsonify({"message": "saved"})


@app.route("/start-detection", methods=["POST"])
def start_detection():
    global detector_process

    with detector_lock:
        if detector_process is not None and detector_process.poll() is None:
            return jsonify({"message": "detection already running"})

        try:
            process_kwargs = {
                "cwd": str(BASE_DIR),
            }
            if hasattr(subprocess, "CREATE_NEW_CONSOLE"):
                process_kwargs["creationflags"] = (
                    subprocess.CREATE_NEW_CONSOLE
                    | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
                )

            detector_process = subprocess.Popen(
                [sys.executable, str(DETECT_SCRIPT_PATH)],
                **process_kwargs,
            )
            reset_live_status()
            return jsonify(
                {
                    "message": "detection started",
                    "pid": detector_process.pid,
                }
            )
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500


@app.route("/stop-detection", methods=["POST"])
def stop_detection():
    global detector_process

    with detector_lock:
        if detector_process is not None:
            if detector_process.poll() is None:
                try:
                    if hasattr(signal, "CTRL_BREAK_EVENT"):
                        detector_process.send_signal(signal.CTRL_BREAK_EVENT)
                        detector_process.wait(timeout=3)
                    else:
                        detector_process.terminate()
                        detector_process.wait(timeout=3)
                except TimeoutExpired:
                    detector_process.kill()
                    detector_process.wait(timeout=3)
                except Exception:
                    detector_process.kill()
                    detector_process.wait(timeout=3)
                finally:
                    detector_process = None
            else:
                detector_process = None

        reset_live_status()

    return jsonify({"message": "detection stopped"})


if __name__ == "__main__":
    app.run(host="0.0.0.0", debug=True)