"""Portable live-test fixture setup. Contains synthetic data and synthetic tone.

No plugin imports: Office artifacts must be authored by the real Soot tools.
"""
import io
import json
import math
from pathlib import Path
import shutil
import struct
import sys
import wave
from PIL import Image, ImageDraw, ImageFont

root = Path(sys.argv[1])
fonts = [Path('/System/Library/Fonts/Supplemental/Arial.ttf'), Path('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')]
font = next((f for f in fonts if f.is_file()), None)
if font is None:
    raise SystemExit('Local TrueType font required for Vietnamese fixtures')
def spec(name, data):
    (root/name).write_text(json.dumps(data, ensure_ascii=False, indent=2))

shutil.copyfile(font, root / 'font.ttf')
spec('word.json', {'title':'Báo cáo Soot Forge','blocks':[
    {'kind':'heading','text':'Báo cáo tiếng Việt','level':1},
    {'kind':'paragraph','runs':[{'text':'Ngân sách: ','bold':True},{'text':'1.650.000 đồng'}]},
    {'kind':'table','rows':[['Hạng mục','Chi phí'],['Máy chủ','1.200.000 đồng'],['Âm thanh','450.000 đồng']]}]})
spec('excel.json', {'sheets':[{'name':'Chi phí','freeze':'A2','widths':{'A':24,'B':18},'table':True,
    'rows':[['Hạng mục','VND'],['Máy chủ',1200000],['Âm thanh',450000],['Tổng',{'formula':'=SUM(B2:B3)'}]]}]})
spec('slides.json', {'slides':[{'title':'Soot Forge','bullets':['Office và PDF','OCR theo nhu cầu','Giọng đọc OmniVoice'],
                              'notes':'Tổng ngân sách kiểm thử: 1.650.000 đồng.'}]})
spec('pdf.json', {'title':'Báo cáo','font':'font.ttf','blocks':[
    {'kind':'heading','text':'Báo cáo Soot Forge'},
    {'kind':'paragraph','text':'Tổng ngân sách: 1.650.000 đồng. Tài liệu và giọng đọc tiếng Việt.'}]})
scan = Image.new('RGB',(900,300),'white')
draw = ImageDraw.Draw(scan); large = ImageFont.truetype(str(root/'font.ttf'),42)
draw.text((40,45),'Báo cáo Soot Forge',font=large,fill='black')
draw.text((40,135),'Tổng ngân sách: 1.650.000 đồng.',font=large,fill='black')
scan.save(root/'scan.png')
with wave.open(str(root/'fixture.wav'),'wb') as wav:
    wav.setnchannels(1);wav.setsampwidth(2);wav.setframerate(24000)
    wav.writeframes(b''.join(struct.pack('<h',round(3000*math.sin(2*math.pi*440*i/24000))) for i in range(24000)))
