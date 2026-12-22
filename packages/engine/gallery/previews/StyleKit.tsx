import { BigWords, Callout, IsoScene, LowerThird, Sketch, SpeechBubble, Stage, Steps, useStyle } from "@motionstudio/engine";

export const Isometric = () => {
  const { palette } = useStyle();
  return (
    <Stage>
      <IsoScene
        x={960} y={330} tile={120}
        blocks={[
          { place: [0, 0], size: [2, 2, 2.2], color: palette.series[0], windows: 4 },
          { place: [3, 0], size: [1, 1, 1.4], at: 0.15 },
          { place: [0, 3], size: [1.5, 1, 0.8], color: palette.series[1], at: 0.3, windows: 1 },
          { place: [3, 3], size: [1, 1, 0.5], color: palette.series[2], at: 0.45 },
        ]}
        links={[{ route: [[2, 1.6], [3.5, 1.6], [3.5, 3]], at: 0.2, every: 1.2 }, { route: [[0.8, 2], [0.8, 3]], at: 0.2 }]}
      />
    </Stage>
  );
};

export const SketchPreview = () => {
  const { palette } = useStyle();
  return (
    <Stage>
      <Sketch
        duration={2.6}
        strokes={[
          { d: "M 660 780 V 500 H 1060 V 780 Z", fill: palette.series[1] },
          { d: "M 620 500 L 860 300 L 1100 500 Z", fill: palette.accent },
          { d: "M 810 780 V 630 H 910 V 780" },
          { d: "M 400 780 Q 900 800 1500 770" },
          { d: "M 1300 770 V 560" },
          { d: "M 1300 600 C 1130 600 1160 400 1300 400 C 1440 400 1470 600 1300 600 Z", fill: palette.series[3] },
        ]}
      />
    </Stage>
  );
};

export const BigWordsPreview = () => (
  <>
    <Stage />
    <BigWords at={0} accent={[1]}>{"Short words\nshout\nlong ones only talk"}</BigWords>
  </>
);

export const Labels = () => {
  const { palette } = useStyle();
  return (
    <>
      <Stage>
        <circle cx={480} cy={420} r={170} fill={palette.series[0]} />
        <circle cx={520} cy={390} r={58} fill={palette.accent} />
        <Callout x={520} y={390} at={0.1}>{"Nucleus\nholds the DNA"}</Callout>
      </Stage>
      <Steps x={1130} y={380} width={700} at={-0.4} items={["Boil the water", "Add the tea", "Wait"]} />
      <SpeechBubble x={1240} y={930} at={0.1}>{"It worked\nyesterday."}</SpeechBubble>
      <LowerThird title="Ada Lovelace" detail="Mathematician, 1815 to 1852" at={0} />
    </>
  );
};
