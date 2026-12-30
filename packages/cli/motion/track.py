"""Reads how one person moves in a clip and writes it as a motion for any character. Runs on this computer only.
Called by `ms motion` with the path of a job file: see packages/cli/src/motion.ts."""
import json
import sys
from itertools import product

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import BaseOptions, vision

NOSE, EARS = 0, (7, 8)
SHOULDERS, ELBOWS, WRISTS, HIPS, KNEES, ANKLES, HEELS, TOES = (11, 12), (13, 14), (15, 16), (23, 24), (25, 26), (27, 28), (29, 30), (31, 32)
BONES = [SHOULDERS, HIPS] + [(a[s], b[s]) for s in (0, 1) for a, b in ((SHOULDERS, ELBOWS), (ELBOWS, WRISTS), (SHOULDERS, HIPS), (HIPS, KNEES), (KNEES, ANKLES), (ANKLES, TOES))]
# BGR. The same names as in the engine: the hand that `holding={{ left }}` fills.
COLOURS = {"left": (0, 140, 255), "right": (255, 170, 0)}


def stop(message, **more):
    print(json.dumps({"error": message, **more}))
    sys.exit(0)


def read_frames(file, start, end):
    video = cv2.VideoCapture(file)
    if not video.isOpened():
        stop("The clip cannot be read. Use an .mp4 or .mov file.")
    fps = video.get(cv2.CAP_PROP_FPS) or 30
    length = video.get(cv2.CAP_PROP_FRAME_COUNT) / fps
    end = length if end is None else min(end, length)
    if end - start < 0.3:
        stop(f"The clip is {length:.1f} seconds long. Choose at least 0.3 seconds of it with --from and --to.")
    if end - start > 30:
        stop(f"That is {end - start:.0f} seconds. Take at most 30 seconds, with --from and --to.")
    every = max(1, round(fps / 60))
    frames, i = [], 0
    while True:
        ok = video.grab()
        if not ok or i / fps > end:
            break
        if i / fps >= start - 1e-6 and i % every == 0:
            ok, frame = video.retrieve()
            if ok:
                by = min(1, 1280 / max(frame.shape[:2]))
                frames.append(frame if by == 1 else cv2.resize(frame, None, fx=by, fy=by, interpolation=cv2.INTER_AREA))
        i += 1
    return frames, fps / every


def camera_path(frames):
    """Where each frame lies on the first one, from the background. People are a small part of it, and RANSAC leaves them out."""
    path, grey = [np.eye(3)], cv2.cvtColor(frames[0], cv2.COLOR_BGR2GRAY)
    for frame in frames[1:]:
        last, grey = grey, cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        points, step = cv2.goodFeaturesToTrack(last, 500, 0.01, 8), None
        if points is not None:
            moved, found, _ = cv2.calcOpticalFlowPyrLK(last, grey, points, None)
            good = found.ravel() == 1
            if good.sum() >= 12:
                step, _ = cv2.estimateAffinePartial2D(moved[good], points[good], ransacReprojThreshold=1.5)
        path.append(path[-1] @ (np.eye(3) if step is None else np.vstack([step, [0, 0, 1]])))
    return np.array(path)


def running(values, reach, share):
    return np.array([np.percentile(values[max(0, t - reach):t + reach + 1], share) for t in range(len(values))])


