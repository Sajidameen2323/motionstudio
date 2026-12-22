import { createRoot } from "@motionstudio/engine";
import { registerRoot } from "remotion";
import { video } from "./video";

registerRoot(createRoot(video));
