// ================================================================
// core.cpp — Rule-Based Gesture Classification Engine for Project Vani
//
// Input:  Flat array of 42 floats [x0..x20, y0..y20] (normalized 0-1)
// Output: Pointer to a C-string naming the detected gesture
//
// MediaPipe Hand Landmark Indices:
//   0  = WRIST
//   1-4   = THUMB  (CMC, MCP, IP, TIP)
//   5-8   = INDEX  (MCP, PIP, DIP, TIP)
//   9-12  = MIDDLE (MCP, PIP, DIP, TIP)
//   13-16 = RING   (MCP, PIP, DIP, TIP)
//   17-20 = PINKY  (MCP, PIP, DIP, TIP)
//
// Coordinate system (MediaPipe):
//   x: 0 = left edge,  1 = right edge
//   y: 0 = top edge,   1 = bottom edge
//   → Finger "up" means tip.y < pip.y (lower y = higher on screen)
// ================================================================

#include <cmath>
#include <cstring>
#include <emscripten/emscripten.h>

// ── Landmark index constants ────────────────────────────
constexpr int WRIST      = 0;

constexpr int THUMB_CMC  = 1;
constexpr int THUMB_MCP  = 2;
constexpr int THUMB_IP   = 3;
constexpr int THUMB_TIP  = 4;

constexpr int INDEX_MCP  = 5;
constexpr int INDEX_PIP  = 6;
constexpr int INDEX_DIP  = 7;
constexpr int INDEX_TIP  = 8;

constexpr int MIDDLE_MCP = 9;
constexpr int MIDDLE_PIP = 10;
constexpr int MIDDLE_DIP = 11;
constexpr int MIDDLE_TIP = 12;

constexpr int RING_MCP   = 13;
constexpr int RING_PIP   = 14;
constexpr int RING_DIP   = 15;
constexpr int RING_TIP   = 16;

constexpr int PINKY_MCP  = 17;
constexpr int PINKY_PIP  = 18;
constexpr int PINKY_DIP  = 19;
constexpr int PINKY_TIP  = 20;

// ── Static output buffer (avoids dynamic allocation) ────
static char result_buffer[64];

// ── Helper: Euclidean distance between two landmarks ────
static inline float dist(const float* lm, int a, int b) {
    float dx = lm[a] - lm[b];            // x coords: indices 0-20
    float dy = lm[a + 21] - lm[b + 21];  // y coords: indices 21-41
    return std::sqrt(dx * dx + dy * dy);
}

// ── Helper: Get x coordinate of a landmark ──────────────
static inline float lm_x(const float* lm, int idx) {
    return lm[idx];
}

// ── Helper: Get y coordinate of a landmark ──────────────
static inline float lm_y(const float* lm, int idx) {
    return lm[idx + 21];
}

// ── Finger extension checks ─────────────────────────────
// A finger is "extended" if the tip is above (lower y) the PIP joint.
// For the thumb, we use a lateral (x-distance) heuristic instead,
// since thumbs move sideways rather than vertically.

static bool is_thumb_extended(const float* lm) {
    // Thumb extended = tip is further from palm center than IP joint
    // We compare x-distances from the wrist to determine lateral extension
    float tip_dist  = std::fabs(lm_x(lm, THUMB_TIP) - lm_x(lm, THUMB_MCP));
    float ip_dist   = std::fabs(lm_x(lm, THUMB_IP)  - lm_x(lm, THUMB_MCP));
    return tip_dist > ip_dist;
}

static bool is_index_extended(const float* lm) {
    return lm_y(lm, INDEX_TIP) < lm_y(lm, INDEX_PIP);
}

static bool is_middle_extended(const float* lm) {
    return lm_y(lm, MIDDLE_TIP) < lm_y(lm, MIDDLE_PIP);
}

static bool is_ring_extended(const float* lm) {
    return lm_y(lm, RING_TIP) < lm_y(lm, RING_PIP);
}

static bool is_pinky_extended(const float* lm) {
    return lm_y(lm, PINKY_TIP) < lm_y(lm, PINKY_PIP);
}

// ── Core classification logic ───────────────────────────
static const char* classify(const float* landmarks) {
    bool thumb  = is_thumb_extended(landmarks);
    bool index  = is_index_extended(landmarks);
    bool middle = is_middle_extended(landmarks);
    bool ring   = is_ring_extended(landmarks);
    bool pinky  = is_pinky_extended(landmarks);

    int extended_count = (int)thumb + (int)index + (int)middle
                       + (int)ring  + (int)pinky;

    // ── Open Palm: all 5 fingers extended ────────────────
    if (extended_count == 5) {
        return "Open Palm";
    }

    // ── Closed Fist: no fingers extended ─────────────────
    if (extended_count == 0) {
        return "Closed Fist";
    }

    // ── Peace Sign / Victory: index + middle only ────────
    if (index && middle && !ring && !pinky && !thumb) {
        return "Peace Sign";
    }

    // ── Thumbs Up: only thumb extended ───────────────────
    if (thumb && !index && !middle && !ring && !pinky) {
        // Additional check: wrist should be below (higher y) the thumb tip
        // to confirm the hand is in an upright "thumbs up" pose
        if (lm_y(landmarks, WRIST) > lm_y(landmarks, THUMB_TIP)) {
            return "Thumbs Up";
        }
        return "Thumbs Up";
    }

    // ── Pointing: only index finger extended ─────────────
    if (index && !middle && !ring && !pinky) {
        return "Pointing";
    }

    // ── Rock On / Horns: index + pinky extended ──────────
    if (index && pinky && !middle && !ring) {
        return "Rock On";
    }

    // ── Three: index + middle + ring extended ────────────
    if (index && middle && ring && !pinky && !thumb) {
        return "Three";
    }

    // ── Four: all except thumb ───────────────────────────
    if (!thumb && index && middle && ring && pinky) {
        return "Four";
    }

    // ── Call Me / Shaka: thumb + pinky extended ──────────
    if (thumb && pinky && !index && !middle && !ring) {
        return "Call Me";
    }

    // ── Fallback ─────────────────────────────────────────
    return "Unknown";
}

// ================================================================
// Exported WASM function
//
// Parameters:
//   landmarks — pointer to a float array of size 42
//               [x0, x1, ..., x20, y0, y1, ..., y20]
//   size      — number of floats (expected: 42)
//
// Returns:
//   Pointer to a null-terminated C string with the gesture name
// ================================================================
extern "C" {

EMSCRIPTEN_KEEPALIVE
const char* predict_gesture(float* landmarks, int size) {
    if (!landmarks || size < 42) {
        std::strcpy(result_buffer, "Error: Invalid input");
        return result_buffer;
    }

    const char* gesture = classify(landmarks);
    std::strncpy(result_buffer, gesture, sizeof(result_buffer) - 1);
    result_buffer[sizeof(result_buffer) - 1] = '\0';

    return result_buffer;
}

// Keep add_coordinates for backward compat / bridge testing
EMSCRIPTEN_KEEPALIVE
int add_coordinates(int x, int y) {
    return x + y;
}

} // extern "C"