def climb_path(raw, path, fps):
    """For somebody who climbs. They come closer or go away, so every picture gets its own scale, from the length of their limbs.
    And the foot that carries tells better than the background how far the body has moved. Gives one matrix for each picture, 300 for a leg."""
    count = len(raw)
    span = lambda a, b: np.linalg.norm(raw[:, a, :2] - raw[:, b, :2], axis=1)
    legs = np.max([span(HIPS[s], KNEES[s]) + span(KNEES[s], ANKLES[s]) for s in (0, 1)], axis=0)
    size = running(legs, round(1.2 * fps), 88)
    size = smooth(size[:, None], np.ones(count), 0.5 * fps)[:, 0]
    hips = raw[:, HIPS, :2].mean(1)
    feet = [(raw[:, HEELS[s], :2] + raw[:, TOES[s], :2]) / 2 for s in (0, 1)]
    place = np.zeros((count, 2))
    for t in range(1, count):
        step = np.linalg.inv(path[t - 1]) @ path[t]
        moved = lambda at: ((step @ [*at[t], 1])[:2] - at[t - 1]) / size[t]
        speeds = [np.linalg.norm(moved(foot)) * fps for foot in feet]
        weights = [np.exp(-(speed / 0.45) ** 2) for speed in speeds]
        by_feet = [(foot[t - 1] - hips[t - 1]) / size[t - 1] - (foot[t] - hips[t]) / size[t] for foot in feet]
        place[t] = place[t - 1] + (weights[0] * by_feet[0] + weights[1] * by_feet[1] + 0.05 * moved(hips)) / (sum(weights) + 0.05)
    by = 300 / size
    return np.array([[[by[t], 0, 300 * place[t, 0] - by[t] * hips[t, 0]], [0, by[t], 300 * place[t, 1] - by[t] * hips[t, 1]], [0, 0, 1]] for t in range(count)])


def look(model, frame, x, y, size, border=cv2.BORDER_REPLICATE):
    """The people in a square of the picture, as 33 points of x, y, how surely each is seen, and x and z in the room, z away from the camera."""
    pad = int(size)
    wide = cv2.copyMakeBorder(frame, pad, pad, pad, pad, border)
    left, top = int(np.clip(x - size / 2, -pad, frame.shape[1])), int(np.clip(y - size / 2, -pad, frame.shape[0]))
    cut = cv2.resize(wide[top + pad:top + pad + int(size), left + pad:left + pad + int(size)], (640, 640), interpolation=cv2.INTER_CUBIC)
    seen = model.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(cut, cv2.COLOR_BGR2RGB)))
    return [np.array([[p.x * size + left, p.y * size + top, p.visibility, q.x, q.z] for p, q in zip(one, room)]) for one, room in zip(seen.pose_landmarks, seen.pose_world_landmarks)]


def middle(points):
    return points[list(HIPS), :2].mean(0)


def tall(points):
    return float(np.ptp(points[[NOSE, *ANKLES, *HEELS], 1]))


def everybody(model, frame, seated=False):
    """Small people are only found when the picture is looked at in pieces."""
    height, width = frame.shape[:2]
    # Of somebody behind a table only the upper body counts. The rest is a guess.
    body, parts = (slice(0, 25), SHOULDERS + ELBOWS) if seated else (slice(0, 33), SHOULDERS + HIPS + KNEES + ANKLES)
    found = []
    # In a small piece of the picture an arm or a plate passes for somebody at a table.
    for size in (max(height, width), min(height, width)) if seated else (max(height, width), min(height, width) * 0.75, min(height, width) * 0.5):
        if seated and found:
            break
        across = [width / 2] if size >= width else np.arange(size / 2, width - size / 2 + size * 0.4, size * 0.4)
        down = [height / 2] if size >= height else np.arange(size / 2, height - size / 2 + size * 0.4, size * 0.4)
        for x, y in product(across, down):
            for one in look(model, frame, x, y, size):
                inside = ((one[body, 0] > 0) & (one[body, 0] < width) & (one[body, 1] > 0) & (one[body, 1] < height)).mean()
                sure = float(one[list(parts), 2].mean())
                if tall(one) > height * 0.08 and inside > 0.85 and sure > 0.5:
                    found.append((sure, one))
    people = []
    for sure, one in sorted(found, key=lambda each: -each[0]):
        if seated:
            chest, wide = lambda each: each[list(SHOULDERS), :2].mean(0), lambda each: np.linalg.norm(each[SHOULDERS[0], :2] - each[SHOULDERS[1], :2])
            fresh = all(np.linalg.norm(chest(one) - chest(other)) > 0.9 * max(wide(one), wide(other)) for other in people)
        else:
            fresh = all(np.linalg.norm(middle(one) - middle(other)) > 0.3 * max(tall(one), tall(other)) for other in people)
        if fresh:
            people.append(one)
    return sorted(people, key=lambda one: middle(one)[0])


