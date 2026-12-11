// ============================================================================
// P.S Phone & iPad Stand — one sturdy desktop stand that holds BOTH.
//   * Wide 14 mm tablet slot (iPad, cased or bare) + 10 mm phone slot.
//   * Backrest at 70 deg from horizontal (20 deg back from vertical).
//   * Front lip + cable notch + cable channel so it charges while it stands.
//   * P.S logo debossed on the front face (ps_stamp — every P.S part is branded).
// Printed on Flashforge AD5X (220 mm build volume). Print flat, base down.
// No supports needed: the steepest overhang is the 70 deg backrest face.
// Slice: 0.24 mm layers, 2 perimeters, 12% gyroid infill, PLA 220/60 C.
// Source: OpenSCAD. STL is regenerated from this file — never edit STL by hand.
// ============================================================================

use <ps_logo_stamp.scad>

$fn = 48;

// --- Dimensions (mm) ---------------------------------------------------------
// World axes: X = width (left-right), Y = depth (front y=0 to back y=D),
// Z = up. The stand prints base-down, bottom at z=0.
W = 170;          // width — wide enough to hold a tablet steady
D = 100;          // depth — front to back
H = 82;           // max height at the back
BASE_TOP = 14;    // height of the flat shelf in front of the backrest
LIP_D = 8;        // front lip depth
LIP_H = 22;       // front lip top height
SLOPE_Y0 = 55;    // backrest slope starts here (y) at BASE_TOP
SLOPE_Y1 = 80;    // backrest slope ends here (y) at H
SLOPE_ANG = 70;   // backrest angle from horizontal (deg)

// Slope geometry: direction along the face, and length.
SLOPE_DY = SLOPE_Y1 - SLOPE_Y0;            // 25
SLOPE_DZ = H - BASE_TOP;                  // 68
SLOPE_LEN = sqrt(SLOPE_DY * SLOPE_DY + SLOPE_DZ * SLOPE_DZ); // ~72.5
// Unit vector along the slope face, in (y, z):
SLOPE_UY = SLOPE_DY / SLOPE_LEN;          // ~0.345
SLOPE_UZ = SLOPE_DZ / SLOPE_LEN;          // ~0.939

// --- Slots (distance s measured up the slope face from its bottom) -----------
PHONE_S = 18;     // phone slot centre, up the slope
PHONE_W = 10;     // phone slot width along the slope (fits a cased phone)
PHONE_D = 40;     // cut box depth (half goes into the body = 20 mm groove)
TABLET_S = 48;    // tablet slot centre, up the slope
TABLET_W = 14;    // tablet slot width along the slope (fits a cased iPad)
TABLET_D = 44;    // cut box depth (half goes into the body = 22 mm groove)

// --- Cable -------------------------------------------------------------------
CABLE_W = 12;     // cable notch / channel width
CABLE_X = 25;     // cable notch / channel centre (left side, clear of the logo)
CABLE_CH_Y1 = 50; // cable channel runs from the lip to here (just before the slope)

// Side-profile polygon, drawn in the X-Y plane as (depth, height).
module profile() {
    polygon(points = [
        [0, 0], [D, 0], [D, H], [SLOPE_Y1, H],
        [SLOPE_Y0, BASE_TOP], [LIP_D, BASE_TOP], [LIP_D, LIP_H], [0, LIP_H]
    ]);
}

// Body: extrude the profile (slab axes: x=depth, y=height, z=width) then
// rotate it into world axes (x=width, y=depth, z=height).
// Rz90 then Ry90 maps (depth, height, width) -> (width, depth, height).
module body() {
    rotate([0, 90, 0])
        rotate([0, 0, 90])
            linear_extrude(height = W)
                profile();
}

// One slot: a box centred on the slope face at distance s, rotated so its
// local Y runs up the slope and its local Z points into the body.
// rotate([70,0,0]) maps local +Y -> slope direction, local +Z -> inward.
module slot_cut(s, w, d) {
    y = SLOPE_Y0 + SLOPE_UY * s;
    z = BASE_TOP + SLOPE_UZ * s;
    translate([W / 2, y, z])
        rotate([SLOPE_ANG, 0, 0])
            cube([W + 2, w, d], center = true);
}

difference() {
    body();

    // --- Phone + tablet slots ---
    slot_cut(PHONE_S, PHONE_W, PHONE_D);
    slot_cut(TABLET_S, TABLET_W, TABLET_D);

    // --- Cable notch through the front lip (open at the top) ---
    translate([CABLE_X - CABLE_W / 2, -1, BASE_TOP])
        cube([CABLE_W, LIP_D + 2, LIP_H - BASE_TOP + 1]);

    // --- Cable channel across the flat shelf (3 mm deep) ---
    translate([CABLE_X - CABLE_W / 2, LIP_D, BASE_TOP - 3])
        cube([CABLE_W, CABLE_CH_Y1 - LIP_D, 3 + 0.5]);

    // --- P.S logo debossed on the front face (y = 0), upright, reads correctly
    // from the front. rotate([90,0,0]) puts the stamp's text upright on the
    // X-Z plane and its extrusion pointing out of the face; translating it
    // 0.8 mm into the part makes the cut a 0.8 mm recess from the face. ---
    translate([W / 2, 0.8, 11])
        rotate([90, 0, 0])
            ps_stamp(width = 32, depth = 0.8, mode = "deboss");
}
