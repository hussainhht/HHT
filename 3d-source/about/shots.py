"""The six camera positions of the About page. Shared by the renders and, through pack.py, by the website.

Frontal shots are framed like an architect's elevation: the camera looks straight at the desk wall and the lens is
shifted, so nothing converges. They are given as the rectangle they show on a plane parallel to that wall.
The others are given as position, target, vertical field of view and lens shift. All leave a calm side for text."""
import math
import bpy
from mathutils import Vector
ASPECT = 1.6
def frontal(pos, plane, x0, x1, z0):
    """Frame [x0, x1] at y = plane, its lower edge at z0."""
    d = plane - pos[1]; w = x1 - x0; h = w / ASPECT
    return dict(pos=pos, target=(pos[0], plane, pos[2]), tan=w / 2 / d, shift=(((x0 + x1) / 2 - pos[0]) / w, (z0 + h / 2 - pos[2]) / w))
def aimed(pos, target, vfov, shift=(0, 0), stop=0., focus=None):
    return dict(pos=pos, target=target, tan=math.tan(math.radians(vfov) / 2) * ASPECT, shift=shift, stop=stop, focus=focus)
SHOTS = {
    'wide': frontal((1.75, -.90, 1.30), 3.60, -.62, 3.18, .10),
    'desk': frontal((1.30, 1.92, 1.24), 3.33, .72, 2.10, .625),
    'tablet': aimed((1.47, 2.56, 1.10), (1.47, 3.08, .815), 37, (.035, 0), 1.5, (1.36, 3.06, .85)),
    'reboot': aimed((.17, 2.93, 1.03), (.80, 3.24, .965), 38, (.10, 0), 2.8, (.66, 3.22, 1.00)),
    'name': aimed((1.70, 2.74, 1.02), (1.68, 3.2, .80), 33, (.06, 0), 2.4, (1.60, 3.16, .77)),
    'shelf': aimed((1.10, 2.45, 1.50), (.20, 3.18, 1.36), 44, (.12, 0), 4., (.25, 3.2, 1.4)),
}
# Where the sun comes from in each shot, and where it lands: the light is set for every camera, as on a film set.
SUN = {
    'wide': ((3.02, .42, 2.36), (1.62, 3.6, 1.50)), 'desk': ((3.02, .42, 2.36), (1.62, 3.6, 1.42)), 'tablet': ((3.05, 1.75, 2.10), (1.62, 3.14, .76)),
    'reboot': ((1.15, .55, 2.25), (.62, 3.22, .92)), 'name': ((3.05, 1.85, 1.90), (1.66, 3.10, .76)), 'shelf': ((3.02, .95, 2.35), (.30, 3.30, 1.45)),
}
def camera(name, aspect=ASPECT):
    s = SHOTS[name]; d = bpy.data.cameras.new('about_' + name); d.sensor_fit = 'HORIZONTAL'; d.angle = 2 * math.atan(s['tan']); d.shift_x, d.shift_y = s['shift']
    d.clip_start = 1.02 if s['pos'][1] < 0 else .02      # the wide shot stands behind the wall that faces the desk
    o = bpy.data.objects.new('about_' + name, d); bpy.context.scene.collection.objects.link(o); o.location = s['pos']; o.rotation_euler = (Vector(s['target']) - Vector(s['pos'])).to_track_quat('-Z', 'Y').to_euler()
    if s.get('stop'): d.dof.use_dof = True; d.dof.aperture_fstop = s['stop'] ; d.dof.focus_distance = (Vector(s['focus']) - Vector(s['pos'])).dot((Vector(s['target']) - Vector(s['pos'])).normalized())
    return o
