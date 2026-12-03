declare name "mine-cart-out";
declare description "the cart brakes with a squeal";
declare duration "1.2";

import("sfx.lib");


process(t) = (sfx.mech.creak(t) * 0.6 + sfx.impact.metal(500, 0.6, t) * 0.3) * 1.208 * sfx.env.fadeio(0.005, 0.1, t);