def follow(model, frames, person, seated=False):
    if seated:
        # A square from above the head to the lap. Outside the picture it is black: smeared edges would pass for arms.
        points, last = [], person[list(SHOULDERS), :2].mean(0)
        size = 2.7 * np.linalg.norm(last - middle(person))
        for frame in frames:
            near = [one for one in look(model, frame, last[0], last[1] + 0.2 * size, size, cv2.BORDER_CONSTANT) if np.linalg.norm(one[list(SHOULDERS), :2].mean(0) - last) < size * 0.2]
            points.append(min(near, key=lambda one: np.linalg.norm(one[list(SHOULDERS), :2].mean(0) - last)) if near else None)
            if near:
                last = 0.5 * last + 0.5 * points[-1][list(SHOULDERS), :2].mean(0)
        return points
    points = []
    (x, y), size = (person[:, :2].min(0) + person[:, :2].max(0)) / 2, max(1.6 * tall(person), 90)
    last = middle(person)
    for frame in frames:
        near = [one for one in look(model, frame, x, y, size) if np.linalg.norm(middle(one) - last) < size * 0.28]
        if not near:
            points.append(None)
            continue
        one = min(near, key=lambda each: np.linalg.norm(middle(each) - last))
        low, high = one[:, :2].min(0), one[:, :2].max(0)
        x, y = 0.55 * np.array([x, y]) + 0.45 * (low + high) / 2
        size, last = 0.8 * size + 0.2 * max(90, 1.45 * max(high - low)), middle(one)
        points.append(one)
    return points


def untangle(points, sure, pairs):
    """Which leg is which when they pass each other: the choice that makes the smoothest way through all frames."""
    count = len(points)
    one, other = points[:, [a for a, _ in pairs]], points[:, [b for _, b in pairs]]
    ways = np.stack([np.concatenate([one, other], 1), np.concatenate([other, one], 1)], 1)
    size = np.percentile(np.linalg.norm(points[:, SHOULDERS[0]] - points[:, ANKLES[0]], axis=1), 80)
    cost = {state: 0.0 for state in product((0, 1), repeat=2)}
    back = []
    for t in range(2, count):
        fresh, came = {}, {}
        for before, now in product((0, 1), repeat=2):
            options = [(cost[(first, before)]
                        + np.minimum(np.linalg.norm(ways[t, now] - 2 * ways[t - 1, before] + ways[t - 2, first], axis=1), size * 0.17).sum()
                        + 0.5 * np.linalg.norm(ways[t, now] - ways[t - 1, before], axis=1).sum() + 0.002 * size * (now != 0), first) for first in (0, 1)]
            fresh[(before, now)], came[(before, now)] = min(options)
        cost = fresh
        back.append(came)
    before, now = min(cost, key=cost.get)
    chosen = [now, before]
    for came in reversed(back):
        first = came[(before, now)]
        chosen.append(first)
        before, now = first, before
    swapped = np.array(chosen[::-1][-count:])
    # Over the whole clip the reader is right more often than wrong.
    if swapped.mean() > 0.5:
        swapped = 1 - swapped
    for t in np.flatnonzero(swapped):
        for a, b in pairs:
            points[t, [a, b]] = points[t, [b, a]]
            sure[t, [a, b]] = sure[t, [b, a]]
    return int(swapped.sum())


def passes(points, sure, fps, leg):
    """Where both feet meet, a few frames do not tell whether they pass each other. A longer stretch does: each foot goes on as it came."""
    pairs, count, mended = [KNEES, ANKLES, HEELS, TOES], len(points), 0
    apart = np.linalg.norm(points[:, ANKLES[0]] - points[:, ANKLES[1]], axis=1) / leg
    reach = max(4, round(0.13 * fps))
    kernel = np.ones(3) / 3
    apart = np.convolve(np.pad(apart, 1, mode="edge"), kernel, "valid")
    meets = [t for t in range(reach, count - reach) if apart[t] < 0.3 and apart[t] == apart[t - reach:t + reach + 1].min()]

    turned = np.zeros(count, bool)

    def exchange(when):
        for t in np.flatnonzero(when):
            for a, b in pairs:
                points[t, [a, b]] = points[t, [b, a]]
                sure[t, [a, b]] = sure[t, [b, a]]

    def rough(track):
        near = np.arange(len(track)) - reach
        terms = np.c_[np.ones(len(near)), near, near ** 2, near ** 3]
        return np.abs(track - terms @ np.linalg.lstsq(terms, track, rcond=None)[0]).sum()

    for t in meets:
        window = slice(t - reach, t + reach + 1)
        keep = cross = 0.0
        for a, b in pairs[1:]:
            one, other = points[window, a], points[window, b]
            keep += rough(one) + rough(other)
            cross += rough(np.concatenate([one[:reach], other[reach:]])) + rough(np.concatenate([other[:reach], one[reach:]]))
        if cross < keep * 0.92:
            mended += 1
            turned[t:] ^= True
            exchange(np.arange(count) >= t)
    # The legs belong to the arms of the same side for most of the time, so the shorter part is the one that was wrong.
    if turned.mean() > 0.5:
        exchange(np.ones(count, bool))
    return mended


