"""The look of the About page: how the separate lights are mixed and developed. src/lib/about/glsl.ts does the same sum
in the browser, so the still pictures and the live scene match. Change both together."""
import numpy as np
PURPLE = (.275, .0076, .98)        # the strips as they glow in the real room: strips(HOME_TINT) in src/lib/about/
INSET = np.array([[.842479062253094, .0423282422610123, .0423756549057051], [.0784335999999992, .878468636469772, .0784336], [.0792237451477643, .0791661274605434, .879142973793104]]).T
OUTSET = np.array([[1.19687900512017, -.0528968517574562, -.0529716355144438], [-.0980208811401368, 1.15190312990417, -.0980434501171241], [-.0990297440797205, -.0989611768448433, 1.15107367264116]]).T
def develop(x, exposure=1., contrast=1.18, saturation=1.12):
    """AgX, by its usual polynomial fit, with a little more contrast and colour."""
    x = np.maximum(np.asarray(x, np.float32) * exposure, 1e-10) @ INSET.T; x = np.clip((np.log2(np.maximum(x, 1e-10)) + 12.47393) / (4.026069 + 12.47393), 0, 1); x2 = x * x; x4 = x2 * x2
    x = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232
    x = np.maximum(x, 0) ** contrast; l = (x @ np.array([.2126, .7152, .0722], np.float32))[..., None]; x = l + (x - l) * saturation
    return np.clip(x @ OUTSET.T, 0, 1)      # already display values
MIX = {     # day, sun, strips, screens, lamp, exposure
    'night': (.030, 0., 1.0, 1.0, 0., 2.1), 'day': (1.0, 1.0, .22, 1.15, 0., 1.25), 'late': (.020, 0., .10, .8, 1.0, 2.1),     # LIGHTS_ON in src/lib/about/index.ts
    'dark': (.030, 0., 0., 1.0, 0., 2.1), 'dawn': (1.0, 0., 0., 1.15, 0., 1.25),        # the same, just before the strips or the sun come on
}
def mix(parts, mode, tint=PURPLE, **k):
    v = {**dict(zip(('day', 'sun', 'led', 'glow', 'lamp', 'exposure'), MIX[mode])), **k}
    out = sum(parts[n] * v[n] * (np.array(tint, np.float32) if n == 'led' else 1) for n in ('day', 'sun', 'led', 'glow', 'lamp') if v[n] and n in parts)
    return develop(out, v['exposure'])
