declare name "defeated-ghost-out";
declare description "a last sigh";
declare duration "2";

import("sfx.lib");


process(t) = (sfx.voice.vowel_morph(4, 5, 200, t) * sfx.env.decay(3, t) : sfx.fx.reverb(0.9, 0.3)) * 1.0521 * sfx.env.fadeio(0.005, 0.1, t);