def smooth(track, sure, width):
    """A small parabola through the neighbours: takes the jitter out and leaves the extremes of a movement as large as they are."""
    count, reach, out = len(track), int(3 * width) + 2, np.empty_like(track)
    for t in range(count):
        near = np.arange(max(0, t - reach), min(count, t + reach + 1))
        weight = np.sqrt(np.exp(-0.5 * ((near - t) / width) ** 2) * (sure[near] + 0.02))[:, None]
        terms = np.c_[np.ones(len(near)), near - t, (near - t) ** 2]
        out[t] = np.linalg.lstsq(terms * weight, track[near] * weight, rcond=None)[0][0]
    return out


def as_seen(points, room, neck, hip, sides, lean, fps):
    """What a camera in front sees of a body that turns and bends: every length as short as it looks. Nothing is turned to a side to be shown."""
    count = len(points)
    calm = lambda values, seconds: smooth(np.c_[values], np.ones(count), max(1.5, seconds * fps))[:, 0]
    right, left = (np.array([pair[sides[name]] for pair in (SHOULDERS, HIPS, EARS)]) for name in ("right", "left"))
    # Where the line from one side of the body to the other points in the room.
    yaw = lambda pair: calm(np.degrees(np.unwrap(np.arctan2(room[:, right[pair], 1] - room[:, left[pair], 1], room[:, right[pair], 0] - room[:, left[pair], 0]))), 0.12)
    turn = np.clip((0.6 * yaw(0) + 0.4 * yaw(1)) / 90, -0.85, 0.85)
    head = np.clip(yaw(2) / 90, -0.95, 0.95)
    high = np.percentile(np.linalg.norm(neck - hip, axis=1), 88)
    # Hardly longer than wide, a trunk would be a line.
    up = np.maximum(hip[:, 1] - neck[:, 1], 0.2 * high)
    over = neck[:, 0] - hip[:, 0]
    lean = np.degrees(np.arctan2(over, up))
    def tipped(pair):
        line = points[:, right[pair]] - points[:, left[pair]]
        wide = np.abs(line[:, 0]) / np.percentile(np.abs(line[:, 0]), 85)
        # Seen from the side this line is a point, and goes with the body.
        sure = np.clip((wide - 0.25) / 0.35, 0, 1)
        return calm(np.degrees(np.arctan2(line[:, 1], np.maximum(np.abs(line[:, 0]), 1e-6))) * sure + (1 - sure) * lean * (0.5 if pair == 2 else 1), 0.05)
    shoulders = np.clip(tipped(0), np.maximum(-55, lean - 50), np.minimum(55, lean + 50))
    middle = points[:, EARS].mean(1) - neck
    far = np.percentile(np.linalg.norm(middle, axis=1), 80)
    skull = np.c_[calm(middle[:, 0], 0.05), calm(middle[:, 1], 0.05)] / far
    trunk = np.minimum(1.08, np.hypot(up, over) / high)
    # The nose goes down below the ears. Far down it is not seen any more, but then the whole trunk is bent.
    sinks = (points[:, NOSE, 1] - points[:, EARS].mean(1)[:, 1]) / far
    nod = np.clip(np.maximum(calm(sinks - np.percentile(sinks, 15), 0.12) / 0.32, 2.4 * (0.95 - calm(trunk, 0.1))), 0, 1.9)
    return {"turn": turn, "nod": nod, "trunk": np.c_[trunk, shoulders], "head": np.c_[head, tipped(2)], "skull": skull}, lean


