# يرسم صور باركود متل يلي بتصير بالمحل، ليجرّبها فحص أندرويد. اسم الملف بيبدأ بالرقم الصحيح
import os, barcode
from barcode.writer import ImageWriter
from PIL import Image, ImageFilter, ImageEnhance
os.makedirs('bc', exist_ok=True)
def label(code, kind='ean13'):
    return barcode.get(kind, code, writer=ImageWriter()).render({'module_width': .3, 'module_height': 11, 'font_size': 8, 'text_distance': 3.5}).convert('RGB')
def scene(name, code, angle=0, w=430, at=(.5, .5), dim=1, blur=0, kind='ean13', size=(1080, 1920)):
    l = label(code, kind); l = l.resize((w, int(l.height * w / l.width)), Image.LANCZOS)
    m = Image.new('L', l.size, 255).rotate(angle, expand=True, resample=Image.BICUBIC); l = l.rotate(angle, expand=True, resample=Image.BICUBIC)
    s = Image.new('RGB', size, (28, 78, 48)); s.paste(l, (int(size[0] * at[0] - l.width / 2), int(size[1] * at[1] - l.height / 2)), m)
    if blur: s = s.filter(ImageFilter.GaussianBlur(blur))
    ImageEnhance.Brightness(s).enhance(dim).save(f'bc/{code}_{name}.png')
T = '4791038235095'
scene('straight', T); scene('upside', T, 187); scene('tilt', T, -12, at=(.55, .62)); scene('side', T, 90); scene('diag', T, 40)
scene('low', T, 186, at=(.4, .8), dim=.35); scene('blur', T, 5, blur=2.2); scene('far', T, 8, w=260)

scene('ean8', '96385074', 170, kind='ean8', w=330)
for i, a in enumerate((172, 193, -22, 25, 60, 205)): scene(f'any{i}', T, a, w=360 + 40 * i, at=(.45 + .02 * i, .42 + .03 * i))
Image.new('RGB', (1080, 1920), (90, 60, 40)).save('bc/none_empty.png')
