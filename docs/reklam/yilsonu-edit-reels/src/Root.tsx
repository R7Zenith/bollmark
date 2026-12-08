import { Composition, Folder } from "remotion";
import { Edit } from "./Edit";
import { SURE } from "./plan";

// Render edilen: YilsonuEdit9x16, YilsonuEdit4x5 (muzikli). Sessiz surumler render.mjs'de ses cikarilarak elde edilir.
// "Onizleme" klasorundekiler yalniz Studio icin, render edilmez.
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="YilsonuEdit9x16" component={Edit} durationInFrames={SURE} fps={30} width={1080} height={1920} defaultProps={{ ses: "muzik" as const }} />
    <Composition id="YilsonuEdit4x5" component={Edit} durationInFrames={SURE} fps={30} width={1080} height={1350} defaultProps={{ ses: "muzik" as const }} />
    <Folder name="Onizleme">
      <Composition id="Sessiz9x16" component={Edit} durationInFrames={SURE} fps={30} width={1080} height={1920} defaultProps={{ ses: "yok" as const }} />
      <Composition id="GuvenliAlan9x16" component={Edit} durationInFrames={SURE} fps={30} width={1080} height={1920} defaultProps={{ ses: "yok" as const, kilavuz: true }} />
    </Folder>
  </>
);
