declare name "dressing";
declare description "a soft cloth wrap and a small warm note";
declare duration "0.4";

import("sfx.lib");

wrap(t) = (no.pink_noise : fi.resonbp(1400, 1.2, 1)) * sfx.env.ad(0.2, t) * sfx.env.decay(3, t) * 6;
note(t) = sfx.osc.tri(660) * sfx.env.decay(7, t) * 0.25 * (t > 0.15);

process(t) = (wrap(t) * 0.5 + note(t) * 2) * 1.6 : sfx.fx.reverb(0.6, 0.15);
