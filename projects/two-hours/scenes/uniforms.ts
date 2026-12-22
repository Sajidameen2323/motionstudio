/** Hands this frame's values to a shader. They are read when the frame is drawn, right after this. */
export const setUniforms = (uniforms: Record<string, { value: unknown }>, values: Record<string, unknown>) => {
  for (const [name, value] of Object.entries(values)) { const uniform = uniforms[name]; if (uniform) uniform.value = value; }
};
