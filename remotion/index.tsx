import { Composition, registerRoot } from "remotion";
import { defaultProps, HairComparison } from "./Composition";

function RemotionRoot() {
  return (
    <Composition
      id="HairComparison"
      component={HairComparison}
      durationInFrames={90}
      fps={30}
      width={1080}
      height={720}
      defaultProps={defaultProps}
    />
  );
}

registerRoot(RemotionRoot);
