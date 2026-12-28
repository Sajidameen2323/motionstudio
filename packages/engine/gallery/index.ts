import { createRoot, defineVideo, transitions, type StyleName, type TransitionName } from "@motionstudio/engine";
import type { ComponentType } from "react";
import { registerRoot } from "remotion";
import { GlitchPreview, Lighting, MotionBlurPreview, ParticlesPreview } from "./previews/AdvancedEffects";
import { AnimeAction, AnimeFigures, AnimeScene, AnimePlate, AnimePortraits } from "./previews/Anime";
import { Backdrops } from "./previews/Backdrops";
import { FootagePreview, Models } from "./previews/Blender";
import { CameraMove } from "./previews/CameraMove";
import { CaptionsPreview } from "./previews/CaptionsPreview";
import { Actions, Characters, Expressions, Gestures, Pictures } from "./previews/Characters";
import { ChartColumns, Charts } from "./previews/Charts";
import { Doings } from "./previews/Doings";
import { EasingCurves } from "./previews/EasingCurves";
import { Effects } from "./previews/Effects";
import { EnvironmentsPreview, WeatherPreview } from "./previews/Environments";
import { Dawn, Evening, FigureCrowd, FigureMoves, Figures, Gloom, Interior, Morning, Night, Overcast } from "./previews/Figures";
import { FollowThrough } from "./previews/FollowThrough";
import { Objects } from "./previews/Objects";
import { Physics } from "./previews/Physics";
import { SquashStretch } from "./previews/SquashStretch";
import { StagePreview } from "./previews/StagePreview";
import { Artwork3DPreview, ArtworkPreview } from "./previews/Artwork";
import { BigWordsPreview, Isometric, Labels, SketchPreview } from "./previews/StyleKit";
import { StylesPreview } from "./previews/StylesPreview";
import { ThreeD, ThreeDLight } from "./previews/ThreeD";
import { After, Before } from "./previews/Transitions";
import { Typography } from "./previews/Typography";

/** One preview video. Ids are referenced by `@preview` tags in the engine source. */
const preview = (id: string, component: ComponentType, style: StyleName = "minimal-vector") =>
  defineVideo({ id, style, scenes: [{ id: "preview", seconds: 2, component }] });

/** Every transition in turn, between the same two scenes. */
const overlapping = (Object.keys(transitions) as TransitionName[]).filter((type) => transitions[type]);
const transitionReel = defineVideo({
  id: "transitions",
  style: "minimal-vector",
  scenes: [...overlapping, null].map((type, index) => ({
    id: `part-${index + 1}`,
    seconds: 2,
    component: index % 2 === 0 ? Before : After,
    ...(type ? { transitionOut: { type, duration: 0.8 } } : {}),
  })),
});

const captions = defineVideo({
  id: "captions",
  style: "cartoon",
  captions: true,
  scenes: [
    { id: "jump", seconds: 2.5, component: CaptionsPreview, narration: "It jumps when the word jumps." },
  ],
});

/** One scene for each light. */
const lights = defineVideo({
  id: "film-lights",
  style: "cinematic",
  scenes: Object.entries({ dawn: Dawn, morning: Morning, overcast: Overcast, interior: Interior, evening: Evening, gloom: Gloom, night: Night })
    .map(([id, component]) => ({ id, seconds: 1.4, component, narration: `Light: ${id}.`, ...(id === "night" ? {} : { transitionOut: { type: "cut" as const } }) })),
});

const pictures = defineVideo({
  id: "pictures",
  style: "cartoon",
  scenes: [{ id: "preview", seconds: 2, component: Pictures, narration: "Hello, I am a picture." }],
});

registerRoot(
  createRoot(
    preview("easing-curves", EasingCurves),
    preview("doings", Doings, "cartoon"),
    preview("squash-stretch", SquashStretch),
    preview("follow-through", FollowThrough),
    preview("styles", StylesPreview),
    preview("stage", StagePreview),
    preview("typography", Typography),
    preview("objects", Objects),
    preview("camera", CameraMove),
    preview("effects", Effects),
    preview("particles", ParticlesPreview, "cartoon"),
    preview("lighting", Lighting),
    preview("glitch", GlitchPreview),
    preview("motion-blur", MotionBlurPreview),
    preview("physics", Physics),
    preview("three-d", ThreeD),
    preview("three-d-light", ThreeDLight),
  preview("model", Models),
  preview("footage", FootagePreview),
    preview("figures", Figures, "cinematic"),
    preview("figure-moves", FigureMoves, "cinematic"),
    preview("figure-crowd", FigureCrowd, "cinematic"),
    lights,
    preview("environments", EnvironmentsPreview, "cartoon"),
    preview("weather", WeatherPreview, "cartoon"),
    preview("charts", Charts, "infographic"),
    preview("chart-columns", ChartColumns, "cartoon"),
    preview("isometric", Isometric, "isometric"),
    preview("artwork", ArtworkPreview),
    preview("artwork-3d", Artwork3DPreview),
    preview("sketch", SketchPreview, "whiteboard"),
    preview("big-words", BigWordsPreview, "kinetic"),
    preview("labels", Labels, "cinematic"),
    preview("backdrops", Backdrops),
    preview("characters", Characters, "cartoon"),
    preview("expressions", Expressions, "cartoon"),
    preview("gestures", Gestures, "cartoon"),
    preview("actions", Actions, "cartoon"),
    preview("anime", AnimeScene, "anime"),
    preview("anime-figures", AnimeFigures, "anime"),
    preview("anime-portraits", AnimePortraits, "anime"),
    preview("anime-action", AnimeAction, "anime"),
    preview("anime-plate", AnimePlate, "anime"),
    pictures,
    captions,
    transitionReel,
  ),
);
