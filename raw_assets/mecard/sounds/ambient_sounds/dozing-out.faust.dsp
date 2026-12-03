declare name "dozing-out";
declare description "a start out of sleep";
declare duration "0.6";

import("sfx.lib");


process(t) = (sfx.voice.squeak(500, t) * 0.6) * 2.0992 * sfx.env.fadeio(0.005, 0.1, t);
