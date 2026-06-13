#!/usr/bin/env python3
"""
collect_data.py — ASL Alphabet & Number Data Collection Tool for Project Vani

Opens the webcam, runs MediaPipe HandLandmarker in real-time, and records
42 landmark coordinates (21 x + 21 y) with a label when the user presses
a key (A-Z, 0-9).

Usage:
    python collect_data.py

Controls:
    A-Z, 0-9  → Record current hand landmarks with that label
    Q          → Quit (also saves)
    ESC        → Quit (also saves)
    R          → Reset / clear current frame count display
    SPACE      → Pause/resume collection

Output:
    dataset.csv — Columns: x0,x1,...,x20,y0,y1,...,y20,label
"""

import csv
import os
import sys
import time
from pathlib import Path

import cv2
import mediapipe as mp

# ── Configuration ────────────────────────────────────────
DATASET_PATH = Path(__file__).parent / "dataset.csv"
WINDOW_NAME = "Vani — Data Collector"

# MediaPipe setup
mp_hands = mp.solutions.hands
mp_drawing = mp.solutions.drawing_utils
mp_styles = mp.solutions.drawing_styles

# CSV column headers
HEADERS = [f"x{i}" for i in range(21)] + [f"y{i}" for i in range(21)] + ["label"]


def init_csv(path: Path) -> bool:
    """Create CSV with headers if it doesn't exist. Returns True if newly created."""
    if path.exists():
        return False
    with open(path, "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(HEADERS)
    return True


def count_samples(path: Path) -> dict:
    """Count existing samples per label."""
    counts = {}
    if not path.exists():
        return counts
    with open(path, "r") as f:
        reader = csv.DictReader(f)
        for row in reader:
            label = row.get("label", "?")
            counts[label] = counts.get(label, 0) + 1
    return counts


def append_sample(path: Path, landmarks, label: str):
    """Append a single sample (42 floats + label) to the CSV."""
    row = []
    for lm in landmarks:
        row.append(round(lm.x, 6))
    for lm in landmarks:
        row.append(round(lm.y, 6))
    row.append(label)

    with open(path, "a", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(row)


def draw_hud(frame, label_counts, current_label, paused, hand_detected, fps):
    """Draw heads-up display with collection stats."""
    h, w = frame.shape[:2]

    # Semi-transparent overlay bar at top
    overlay = frame.copy()
    cv2.rectangle(overlay, (0, 0), (w, 80), (15, 15, 25), -1)
    cv2.addWeighted(overlay, 0.85, frame, 0.15, 0, frame)

    # Title
    cv2.putText(frame, "VANI Data Collector", (15, 25),
                cv2.FONT_HERSHEY_SIMPLEX, 0.6, (180, 160, 255), 2)

    # FPS
    cv2.putText(frame, f"FPS: {fps}", (w - 120, 25),
                cv2.FONT_HERSHEY_SIMPLEX, 0.5, (150, 150, 150), 1)

    # Total samples
    total = sum(label_counts.values())
    cv2.putText(frame, f"Total samples: {total}", (15, 50),
                cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 200, 200), 1)

    # Hand status
    hand_color = (0, 230, 118) if hand_detected else (100, 100, 100)
    hand_text = "Hand detected" if hand_detected else "No hand"
    cv2.putText(frame, hand_text, (15, 70),
                cv2.FONT_HERSHEY_SIMPLEX, 0.45, hand_color, 1)

    # Paused indicator
    if paused:
        cv2.putText(frame, "PAUSED", (w // 2 - 50, h // 2),
                    cv2.FONT_HERSHEY_SIMPLEX, 1.2, (0, 100, 255), 3)

    # Current label flash
    if current_label:
        cv2.putText(frame, f"Saved: {current_label}", (w // 2 - 60, 50),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 120), 2)

    # Label counts bar at bottom
    if label_counts:
        overlay2 = frame.copy()
        cv2.rectangle(overlay2, (0, h - 35), (w, h), (15, 15, 25), -1)
        cv2.addWeighted(overlay2, 0.85, frame, 0.15, 0, frame)

        labels_str = "  ".join(f"{k}:{v}" for k, v in sorted(label_counts.items()))
        cv2.putText(frame, labels_str, (10, h - 12),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.38, (180, 180, 220), 1)

    # Instructions
    cv2.putText(frame, "Press A-Z/0-9 to label | SPACE=pause | Q/ESC=quit",
                (10, h - 45), cv2.FONT_HERSHEY_SIMPLEX, 0.38, (120, 120, 120), 1)


def main():
    print("\n" + "=" * 55)
    print("  VANI — ASL Data Collection Tool")
    print("=" * 55)
    print(f"  Dataset: {DATASET_PATH}")

    # Initialize CSV
    is_new = init_csv(DATASET_PATH)
    label_counts = count_samples(DATASET_PATH)

    if is_new:
        print("  Created new dataset.csv")
    else:
        total = sum(label_counts.values())
        print(f"  Existing dataset: {total} samples across {len(label_counts)} labels")

    print("\n  Controls:")
    print("    A-Z, 0-9  → Record landmarks with that label")
    print("    SPACE      → Pause / resume")
    print("    Q / ESC    → Quit")
    print("=" * 55 + "\n")

    # Open webcam
    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        print("ERROR: Cannot open webcam!")
        sys.exit(1)

    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)
    cap.set(cv2.CAP_PROP_FPS, 30)

    paused = False
    current_label = None
    label_flash_time = 0
    fps = 0
    frame_count = 0
    fps_start = time.time()

    with mp_hands.Hands(
        static_image_mode=False,
        max_num_hands=1,
        min_detection_confidence=0.6,
        min_tracking_confidence=0.6,
    ) as hands:

        print("Webcam opened. Show your hand and press keys to collect data.\n")

        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                print("Failed to read frame.")
                break

            # Flip horizontally for mirror effect
            frame = cv2.flip(frame, 1)

            # FPS calculation
            frame_count += 1
            elapsed = time.time() - fps_start
            if elapsed >= 1.0:
                fps = int(frame_count / elapsed)
                frame_count = 0
                fps_start = time.time()

            # Process with MediaPipe
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            rgb.flags.writeable = False
            results = hands.process(rgb)
            rgb.flags.writeable = True

            hand_detected = False
            landmarks = None

            if results.multi_hand_landmarks:
                hand_detected = True
                hand_landmarks = results.multi_hand_landmarks[0]
                landmarks = hand_landmarks.landmark

                # Draw hand skeleton
                mp_drawing.draw_landmarks(
                    frame,
                    hand_landmarks,
                    mp_hands.HAND_CONNECTIONS,
                    mp_styles.get_default_hand_landmarks_style(),
                    mp_styles.get_default_hand_connections_style(),
                )

            # Clear label flash after 0.5s
            if current_label and (time.time() - label_flash_time > 0.5):
                current_label = None

            # Draw HUD
            draw_hud(frame, label_counts, current_label, paused, hand_detected, fps)

            # Show frame
            cv2.imshow(WINDOW_NAME, frame)

            # Handle key presses
            key = cv2.waitKey(1) & 0xFF

            if key == 27 or key == ord("q") or key == ord("Q"):  # ESC or Q
                break

            if key == ord(" "):  # Space → toggle pause
                paused = not paused
                print(f"{'⏸ Paused' if paused else '▶ Resumed'}")
                continue

            if paused:
                continue

            # Check for label key (A-Z, 0-9)
            label = None
            if 65 <= key <= 90:  # A-Z uppercase
                label = chr(key)
            elif 97 <= key <= 122:  # a-z lowercase → treat as uppercase
                label = chr(key - 32)
            elif 48 <= key <= 57:  # 0-9
                label = chr(key)

            if label and hand_detected and landmarks:
                append_sample(DATASET_PATH, landmarks, label)
                label_counts[label] = label_counts.get(label, 0) + 1
                current_label = label
                label_flash_time = time.time()
                total = sum(label_counts.values())
                print(f"  ✓ Saved '{label}' — {label_counts[label]} samples (total: {total})")

            elif label and not hand_detected:
                print(f"  ✗ No hand detected — cannot save '{label}'")

    cap.release()
    cv2.destroyAllWindows()

    total = sum(label_counts.values())
    print(f"\n{'=' * 55}")
    print(f"  Collection complete: {total} samples in {DATASET_PATH.name}")
    print(f"  Labels: {dict(sorted(label_counts.items()))}")
    print(f"{'=' * 55}\n")


if __name__ == "__main__":
    main()