def picture(frames, path, points, sides, file, seconds):
    """The clip with what was read drawn over it: the only way to know whether it is right."""
    count = len(frames)
    size = 1.25 * max(np.ptp(points[t, :, 1]) for t in range(count))
    tiles = []
    for t in np.unique(np.linspace(0, count - 1, 24).astype(int)):
        x, y = (points[t].min(0) + points[t].max(0)) / 2 - size / 2
        by = 320 / size
        tile = cv2.warpAffine(frames[t], (np.array([[by, 0, -x * by], [0, by, -y * by], [0, 0, 1]]) @ path[t])[:2], (320, 320), flags=cv2.INTER_CUBIC)
        dots = ((points[t] - [x, y]) * by).astype(int)
        for a, b in [bone for bone in BONES if max(bone) < len(points[t])]:
            colour = next((COLOURS[name] for name, s in sides.items() if a % 2 == b % 2 == (a % 2) and (a % 2 == 1) == (s == 0)), (255, 255, 255)) if a % 2 == b % 2 else (255, 255, 255)
            cv2.line(tile, tuple(map(int, dots[a])), tuple(map(int, dots[b])), colour, 3, cv2.LINE_AA)
        cv2.putText(tile, f"{seconds[t]:.2f}s", (8, 26), 0, 0.75, (0, 255, 255), 2, cv2.LINE_AA)
        tiles.append(tile)
    while len(tiles) % 6:
        tiles.append(np.zeros_like(tiles[0]))
    cv2.imwrite(file, np.vstack([np.hstack(tiles[i:i + 6]) for i in range(0, len(tiles), 6)]))


