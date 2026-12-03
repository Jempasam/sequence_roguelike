declare name "party-chatter-loop";
declare description "a chatter, to loop";
declare duration "3";
declare fade "0";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);


process(t) = (sfx.voice.babble(8, seed, 180, 5, t) * 0.8) * 1.0048 * 1;
