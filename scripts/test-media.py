#!/usr/bin/env python3
"""Real file tests plus transport fixtures; no model claims.

Run with the prepared Office plugin interpreter. Missing dependencies or fonts
are prerequisites that fail, never silently skipped. Network fixtures
replace only service transport; production validation/receipts still execute.
"""
import base64
from contextlib import contextmanager
import hashlib
import importlib.util
import io
import json
import math
import os
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from unittest.mock import patch
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

REPO = Path(__file__).resolve().parent.parent
MODULES = {}
for plugin in ("office", "ocr", "tts"):
    spec = importlib.util.spec_from_file_location(plugin.replace("-", "_"), REPO / "plugins" / plugin / "tools/runner.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    MODULES[plugin] = module
office, ocr, tts = (MODULES[p] for p in ("office", "ocr", "tts"))
from common import ToolError, Uncertain


def font_file():
    candidates = [Path("/System/Library/Fonts/Supplemental/Arial.ttf"),
                  Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")]
    found = next((p for p in candidates if p.is_file()), None)
    if found is None:
        raise RuntimeError("Test needs a local TrueType font (Arial on macOS or DejaVu Sans on Linux)")
    return found


def wav_bytes(duration=.25):
    data = io.BytesIO()
    with wave.open(data, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(24000)
        w.writeframes(b"".join(struct.pack("<h", round(4000*math.sin(2*math.pi*440*i/24000)))
                              for i in range(round(duration*24000))))
    return data.getvalue()


@contextmanager
def service(responder):
    requests = []
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass
        def perform(self):
            raw = self.rfile.read(int(self.headers.get("Content-Length", "0")))
            requests.append((self.command, self.path, raw, dict(self.headers)))
            status, payload, headers = responder(requests[-1])
            self.send_response(status)
            for k, v in headers.items():
                self.send_header(k, v)
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
        do_GET = perform
        do_POST = perform
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}", requests
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


class MediaTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="forge-media-test-")
        self.root = Path(self.temp.name)
        self.env = patch.dict(os.environ, {"FILE_ROOT": str(self.root)})
        self.env.start()

    def tearDown(self):
        self.env.stop()
        self.temp.cleanup()

    def spec(self, value, name="spec.json"):
        (self.root / name).write_text(json.dumps(value, ensure_ascii=False))
        return name

    def font(self):
        shutil.copyfile(font_file(), self.root / "font.ttf")
        return "font.ttf"

    def pdf(self, name="source.pdf", text="Báo cáo tiếng Việt: một trăm hai mươi lăm triệu đồng."):
        spec = self.spec({"font": self.font(), "blocks": [{"kind": "paragraph", "text": text}]})
        office.compose({"format": "pdf", "spec": spec, "output": name})
        return name

    def test_path_boundary_traversal_absolute_hidden_and_symlink(self):
        outside = self.root.parent / "unrelated.txt"
        (self.root / "link").symlink_to(self.root.parent, target_is_directory=True)
        for value in ("../unrelated.txt", str(outside), ".private", "folder/../file", "link/unrelated.txt", "a//b"):
            with self.subTest(value=value), self.assertRaises(ToolError):
                office.path(value)

    def test_atomic_output_never_overwrites_and_cleans_failed_staging(self):
        (self.root / "existing.txt").write_text("original")
        with self.assertRaises(ToolError), office.output("existing.txt"):
            pass
        self.assertEqual((self.root / "existing.txt").read_text(), "original")
        with self.assertRaises(RuntimeError):
            with office.output("new.txt") as p:
                p.write_text("partial")
                raise RuntimeError("processing failed")
        self.assertFalse((self.root / "new.txt").exists())
        self.assertEqual(list(self.root.glob(".soot-*")), [])

    def test_public_envelope_wrapper_supports_forward_fields_and_rejects_mismatch(self):
        doc = self.spec({"blocks": [{"kind": "paragraph", "text": "Đúng hợp đồng"}]})
        call = {"api_version": "soot/v1", "hook": "tool.call", "soot": "test",
                "operation": "office_compose", "input": {"format": "docx", "spec": doc, "output": "out.docx"},
                "future_v1_field": {"allowed": True}}
        run = REPO / "plugins/office/tools/run"
        result = subprocess.run([str(run), "compose"], input=json.dumps(call), text=True, capture_output=True,
                                env={"FILE_ROOT": str(self.root), "PYTHON_EXECUTABLE": sys.executable})
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout)["path"], "out.docx")
        call["operation"] = "office_edit"
        result = subprocess.run([str(run), "compose"], input=json.dumps(call), text=True, capture_output=True,
                                env={"FILE_ROOT": str(self.root), "PYTHON_EXECUTABLE": sys.executable})
        self.assertEqual(result.returncode, 1)
        self.assertIn("operation mismatch", result.stderr)

    def test_word_round_trip_document_order_table_and_vietnamese(self):
        from docx import Document
        s = self.spec({"blocks": [{"kind": "heading", "text": "Tiếng Việt", "level": 1},
                                 {"kind": "table", "rows": [["Tên", "Số"], ["Ngọc Anh", 125]]},
                                 {"kind": "paragraph", "text": "Kết thúc"}]})
        result = office.compose({"format": "docx", "spec": s, "output": "report.docx"})
        self.assertEqual(result["sha256"], hashlib.sha256((self.root/"report.docx").read_bytes()).hexdigest())
        actual = office.inspect({"path": "report.docx", "limit": 2})
        self.assertEqual([i["kind"] for i in actual["items"]], ["paragraph", "table"])
        self.assertEqual(actual["items"][1]["rows"][1], ["Ngọc Anh", "125"])
        self.assertEqual(actual["next_start"], 2)
        self.assertEqual(office.inspect({"path": "report.docx", "start": 2})["items"][0]["text"], "Kết thúc")

    def test_word_split_run_replacement_preserves_surrounding_style_and_headers(self):
        from docx import Document
        d = Document()
        p = d.add_paragraph()
        p.add_run("Trước ").italic = True
        p.add_run("{{na").bold = True
        p.add_run("me}} sau").italic = True
        d.sections[0].header.paragraphs[0].text = "{{name}}"
        d.add_table(rows=1, cols=1).cell(0,0).text = "{{name}}"
        d.save(self.root / "template.docx")
        s = self.spec({"replacements": [{"find": "{{name}}", "replace": "Ngọc Anh", "expected": 3}]})
        result = office.edit({"path": "template.docx", "spec": s, "output": "edited.docx"})
        self.assertEqual(result["changes"], 3)
        edited = Document(self.root / "edited.docx")
        self.assertEqual(edited.paragraphs[0].text, "Trước Ngọc Anh sau")
        self.assertTrue(edited.paragraphs[0].runs[0].italic)
        self.assertTrue(edited.paragraphs[0].runs[1].bold)
        self.assertEqual(edited.sections[0].header.paragraphs[0].text, "Ngọc Anh")
        self.assertEqual(Document(self.root / "template.docx").paragraphs[0].text, "Trước {{name}} sau")

    def test_replacement_count_guard_publishes_no_output(self):
        from docx import Document
        d = Document(); d.add_paragraph("source"); d.save(self.root / "source.docx")
        s = self.spec({"replacements": [{"find": "missing", "replace": "x", "expected": 1}]})
        with self.assertRaises(ToolError):
            office.edit({"path": "source.docx", "output": "fail.docx", "spec": s})
        self.assertFalse((self.root / "fail.docx").exists())

    def test_word_linked_first_and_even_headers_edit_once_without_creating_headers(self):
        from docx import Document
        d = Document()
        d.add_paragraph("Body {{name}}")
        d.sections[0].header.paragraphs[0].text = "Header {{name}}"
        d.sections[0].first_page_header.paragraphs[0].text = "First {{name}}"
        d.sections[0].even_page_header.paragraphs[0].text = "Even {{name}}"
        d.add_section()
        d.save(self.root / "headers.docx")
        s = self.spec({"replacements":[{"find":"{{name}}", "replace":"Ngọc Anh", "expected":4}]})
        office.edit({"path":"headers.docx", "spec":s, "output":"edited.docx"})
        edited = Document(self.root/'edited.docx')
        self.assertEqual(edited.sections[1].header.paragraphs[0].text, "Header Ngọc Anh")
        self.assertTrue(edited.sections[0].footer.is_linked_to_previous)
        self.assertEqual(edited.sections[0].first_page_header.paragraphs[0].text, "First Ngọc Anh")
        self.assertEqual(edited.sections[0].even_page_header.paragraphs[0].text, "Even Ngọc Anh")

    def test_uppercase_extensions_keep_format_routing_and_copy_edit(self):
        s = self.spec({"blocks":[{"kind":"paragraph", "text":"{{name}}"}]})
        office.compose({"format":"docx", "spec":s, "output":"SOURCE.DOCX"})
        self.assertEqual(office.inspect({"path":"SOURCE.DOCX"})["format"], "docx")
        s = self.spec({"replacements":[{"find":"{{name}}", "replace":"Ngọc Anh", "expected":1}]})
        office.edit({"path":"SOURCE.DOCX", "spec":s, "output":"EDITED.DOCX"})
        self.assertEqual(office.inspect({"path":"EDITED.DOCX"})["items"][0]["text"], "Ngọc Anh")
        self.pdf(name="SOURCE.PDF")
        self.assertEqual(ocr.assess({"path":"SOURCE.PDF"})["pages"][0]["route"], "native-text")

    def test_excel_formulas_are_explicit_literal_injection_and_cached_values(self):
        s = self.spec({"sheets": [{"name": "Chi phí", "rows": [["Mục", "VND"], ["A", 125],
                         ["B", {"formula": "=SUM(B2:B2)"}], ["=HYPERLINK(\"x\")", "literal"]], "freeze": "A2"}]})
        office.compose({"format": "xlsx", "spec": s, "output": "report.xlsx"})
        from openpyxl import load_workbook
        w = load_workbook(self.root / "report.xlsx")
        self.assertEqual(w.active["B3"].data_type, "f")
        self.assertEqual(w.active["A4"].data_type, "s")
        self.assertEqual(w.active.freeze_panes, "A2")
        w.close()
        actual = office.inspect({"path": "report.xlsx", "range": "A2:B3", "data_only": True})
        self.assertEqual(actual["rows"][1][1], None)
        self.assertFalse(actual["formulas_evaluated"])

    def test_excel_cell_copy_and_range_limits(self):
        s = self.spec({"sheets": [{"name": "Data", "rows": [["Count"], [4]]}]})
        office.compose({"format": "xlsx", "spec": s, "output": "a.xlsx"})
        s = self.spec({"cells": [{"sheet": "Data", "cell": "A2", "value": 7, "bold": True}]})
        office.edit({"path": "a.xlsx", "spec": s, "output": "b.xlsx"})
        self.assertEqual(office.inspect({"path": "b.xlsx", "range": "A2:A2"})["rows"], [[7]])
        self.assertEqual(office.inspect({"path": "a.xlsx", "range": "A2:A2"})["rows"], [[4]])
        for rng in ("A1:XFD1000", "A:A", "A0:B1", "XFE1:XFE2"):
            with self.subTest(rng=rng), self.assertRaises(Exception):
                office.inspect({"path": "a.xlsx", "range": rng})

    def test_excel_external_formula_and_duplicate_sheet_rejected(self):
        for f in ('=WEBSERVICE("https://example.com")', "='[private.xlsx]Sheet1'!A1", '=cmd|"x"!A1'):
            with self.subTest(formula=f), self.assertRaises(ToolError):
                office.cell_value({"formula": f})
        s = self.spec({"sheets": [{"name": "Data", "rows": [[1]]}, {"name": "data", "rows": [[2]]}]})
        with self.assertRaises(ToolError):
            office.compose({"format": "xlsx", "spec": s, "output": "duplicate.xlsx"})
        self.assertFalse((self.root/"duplicate.xlsx").exists())

    def test_powerpoint_editable_slides_notes_and_edit(self):
        s = self.spec({"slides": [{"title": "Xin chào {{name}}", "bullets": ["Tài liệu có dấu"], "notes": "{{name}} trình bày"}]})
        office.compose({"format": "pptx", "spec": s, "output": "slides.pptx"})
        s = self.spec({"replacements": [{"find": "{{name}}", "replace": "Ngọc Anh", "expected": 2}]})
        office.edit({"path": "slides.pptx", "spec": s, "output": "edited.pptx"})
        slide = office.inspect({"path": "edited.pptx"})["slides"][0]
        self.assertIn("Ngọc Anh", slide["text"][0])
        self.assertIn("Ngọc Anh", slide["notes"])

    def test_pdf_create_extract_merge_select_rotate_and_render_actual_pixels(self):
        from pypdf import PdfReader
        from PIL import Image
        p = self.pdf()
        actual = office.inspect({"path": p})
        self.assertIn("Báo cáo tiếng Việt", actual["pages"][0]["text"])
        office.pdf_modify({"paths": [p,p], "output": "merged.pdf", "rotation": 90})
        doc = PdfReader(self.root / "merged.pdf")
        self.assertEqual(len(doc.pages), 2)
        self.assertEqual(doc.pages[0].rotation, 90)
        office.pdf_modify({"paths": ["merged.pdf"], "pages": [1], "output": "selected.pdf"})
        self.assertEqual(len(PdfReader(self.root / "selected.pdf").pages), 1)
        office.render({"path": "selected.pdf", "output": "page.png"})
        with Image.open(self.root / "page.png") as im:
            self.assertGreater(im.width, im.height)
            self.assertGreater(len(im.convert("L").getcolors(im.width*im.height)), 2)

    def test_pdf_form_fields_are_filled_and_unknown_fields_rejected(self):
        from reportlab.pdfgen import canvas
        from pypdf import PdfReader
        c = canvas.Canvas(str(self.root / "form.pdf"))
        c.acroForm.textfield(name="customer", x=50, y=700, width=200, height=30)
        c.showPage(); c.save()
        office.pdf_modify({"paths": ["form.pdf"], "fields": {"customer": "Ngoc Anh"}, "output": "filled.pdf"})
        self.assertEqual(PdfReader(self.root/"filled.pdf").get_fields()["customer"]["/V"], "Ngoc Anh")
        with self.assertRaises(ToolError):
            office.pdf_modify({"paths": ["form.pdf"], "fields": {"unknown": "x"}, "output": "fail.pdf"})

    def test_office_zip_expansion_guard(self):
        import zipfile
        with zipfile.ZipFile(self.root / "bomb.docx", "w", compression=zipfile.ZIP_DEFLATED) as z:
            z.writestr("word/document.xml", b"A"*(2*1024*1024))
        with self.assertRaises(ToolError):
            office.inspect({"path": "bomb.docx"})

    def test_ocr_native_pdf_route_does_not_contact_model(self):
        p = self.pdf()
        self.assertEqual(ocr.assess({"path": p})["pages"][0]["route"], "native-text")
        with patch.object(ocr, "http", side_effect=AssertionError("must not call model")):
            result = ocr.recognize({"path": p, "output": "extract.md"})
        self.assertEqual(result["pages"][0]["engine"], "native-text")
        self.assertIn("Báo cáo tiếng Việt", (self.root/"extract.md").read_text())
        self.assertIn("source-page: 1", (self.root/"extract.md").read_text())

    def test_ocr_image_data_url_actual_http_and_force_pdf(self):
        from PIL import Image
        Image.new("RGB", (200, 100), "white").save(self.root / "scan.png")
        payload = {"choices": [{"finish_reason": "stop", "message": {"content": "Đọc đúng số: 125"}}]}
        with service(lambda r: (200, json.dumps(payload).encode(), {})) as (url, calls):
            with patch.dict(os.environ, {"OCR_BINDING": json.dumps({"base_url": url+"/v1", "model": "deepseek-ai/DeepSeek-OCR-2"})}):
                result = ocr.recognize({"path": "scan.png", "output": "scan.md"})
        self.assertEqual(result["pages"][0]["engine"], "deepseek-ocr")
        request = json.loads(calls[0][2])
        self.assertEqual(calls[0][1], "/v1/chat/completions")
        self.assertEqual(request["messages"][0]["content"][0]["text"], "<|grounding|>Convert the document to markdown.")
        self.assertNotIn("<image>", request["messages"][0]["content"][0]["text"])
        data_url = request["messages"][0]["content"][1]["image_url"]["url"]
        self.assertTrue(base64.b64decode(data_url.split(",",1)[1]).startswith(b"\x89PNG"))
        pdf = self.pdf()
        with service(lambda r: (200, json.dumps(payload).encode(), {})) as (url, calls):
            with patch.dict(os.environ, {"OCR_BINDING": json.dumps({"base_url": url, "model": "deepseek-ai/DeepSeek-OCR-2"})}):
                result = ocr.recognize({"path": pdf, "force": True, "output": "forced.md"})
        self.assertEqual(result["pages"][0]["engine"], "deepseek-ocr")
        encoded = json.loads(calls[0][2])["messages"][0]["content"][1]["image_url"]["url"]
        with Image.open(io.BytesIO(base64.b64decode(encoded.split(",", 1)[1]))) as image:
            self.assertGreater(image.width, 100)
            self.assertGreater(image.height, image.width)

    def test_ocr_truncated_inference_not_published_and_generic_chat_rejected(self):
        from PIL import Image
        Image.new("RGB", (20, 20)).save(self.root/"scan.png")
        payload = {"choices": [{"finish_reason": "length", "message": {"content": "partial"}}]}
        with service(lambda r: (200, json.dumps(payload).encode(), {})) as (url, calls):
            for model in ("deepseek-ai/DeepSeek-OCR-2", "deepseek-chat"):
                with self.subTest(model=model), patch.dict(os.environ, {"OCR_BINDING": json.dumps({"base_url": url, "model": model})}), self.assertRaises(ToolError):
                    ocr.recognize({"path": "scan.png", "output": "fail.md"})
        self.assertFalse((self.root/"fail.md").exists())
        self.assertEqual(len(calls), 1)

    def test_ocr_duplicate_and_excess_page_selection_rejected(self):
        p = self.pdf()
        for pages in ([0,0], list(range(9)), [-1], [True]):
            with self.subTest(pages=pages), self.assertRaises(ToolError):
                ocr.assess({"path": p, "pages": pages})

    def test_http_redirect_never_forwards_bearer_token(self):
        with service(lambda r: (302, b"", {"Location": "/stolen"})) as (url, calls):
            with self.assertRaises(ToolError):
                tts.http(url + "/source", token="synthetic-test-token")
        self.assertEqual(len(calls), 1)

    def test_http_mutation_oversized_success_is_unknown_not_safe_to_retry(self):
        with service(lambda r: (200, b"x"*1025, {})) as (url, calls):
            with self.assertRaises(Uncertain):
                tts.http(url, method="POST", data={}, maximum=1024, mutation=True)
        self.assertEqual(len(calls), 1)

    def test_http_408_mutation_is_unknown_and_never_replayed(self):
        with service(lambda r: (408, b"private vendor diagnostic", {})) as (url, calls):
            with self.assertRaises(Uncertain) as result:
                tts.http(url, method="POST", data={}, mutation=True)
            self.assertNotIn("private", str(result.exception))
        self.assertEqual(len(calls), 1)

    def test_public_result_size_is_bounded_without_partial_stdout(self):
        from docx import Document
        doc = Document()
        for _ in range(100):
            doc.add_paragraph("x"*10000)
        doc.save(self.root / "large.docx")
        call = {"api_version": "soot/v1", "hook": "tool.call", "soot": "test",
                "operation": "office_inspect", "input": {"path": "large.docx", "limit": 100}}
        result = subprocess.run([str(REPO / "plugins/office/tools/run"), "inspect"],
                                input=json.dumps(call), text=True, capture_output=True,
                                env={"FILE_ROOT": str(self.root), "PYTHON_EXECUTABLE": sys.executable})
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stdout, "")
        self.assertIn("reduce", result.stderr)

    def test_tts_real_http_client_pcm_duration_transcript_and_voice_guard(self):
        with service(lambda r: (200, wav_bytes(.25), {"Content-Type": "audio/wav"})) as (url, calls):
            cfg = {"engine": "omnivoice", "base_url": url, "voices": ["reference"]}
            with patch.dict(os.environ, {"TTS_BINDING": json.dumps(cfg)}):
                result = tts.synthesize({"text": "Xin chào Việt Nam", "voice": "reference", "output": "speech.wav"})
                with self.assertRaises(ToolError):
                    tts.synthesize({"text": "x", "voice": "other", "output": "denied.wav"})
        self.assertEqual(result["duration"], .25)
        self.assertEqual(result["transcript"], "Xin chào Việt Nam")
        self.assertEqual(result["text_sha256"], hashlib.sha256("Xin chào Việt Nam".encode()).hexdigest())
        self.assertEqual(len(calls), 1)
        self.assertEqual(json.loads(calls[0][2])["num_steps"], 32)

    def test_tts_invalid_or_truncated_audio_not_published(self):
        multichannel = io.BytesIO()
        with wave.open(multichannel, "wb") as wav:
            wav.setnchannels(3); wav.setsampwidth(2); wav.setframerate(24000); wav.writeframes(b"\0"*600)
        for content in (b"<html>error</html>", wav_bytes()[:-100], multichannel.getvalue()):
            with self.subTest(content=content[:8]), service(lambda r: (200, content, {})) as (url, calls):
                with patch.dict(os.environ, {"TTS_BINDING": json.dumps({"engine": "omnivoice", "base_url": url, "voices": ["reference"]})}):
                    with self.assertRaises(Exception):
                        tts.synthesize({"text": "Xin chào", "voice": "reference", "output": "fail.wav"})
                self.assertFalse((self.root/"fail.wav").exists())

    def test_tts_existing_output_never_spends_another_inference(self):
        (self.root / "existing.wav").write_bytes(wav_bytes())
        with service(lambda r: (200, wav_bytes(), {})) as (url, calls):
            with patch.dict(os.environ, {"TTS_BINDING": json.dumps({"engine":"omnivoice", "base_url":url, "voices":["reference"]})}):
                with self.assertRaises(ToolError):
                    tts.synthesize({"text":"Xin chào", "voice":"reference", "output":"existing.wav"})
        self.assertEqual(calls, [])

    def test_tts_local_inspection_detects_declared_missing_samples(self):
        (self.root / "truncated.wav").write_bytes(wav_bytes()[:-20])
        with self.assertRaises(ToolError):
            tts.inspect({"path": "truncated.wav"})

    def video_spec(self):
        from PIL import Image, ImageDraw
        image = Image.new("RGB", (360,640), "navy")
        ImageDraw.Draw(image).rectangle((80,100,280,400), fill="gold")
        image.save(self.root/"a.png")
        (self.root/"voice.wav").write_bytes(wav_bytes(.8))
        return {"width":360,"height":640,"fps":24,"clips":[{"path":"a.png","duration":.6,"zoom_end":1.08},
                {"path":"a.png","duration":.6,"fade_out":.1}],
                "audio":[{"path":"voice.wav","role":"voice","start":.1,"gain":.8}],
                "font":self.font(),"caption_size":24,
                "captions":[{"start":.1,"end":1.0,"text":"Xin chào Việt Nam","timing":"manual"}]}

    def test_tts_silent_pcm_is_identified_and_never_published_as_speech(self):
        silent = io.BytesIO()
        with wave.open(silent,'wb') as f:
            f.setnchannels(1);f.setsampwidth(2);f.setframerate(24000);f.writeframes(b'\0'*4800)
        (self.root/'silent.wav').write_bytes(silent.getvalue())
        self.assertTrue(tts.inspect({'path':'silent.wav'})['digital_silence'])
        cfg={'base_url':'http://127.0.0.1:8042','engine':'omnivoice','voices':['fixture']}
        with patch.dict(os.environ,{'TTS_BINDING':json.dumps(cfg)}), patch.object(tts,'http',return_value=(silent.getvalue(),{})):
            with self.assertRaises(ToolError):
                tts.synthesize({'voice':'fixture','text':'Có tiếng nói','output':'speech.wav'})
        self.assertFalse((self.root/'speech.wav').exists())

    def test_word_table_text_is_never_silently_truncated(self):
        for value in ['x'*10001, {'unexpected':'object'}, float('inf')]:
            s = self.spec({'blocks':[{'kind':'table','rows':[[value]]}]})
            with self.assertRaises(ToolError):
                office.compose({'format':'docx','spec':s,'output':'bad.docx'})
            self.assertFalse((self.root/'bad.docx').exists())

    def test_powerpoint_large_table_remains_readable_with_bounded_preview(self):
        from pptx import Presentation
        from pptx.util import Inches
        doc = Presentation(); slide=doc.slides.add_slide(doc.slide_layouts[6]); table=slide.shapes.add_table(31,21, Inches(.1), Inches(.1), Inches(9), Inches(6)).table
        table.cell(30,20).text='outside preview'
        doc.save(self.root/'large-table.pptx')
        data = office.inspect({'path':'large-table.pptx'})
        self.assertEqual(len(data['slides'][0]['tables'][0]),30)
        self.assertEqual(len(data['slides'][0]['tables'][0][0]),20)
        self.assertEqual(data['slides'][0]['table_dimensions'][0],{'rows':31,'columns':21,'truncated':True})

    def test_powerpoint_grouped_text_can_be_read_and_edited(self):
        from pptx import Presentation
        from pptx.util import Inches
        doc=Presentation();slide=doc.slides.add_slide(doc.slide_layouts[6]);team=slide.shapes.add_group_shape()
        team.shapes.add_textbox(Inches(1),Inches(1),Inches(4),Inches(2)).text='Nhóm {{name}}'
        doc.save(self.root/'grouped.pptx')
        self.assertEqual(office.inspect({'path':'grouped.pptx'})['slides'][0]['text'],['Nhóm {{name}}'])
        s=self.spec({'replacements':[{'find':'{{name}}','replace':'Soot','expected':1}]})
        office.edit({'path':'grouped.pptx','spec':s,'output':'edited-team.pptx'})
        self.assertEqual(office.inspect({'path':'edited-team.pptx'})['slides'][0]['text'],['Nhóm Soot'])

if __name__ == "__main__":
    unittest.main(verbosity=2)
