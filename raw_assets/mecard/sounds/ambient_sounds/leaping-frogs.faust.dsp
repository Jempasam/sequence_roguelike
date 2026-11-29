declare name "leaping-frogs";
declare description "a toad hops: a croak and a splash";
declare duration "0.9";

import("sfx.lib");

croak(u) = sfx.life.frog(150, u) * 0.8;
plop(u) = sfx.water.drop(500, u) * 1.2;

process(t) = (sfx.sequence.seq2(croak, plop, t)) * 0.8751 * sfx.env.fadeio(0.005, 0.1, t);
