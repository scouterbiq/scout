"""Generate Scout's printable handoff directory from normalized contact rows."""
import argparse
import json
import re
from pathlib import Path
from xml.sax.saxutils import escape, quoteattr

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import LongTable, Paragraph, SimpleDocTemplate, TableStyle

INK = colors.HexColor("#142B47")
MUTED = colors.HexColor("#455C76")
BLUE = "#174EAE"
PAGE = landscape(A4)
MARGIN = 34
FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")
pdfmetrics.registerFont(TTFont("Scout Sans", str(FONT_DIR / "DejaVuSans.ttf")))
pdfmetrics.registerFont(TTFont("Scout Sans Bold", str(FONT_DIR / "DejaVuSans-Bold.ttf")))
pdfmetrics.registerFontFamily("Scout Sans", normal="Scout Sans", bold="Scout Sans Bold")
BODY = ParagraphStyle("body", fontName="Scout Sans", fontSize=8.5,
                      leading=11.5, textColor=INK, alignment=TA_LEFT)
HEADER = ParagraphStyle("header", parent=BODY, fontName="Scout Sans Bold",
                        textColor=colors.white)


def link(url, label):
    return f'<a href={quoteattr(url)} color="{BLUE}">{escape(label)}</a>'


def record_cells(item):
    company = f"<b>{escape(item['company'])}</b>"
    if item["employees"]:
        company += "<br/>" + escape(item["employees"])
        if item.get("employeeSource"):
            company += "  ·  " + link(item["employeeSource"], "Source")
    if item["website"]:
        company += "<br/>" + link(item["website"], "Website")
    place = "<br/>".join(escape(item[key]) for key in ("location", "industry")
                         if item[key])
    routes = []
    for contact in item["contacts"]:
        value = contact["value"]
        uri = ("mailto:" + value if contact["kind"] == "email"
               else "tel:" + re.sub(r"[^+0-9]", "", value))
        routes.append(link(uri, value) + "  ·  " + link(contact["source"], "Source"))
    return [Paragraph(company, BODY), Paragraph(place, BODY),
            Paragraph("<br/>".join(routes), BODY)]


def export(rows, destination):
    def page_layout(canvas, doc):
        width, height = PAGE
        canvas.saveState()
        canvas.setFillColor(INK)
        canvas.roundRect(MARGIN, height - 104, width - 2 * MARGIN, 76, 10, fill=1, stroke=0)
        canvas.setFillColor(colors.HexColor("#A9C8FF"))
        canvas.setFont("Scout Sans Bold", 9)
        canvas.drawString(MARGIN + 16, height - 47, "SCOUT")
        canvas.setFillColor(colors.white)
        canvas.setFont("Scout Sans Bold", 23)
        canvas.drawString(MARGIN + 16, height - 73, "SME contact directory")
        canvas.setFont("Scout Sans", 9)
        canvas.drawString(MARGIN + 16, height - 91,
                          f"{len(rows)} Malaysian SMEs  ·  Published business contact details")
        canvas.setStrokeColor(colors.HexColor("#D4DEE9"))
        canvas.line(MARGIN, 32, width - MARGIN, 32)
        canvas.setFillColor(MUTED)
        canvas.setFont("Scout Sans", 8)
        canvas.drawString(MARGIN, 19, "Scout  /  Business contacts")
        canvas.drawRightString(width - MARGIN, 19, f"Page {doc.page}")
        canvas.restoreState()

    doc = SimpleDocTemplate(str(destination), pagesize=PAGE, leftMargin=MARGIN,
                            rightMargin=MARGIN, topMargin=117, bottomMargin=43,
                            title="Scout | SME contact directory", author="Scout")
    headings = [Paragraph(title, HEADER) for title in
                ("COMPANY & SIZE", "LOCATION & INDUSTRY", "BUSINESS CONTACTS")]
    width = PAGE[0] - 2 * MARGIN - 12
    table = LongTable([headings, *(record_cells(row) for row in rows)],
                      colWidths=[width * .28, width * .29, width * .43],
                      repeatRows=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), INK),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1),
         [colors.white, colors.HexColor("#F0F5FB")]),
        ("LINEBELOW", (0, 1), (-1, -1), .35, colors.HexColor("#D9E3EE")),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    doc.build([table], onFirstPage=page_layout, onLaterPages=page_layout)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("contacts", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    export(json.loads(args.contacts.read_text()), args.output)
