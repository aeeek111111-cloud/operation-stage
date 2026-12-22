/* Das A aus klarem Glas als Bild, einmal mit dem echten Shader gerechnet (takt/glasMaterial.ts). Für kleine Stellen und Geräte ohne 3D-Grafik.
   Kommt in ein <svg> mit den Maßen der Wortmarke, die Nadel zeichnet jeder selbst darüber. */
import bild from '../design/a-glas.webp';

export const GlasA = () => <image href={bild} x="292" y="-14" width="492" height="518.4" preserveAspectRatio="none" />;