def main():
    with open(sys.argv[1], encoding="utf-8") as file:
        job = json.load(file)
    frames, fps = read_frames(job["clip"], job["from"], job.get("to"))
    job["shrunk"] = frames[0].shape[0] / cv2.VideoCapture(job["clip"]).get(cv2.CAP_PROP_FRAME_HEIGHT)
    with open(job["model"], "rb") as file:
        options = vision.PoseLandmarkerOptions(base_options=BaseOptions(model_asset_buffer=file.read()), running_mode=vision.RunningMode.IMAGE, num_poses=5, min_pose_detection_confidence=0.3)
    with vision.PoseLandmarker.create_from_options(options) as model:
        seated = bool(job.get("seated"))
        people = everybody(model, frames[0], seated)
        if not people:
            stop("Nobody was found in the first picture. Start at a moment when the whole person is seen, with --from.")
        who = job.get("who")
        if len(people) > 1 and who is None:
            shown = frames[0].copy()
            for i, one in enumerate(people):
                low, high = one[:, :2].min(0).astype(int), one[:, :2].max(0).astype(int)
                cv2.rectangle(shown, tuple(map(int, low - 6)), tuple(map(int, high + 6)), (0, 255, 255), 2)
                cv2.putText(shown, str(i + 1), (int(low[0]), int(low[1]) - 10), 0, 1.1, (0, 255, 255), 3, cv2.LINE_AA)
            cv2.imwrite(job["sheet"], shown)
            stop(f"There are {len(people)} people. Say which one with --who 1 to {len(people)}, from left to right.", look=job["sheet"])
        if who is not None and who > len(people):
            stop(f"There are only {len(people)} people in the first picture.")
        raw = follow(model, frames, people[(who or 1) - 1], seated)

    count = len(frames)
    there = np.array([one is not None for one in raw])
    if there.mean() < 0.6 or there.sum() < 6:
        stop(f"The person is seen in only {there.mean():.0%} of the pictures. Take a part in which nobody stands in front, with --from and --to.")
    # A size that jumps for a moment is not this body.
    sizes = np.interp(np.arange(count), np.flatnonzero(there), [np.ptp(raw[t][list(SHOULDERS + HIPS if seated else SHOULDERS + HIPS + KNEES + ANKLES), :2], axis=0).max() for t in np.flatnonzero(there)])
    usual = running(sizes, round(fps), 50)
    lost = ~there | (np.abs(sizes / usual - 1) > 0.35)
    # What comes just before and after is seldom right either.
    there = np.convolve(lost, np.ones(2 * round(0.1 * fps) + 1), "same") < 0.5
    if there.sum() < 6:
        stop("The person is not seen well enough. Take another part, with --from and --to.")
    path = camera_path(frames)
    time = np.arange(count)
    if job.get("climb"):
        whole = np.zeros((count, 33, 3))
        for j, k in product(range(33), (0, 1)):
            whole[:, j, k] = np.interp(time, time[there], [raw[t][j, k] for t in np.flatnonzero(there)])
        path = climb_path(whole, path, fps)
    points = np.zeros((count, 33, 2))
    sure = np.full((count, 33), 0.02)
    for t in np.flatnonzero(there):
        points[t] = (path[t] @ np.c_[raw[t][:, :2], np.ones(33)].T).T[:, :2]
        sure[t] = raw[t][:, 2]
    for j, k in product(range(33), (0, 1)):
        points[:, j, k] = np.interp(time, time[there], points[there, j, k])
    room = np.zeros((count, 33, 2))
    for j, k in product(range(33), (0, 1)):
        room[:, j, k] = np.interp(time, time[there], [raw[t][j, 3 + k] for t in np.flatnonzero(there)])
    crossed = 0 if seated else untangle(points, sure, [KNEES, ANKLES, HEELS, TOES]) + untangle(points, sure, [ELBOWS, WRISTS])
    size = np.percentile(np.linalg.norm(points[:, HIPS[0]] - points[:, KNEES[0]], axis=1) + np.linalg.norm(points[:, KNEES[0]] - points[:, ANKLES[0]], axis=1), 85)
    if not seated:
        crossed += passes(points, sure, fps, size)
    # Which way the person is turned: where the toes and the nose are.
    ahead = np.concatenate([(points[:, TOES[s], 0] - points[:, HEELS[s], 0]) / size for s in (0, 1)] + [(points[:, NOSE, 0] - points[:, EARS].mean(1)[:, 0]) / size * 2])
    way = {"left": -1, "right": 1, "front": 0}.get(job.get("facing") or ("front" if seated else None), int(np.sign(np.median(ahead))) if abs(np.median(ahead)) > 0.07 else 0)
    # Where somebody looked at the pictures and said where an arm is, that counts, and between two marks the way from one to the other.
    marked = job.get("marks") or {}
    of_picture = lambda side: int(np.median(points[:, SHOULDERS[1], 0] - points[:, SHOULDERS[0], 0]) < 0) ^ (side == "right")
    for side, marks in marked.items():
        s = of_picture(side)
        at = [int(np.clip(round((mark["at"] - job["from"]) * fps), 0, count - 1)) for mark in marks]
        span = np.arange(at[0], at[-1] + 1)
        for j, name in ((ELBOWS[s], "elbow"), (WRISTS[s], "wrist")):
            apart = np.array([(path[t] @ [*(np.array(mark[name]) * job["shrunk"]), 1])[:2] - points[t, SHOULDERS[s]] for t, mark in zip(at, marks)])
            for k in (0, 1):
                points[span, j, k] = points[span, SHOULDERS[s], k] + np.interp(span, at, apart[:, k])
            sure[span, j] = 1
    # Seen from the front, an arm behind the body is guessed anew in every picture. It goes from where it was last seen to where it is seen next.
    hidden = 0
    for s in (0, 1) if way == 0 else ():
        seen = np.minimum(sure[:, ELBOWS[s]], sure[:, WRISTS[s]]) > 0.5
        # A glimpse of a few pictures is seldom right.
        for run in np.split(time, np.flatnonzero(np.diff(seen)) + 1):
            if seen[run[0]] and len(run) < 0.15 * fps:
                seen[run] = False
        if 2 <= seen.sum() < count:
            hidden = max(hidden, float((~seen).mean()))
            for j, k in product((ELBOWS[s], WRISTS[s]), (0, 1)):
                apart = points[:, j, k] - points[:, SHOULDERS[s], k]
                points[:, j, k] = points[:, SHOULDERS[s], k] + np.interp(time, time[seen], apart[seen])
            sure[~seen, ELBOWS[s]] = sure[~seen, WRISTS[s]] = 0.5
    rate = fps / 60
    for j in range(33):
        points[:, j] = smooth(points[:, j], sure[:, j], max(1.0, rate * (4.0 if j in SHOULDERS + HIPS else 1.8 if j in ELBOWS + WRISTS else 3.0)))

    if seated:
        # Hips behind a table are guessed, and somebody who sits hardly moves them. What moves is the trunk above.
        for j in HIPS:
            points[:, j] = smooth(points[:, j], np.ones(count), 1.2 * fps)
    hip, neck = points[:, HIPS].mean(1), points[:, SHOULDERS].mean(1)
    long = lambda a, b: max(np.percentile(np.linalg.norm(points[:, a[s]] - points[:, b[s]], axis=1), 85) for s in (0, 1))
    leg, arm = long(HIPS, KNEES) + long(KNEES, ANKLES), long(SHOULDERS, ELBOWS) + long(ELBOWS, WRISTS)

    if seated:
        # The same measure without legs: they are 1.3 times as long as the trunk.
        leg = 1.3 * np.percentile(np.linalg.norm(neck - hip, axis=1), 88)
    if way == 0:
        first = int(np.median(points[:, SHOULDERS[1], 0] - points[:, SHOULDERS[0], 0]) < 0)
        sides = {"left": first, "right": 1 - first}
    else:
        # From the side the engine calls the far arm "left" in somebody who is turned left.
        near = int(sure[:, [SHOULDERS[1], ELBOWS[1], WRISTS[1]]].mean() > sure[:, [SHOULDERS[0], ELBOWS[0], WRISTS[0]]].mean())
        sides = {"left": 1 - near, "right": near} if way < 0 else {"left": near, "right": 1 - near}
    if job.get("swap"):
        sides = {"left": sides["right"], "right": sides["left"]}

    # The ground is where the lower foot stands. It comes down the picture when the person comes closer, and a jump leaves it.
    soles = [(points[:, HEELS[s]] + points[:, TOES[s]]) / 2 for s in (0, 1)]
    lowest = np.maximum(soles[0][:, 1], soles[1][:, 1])
    reach = max(2, round(0.45 * fps))
    ground = np.array([lowest[max(0, t - reach):t + reach + 1].max() for t in range(count)])
    lower = np.where((soles[0][:, 1] > soles[1][:, 1])[:, None], soles[0], soles[1])
    stands = np.linalg.norm(np.gradient(lower, axis=0), axis=1) * fps / leg < 0.9
    steps = [run for run in np.split(time, np.flatnonzero(np.diff(stands)) + 1) if stands[run[0]] and len(run) >= 0.05 * fps]
    # At the top of a jump both feet are still too, but far above the steps before and after it.
    height = [(run.mean(), np.median(lowest[run])) for run in steps]
    steps = [run for i, run in enumerate(steps) if not 0 < i < len(steps) - 1 or np.interp(height[i][0], [height[i - 1][0], height[i + 1][0]], [height[i - 1][1], height[i + 1][1]]) - height[i][1] < 0.1 * leg]
    if steps:
        run = np.concatenate(steps)
        ground = np.interp(time, run, lowest[run])
    ground = smooth(ground[:, None], np.ones(count), max(2, reach / 3))[:, 0]
    lean = np.degrees(np.arctan2(neck[:, 0] - hip[:, 0], hip[:, 1] - neck[:, 1]))
    views = {}
    if way == 0:
        views, lean = as_seen(points, room, neck, hip, sides, lean, fps)
    if job.get("climb"):
        ground = np.full(count, lowest[0])
    if seated:
        ground = np.full(count, np.median(hip[:, 1]))
    result = {"fps": round(fps, 3), "way": way, "lean": lean, "hip": np.c_[(hip[:, 0] - hip[0, 0]) / leg, (ground - hip[:, 1]) / leg]}
    if seated:
        result["seated"] = True
        for name, s in sides.items():
            result[name] = {"foot": np.zeros((count, 2)), "hand": (points[:, WRISTS[s]] - points[:, SHOULDERS[s]]) / arm, "elbow": (points[:, ELBOWS[s]] - points[:, SHOULDERS[s]]) / arm}
            if name not in (job.get("marks") or {}):
                # So close to the camera the knuckles are seen: which way the hand bends at the wrist.
                hand, fore = points[:, [18 - (1 - s), 20 - (1 - s)]].mean(1) - points[:, WRISTS[s]], points[:, WRISTS[s]] - points[:, ELBOWS[s]]
                bends = np.degrees(np.arctan2(fore[:, 0] * hand[:, 1] - fore[:, 1] * hand[:, 0], (fore * hand).sum(1)))
                clear = np.clip(np.linalg.norm(hand, axis=1) / (0.08 * arm), 0.02, 1) * np.clip(np.linalg.norm(fore, axis=1) / (0.2 * arm), 0.02, 1)
                result[name]["palm"] = np.clip(smooth(np.clip(bends, -60, 60)[:, None], clear, 0.05 * fps)[:, 0], -50, 50)
    for name, s in () if seated else sides.items():
        x, up = (soles[s][:, 0] - hip[0, 0]) / leg, np.maximum(0, (ground - soles[s][:, 1]) / leg)
        if job.get("climb"):
            up = (ground - soles[s][:, 1]) / leg
        speed = np.linalg.norm(np.gradient(soles[s], axis=0), axis=1) * fps / leg
        still = speed < 0.7 if job.get("climb") else (speed < 1.1) & (up < 0.22)
        soft = max(2, round(0.09 * fps))
        t = 0
        while t < count:
            if not still[t]:
                t += 1
                continue
            end = t
            while end + 1 < count and still[end + 1]:
                end += 1
            if end - t >= 0.06 * fps:
                # A foot that carries stays at one place of the ground. No camera path is good enough for that by itself.
                place, height = np.median(x[t:end + 1]), np.median(up[t:end + 1]) if job.get("climb") else 0
                for k in range(max(0, t - soft + 1), min(count, end + soft)):
                    share = 1 - max(0, t - k, k - end) / soft
                    share = share * share * (3 - 2 * share)
                    x[k] += (place - x[k]) * share
                    up[k] += (height - up[k]) * share
            t = end + 1
        lies = np.zeros(count)
        lies[still] = 1
        lies = np.clip(smooth(lies[:, None], np.ones(count), soft)[:, 0], 0, 1)
        sole = points[:, TOES[s]] - points[:, HEELS[s]]
        toes = np.clip(sole[:, 0] / np.percentile(np.linalg.norm(sole, axis=1), 90), -1, 1)
        result[name] = {"foot": np.c_[x, up], "hand": (points[:, WRISTS[s]] - points[:, SHOULDERS[s]]) / arm, "elbow": (points[:, ELBOWS[s]] - points[:, SHOULDERS[s]]) / arm}
        if way == 0:
            result[name].update(knee=(points[:, KNEES[s]] - points[:, HIPS[s]]) / leg, sole=np.c_[toes, lies])
    if job.get("climb"):
        # The height of the lower foot. Everything else is seen from there.
        rise = np.minimum(result["left"]["foot"][:, 1], result["right"]["foot"][:, 1])
        for part in (result["hip"], result["left"]["foot"], result["right"]["foot"]):
            part[:, 1] -= rise
        result["rise"] = rise
    result.update(views)
    rows = lambda values: np.round(values, 3).tolist()
    result = {key: rows(value) if isinstance(value, np.ndarray) else {k: rows(v) for k, v in value.items()} if isinstance(value, dict) else value for key, value in result.items()}
    with open(job["out"], "w", encoding="utf-8") as file:
        json.dump(result, file, separators=(",", ":"))
    seconds = job["from"] + time / fps
    picture(frames, path, points[:, :25] if seated else points, sides, job["sheet"], seconds)
    far = {name: float(np.ptp(np.array(result[name]["hand"])[:, 0]) + np.ptp(np.array(result[name]["hand"])[:, 1])) for name in sides}
    print(json.dumps({"seconds": round(count / fps, 2), "way": way, "missing": int((~there).sum()), "frames": count, "crossed": crossed, "hidden": round(hidden, 2), "busy": max(far, key=far.get), "steep": float(np.abs(result["lean"]).max()), "tall": round(leg / 0.47)}))


main()
