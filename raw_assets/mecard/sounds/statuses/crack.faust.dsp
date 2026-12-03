declare name "crack";
declare description "a dull knock then a dry split";
declare duration "0.35";

import("sfx.lib");

knock(t) = sfx.perc.tom(90, t) * 0.5;
split(t) = (no.noises(2, 1) * (sfx.noise.crackle(0.05) != 0) : fi.resonbp(2600, 2, 1)) * sfx.env.decay(10, t) * 1.5;

process(t) = knock(t) + split(t) * (t > 0.05);
