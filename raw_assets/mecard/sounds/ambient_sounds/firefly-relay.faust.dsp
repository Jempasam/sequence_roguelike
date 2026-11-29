declare name "firefly-relay";
declare description "a firefly goes from unit to unit: two small chimes";
declare duration "1";

import("sfx.lib");

chime(f, u) = sfx.inst.bell(f, u);

process(t) = (sfx.sequence.seq2(chime(2400), chime(3100), t) : sfx.fx.pan(sfx.env.lin(0.2, 0.8, t))) : (*(1.4691 * sfx.env.fadeio(0.005, 0.1, t)), *(1.4691 * sfx.env.fadeio(0.005, 0.1, t)));
