declare name "iron_shield";
declare description "a short iron clang";
declare duration "0.5";

import("sfx.lib");

process(t) = sfx.perc.clang(420, t) * 0.5;
