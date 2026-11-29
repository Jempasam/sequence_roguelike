declare name "pet-pat";
declare description "a small hand pats a pet: two soft pats and a squeak";
declare duration "0.8";

import("sfx.lib");

pat(u) = sfx.impact.cloth(0.3, u);
squeak(u) = sfx.voice.squeak(700, u) * 0.7;

process(t) = (sfx.sequence.seq3(pat, pat, squeak, t)) * 0.7981 * sfx.env.fadeio(0.005, 0.1, t);
