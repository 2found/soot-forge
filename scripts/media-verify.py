"""Check live-provider artifacts independently of the plugin's own replies."""
import hashlib
import json
from pathlib import Path
import sys
from docx import Document
from openpyxl import load_workbook
from pptx import Presentation
from pypdf import PdfReader
from PIL import Image

root = Path(sys.argv[1])
doc = Document(root/'result.docx')
assert doc.paragraphs[0].text == 'Báo cáo tiếng Việt'
assert doc.tables[0].cell(1,0).text == 'Máy chủ'
wb = load_workbook(root/'result.xlsx', data_only=False)
assert wb['Chi phí']['B4'].value == '=SUM(B2:B3)'
assert wb['Chi phí']['B3'].value == 450000
wb.close()
assert 'OmniVoice' in Presentation(root/'result.pptx').slides[0].shapes[1].text
assert '1.650.000' in PdfReader(root/'result.pdf').pages[0].extract_text()
assert 'Tổng ngân sách' in (root/'result-ocr.md').read_text()
with Image.open(root/'result-page.png') as image:
    image.load()
    assert len(image.convert('L').getcolors(image.width*image.height)) > 2
if '--office-ocr' in sys.argv[2:]:
    print('Verified real Soot Office documents, native OCR and decoded PDF render')
    sys.exit(0)
assert not (root/'denied-voice.wav').exists()
print(json.dumps({'verified':True,'files':[{ 'path':p.name,'bytes':p.stat().st_size,
    'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in root.iterdir() if p.is_file() and p.name.startswith('result')]}))
