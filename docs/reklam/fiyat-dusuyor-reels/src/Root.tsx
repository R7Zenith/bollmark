import { Composition, Folder } from "remotion";
import { FiyatDusuyor, GuvenliAlanOnizleme, SURE } from "./FiyatDusuyor";

// Render edilen: FiyatDusuyor9x16, FiyatDusuyor4x5.
// "Onizleme" klasorundekiler yalniz Studio icin (kilavuz cizgileri), render edilmez.
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="FiyatDusuyor9x16" component={FiyatDusuyor} durationInFrames={SURE} fps={30} width={1080} height={1920} />
    <Composition id="FiyatDusuyor4x5" component={FiyatDusuyor} durationInFrames={SURE} fps={30} width={1080} height={1350} />
    <Folder name="Onizleme">
      <Composition id="GuvenliAlan9x16" component={GuvenliAlanOnizleme} durationInFrames={SURE} fps={30} width={1080} height={1920} />
      <Composition id="GuvenliAlan4x5" component={GuvenliAlanOnizleme} durationInFrames={SURE} fps={30} width={1080} height={1350} />
    </Folder>
  </>
);
