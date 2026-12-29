import React from "react";
import { Composition, staticFile } from "remotion";
import { Short } from "./Short";
import { FPS, Props, Script, totalFrames } from "./timing";

export const Root: React.FC = () => (
  <Composition
    id="Short" component={Short} width={1080} height={1920} fps={FPS} durationInFrames={FPS}
    defaultProps={{ job: "" } as Props}
    calculateMetadata={async ({ props }) => {
      if (!props.job) return {};
      const script: Script = await fetch(staticFile(`jobs/${props.job}/props.json`)).then((r) => r.json());
      return { durationInFrames: totalFrames(script, FPS), props: { ...props, script } };
    }}
  />
);
